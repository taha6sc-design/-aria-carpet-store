import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf-8')
);

const firebaseApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(firebaseApp);

const PRIMARY_ADMIN_EMAIL = 'taha6sc@gmail.com';
const extraAdmins = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((entry) => entry.trim().toLowerCase())
  .filter(Boolean);
const ALLOWED_ADMIN_EMAILS = new Set<string>([PRIMARY_ADMIN_EMAIL, ...extraAdmins]);

const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'quote-uploads');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const FILE_ID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/;

fs.mkdirSync(UPLOAD_DIR, { recursive: true, mode: 0o700 });

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

function sanitizeDisplayFileName(rawHeader: string | undefined, fallbackExt: string): string {
  if (!rawHeader) return `carpet-image.${fallbackExt}`;
  let decoded = rawHeader;
  try {
    decoded = decodeURIComponent(rawHeader);
  } catch {
    decoded = rawHeader;
  }
  const base = path.basename(decoded).replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '_').trim();
  if (!base) return `carpet-image.${fallbackExt}`;
  return base.slice(0, 200);
}

function resolveConfinedUploadPath(fileId: string): string | null {
  if (!FILE_ID_PATTERN.test(fileId)) return null;
  const resolved = path.resolve(UPLOAD_DIR, fileId);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) return null;
  return resolved;
}

// Lightweight per-IP sliding-window rate limiter for public uploads
const uploadRateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_UPLOADS = 30;

function checkUploadRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = (uploadRateBuckets.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_UPLOADS) {
    uploadRateBuckets.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  uploadRateBuckets.set(ip, timestamps);

  // Periodically prune stale IP keys
  if (uploadRateBuckets.size > 500) {
    for (const [key, list] of uploadRateBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) uploadRateBuckets.delete(key);
      else uploadRateBuckets.set(key, fresh);
    }
  }
  return true;
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    // Verify signature/audience/expiry without IAM-dependent revocation check
    decoded = await adminAuth.verifyIdToken(idToken);
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }

  const email = (decoded.email ?? '').toLowerCase();
  if (!decoded.email_verified || !ALLOWED_ADMIN_EMAILS.has(email)) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }

  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    // Render terminates TLS at its proxy. trust proxy is configured above,
    // so req.secure reflects the original HTTPS request.
    if (req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post(
    '/api/quote-images/upload',
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      limit: MAX_IMAGE_BYTES,
    }),
    (req, res) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkUploadRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many uploads. Please try again later.' });
        return;
      }

      const contentTypeHeader = (req.headers['content-type'] ?? '')
        .split(';')[0]
        .trim()
        .toLowerCase();

      if (!MIME_TO_EXT[contentTypeHeader]) {
        res.status(400).json({ error: 'Only JPG, PNG, and WEBP images are allowed.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Image file body is empty or unsupported.' });
        return;
      }

      if (req.body.length > MAX_IMAGE_BYTES) {
        res.status(413).json({ error: 'Image exceeds the 5 MB size limit.' });
        return;
      }

      const detectedMime = detectImageMime(req.body);
      if (!detectedMime || detectedMime !== contentTypeHeader) {
        res.status(400).json({
          error: 'File content does not match a valid JPG, PNG, or WEBP image.',
        });
        return;
      }

      const ext = MIME_TO_EXT[detectedMime];
      const fileId = `${crypto.randomUUID()}.${ext}`;
      const targetPath = resolveConfinedUploadPath(fileId);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      const rawNameHeader =
        typeof req.headers['x-file-name'] === 'string'
          ? req.headers['x-file-name']
          : undefined;
      const safeFileName = sanitizeDisplayFileName(rawNameHeader, ext);

      try {
        fs.writeFileSync(targetPath, req.body, { flag: 'wx', mode: 0o600 });
      } catch {
        res.status(500).json({ error: 'Unable to store uploaded image.' });
        return;
      }

      res.status(201).json({
        id: fileId,
        url: `/api/quote-images/${fileId}`,
        fileName: safeFileName,
        mimeType: detectedMime,
        sizeBytes: req.body.length,
      });
    }
  );

  // Express payload-too-large / body parser error handler for /api routes
  app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const parserErr = err as { type?: string; status?: number };
    if (parserErr?.type === 'entity.too.large' || parserErr?.status === 413) {
      res.status(413).json({ error: 'Image exceeds the 5 MB size limit.' });
      return;
    }
    if (parserErr?.status === 400) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }
    next(err);
  });

  app.get('/api/quote-images/:id', requireAdmin, (req, res) => {
    const fileId = String(req.params.id ?? '');
    if (!FILE_ID_PATTERN.test(fileId)) {
      res.status(400).json({ error: 'Invalid image identifier.' });
      return;
    }

    const resolvedPath = resolveConfinedUploadPath(fileId);
    if (!resolvedPath) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }

    const ext = fileId.split('.').pop() ?? '';
    const mimeType = EXT_TO_MIME[ext] ?? 'application/octet-stream';
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${fileId}"`);
    res.sendFile(resolvedPath);
  });

  app.delete('/api/quote-images/:id', requireAdmin, (req, res) => {
    const fileId = String(req.params.id ?? '');
    if (!FILE_ID_PATTERN.test(fileId)) {
      res.status(400).json({ error: 'Invalid image identifier.' });
      return;
    }

    const resolvedPath = resolveConfinedUploadPath(fileId);
    if (!resolvedPath) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }

    try {
      fs.unlinkSync(resolvedPath);
      res.status(204).end();
    } catch {
      res.status(500).json({ error: 'Unable to delete image.' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARIA CARPET server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
