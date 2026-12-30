import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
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

function getAdminFirestore(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (dbId && dbId !== '(default)') {
    return getFirestore(firebaseApp, dbId);
  }
  return getFirestore(firebaseApp);
}

const ZARINPAL_MERCHANT_ID = (process.env.ZARINPAL_MERCHANT_ID ?? '').trim();
const ZARINPAL_SANDBOX = (process.env.ZARINPAL_SANDBOX ?? '').toLowerCase() === 'true';
const ZARINPAL_API_BASE = ZARINPAL_SANDBOX
  ? 'https://sandbox.zarinpal.com'
  : 'https://payment.zarinpal.com';
const SAFE_ORDER_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const SAFE_AUTHORITY_PATTERN = /^[A-Za-z0-9_-]{10,120}$/;

function resolvePublicAppUrl(): string | null {
  const raw = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    ) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

const PRIMARY_ADMIN_EMAIL = 'taha6sc@gmail.com';
const extraAdmins = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((entry) => entry.trim().toLowerCase())
  .filter(Boolean);
const ALLOWED_ADMIN_EMAILS = new Set<string>([PRIMARY_ADMIN_EMAIL, ...extraAdmins]);

const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'quote-uploads');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const CLOUDINARY_FOLDER_ROOT = 'aria-carpet/products';
const SAFE_PRODUCT_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const SAFE_CLOUDINARY_PUBLIC_ID_PATTERN = new RegExp('^aria-carpet/products/([A-Za-z0-9_-]{8,128})/([A-Za-z0-9_-]{8,128})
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

  res.locals.adminUid = decoded.uid;
  next();
}

// ---------------------------------------------------------------------------
// Server-side Product Translation Helper (Gemini Interactions API)
// ---------------------------------------------------------------------------
let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiKey = apiKey;
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

const translateRateBuckets = new Map<string, number[]>();
const TRANSLATE_WINDOW_MS = 5 * 60 * 1000;
const TRANSLATE_MAX_REQUESTS = 30;

function checkTranslateRateLimit(uid: string): boolean {
  const now = Date.now();
  const recent = (translateRateBuckets.get(uid) ?? []).filter(
    (ts) => now - ts < TRANSLATE_WINDOW_MS
  );
  if (recent.length >= TRANSLATE_MAX_REQUESTS) {
    translateRateBuckets.set(uid, recent);
    return false;
  }
  recent.push(now);
  translateRateBuckets.set(uid, recent);
  if (translateRateBuckets.size > 200) {
    for (const [key, list] of translateRateBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < TRANSLATE_WINDOW_MS);
      if (fresh.length === 0) translateRateBuckets.delete(key);
      else translateRateBuckets.set(key, fresh);
    }
  }
  return true;
}

const PERSIAN_ARABIC_SCRIPT_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PERSIAN_ONLY_CHARS_RE = /[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06F0-\u06F9]/;

interface TranslationPairOutput {
  en: string;
  ar: string;
}

interface ProductTranslationPayload {
  name: string;
  description: string;
  material: string;
  color: string;
}

const PRODUCT_FIELD_MAX: Record<keyof ProductTranslationPayload, number> = {
  name: 160,
  description: 4000,
  material: 140,
  color: 140,
};

function sanitizeTranslationText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateTranslatedPair(
  sourceFa: string,
  candidate: unknown,
  maxLen: number
): TranslationPairOutput | null {
  if (!sourceFa) {
    return { en: '', ar: '' };
  }
  if (!candidate || typeof candidate !== 'object') return null;
  const obj = candidate as { en?: unknown; ar?: unknown };
  const en = sanitizeTranslationText(obj.en, maxLen);
  const ar = sanitizeTranslationText(obj.ar, maxLen);
  if (!en || !ar) return null;
  if (PERSIAN_ARABIC_SCRIPT_RE.test(en)) return null;
  if (PERSIAN_ONLY_CHARS_RE.test(ar)) return null;
  return { en, ar };
}

function classifyGeminiError(err: unknown): { status: number; code: string; message: string } {
  const rawStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();

  if (
    rawStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'TRANSLATION_QUOTA_EXCEEDED',
      message: 'Translation quota or rate limit exceeded. Please try again later.',
    };
  }
  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('invalid api key')
  ) {
    return {
      status: 502,
      code: 'TRANSLATION_AUTH_FAILED',
      message: 'Translation service credentials were rejected by the upstream API.',
    };
  }
  return {
    status: 502,
    code: 'TRANSLATION_FAILED',
    message: 'Translation request failed upstream. Please retry.',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // ---------------------------------------------------------------------------
  // Admin Product Images (Cloudinary)
  // ---------------------------------------------------------------------------
  const cloudinaryCloudName = (process.env.CLOUDINARY_CLOUD_NAME ?? '').trim();
  const cloudinaryApiKey = (process.env.CLOUDINARY_API_KEY ?? '').trim();
  const cloudinaryApiSecret = (process.env.CLOUDINARY_API_SECRET ?? '').trim();
  const productImageRateBuckets = new Map<string, number[]>();
  const PRODUCT_IMAGE_RATE_WINDOW_MS = 5 * 60 * 1000;
  const PRODUCT_IMAGE_RATE_MAX_REQUESTS = 60;
  function isCloudinaryConfigured(): boolean {
    return Boolean(cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret);
  }
  function checkProductImageRateLimit(adminUid: string): boolean {
    const now = Date.now();
    const recent = (productImageRateBuckets.get(adminUid) ?? []).filter(ts => now - ts < PRODUCT_IMAGE_RATE_WINDOW_MS);
    if (recent.length >= PRODUCT_IMAGE_RATE_MAX_REQUESTS) { productImageRateBuckets.set(adminUid, recent); return false; }
    recent.push(now); productImageRateBuckets.set(adminUid, recent);
    if (productImageRateBuckets.size > 200) {
      for (const [uid, timestamps] of productImageRateBuckets.entries()) {
        const fresh = timestamps.filter(ts => now - ts < PRODUCT_IMAGE_RATE_WINDOW_MS);
        if (!fresh.length) productImageRateBuckets.delete(uid); else productImageRateBuckets.set(uid, fresh);
      }
    }
    return true;
  }
  function classifyCloudinaryUpstreamError(status: number): { status: number; error: string } {
    if (status === 401 || status === 403) return { status: 502, error: 'CLOUDINARY_AUTH_FAILED' };
    if (status === 429) return { status: 429, error: 'CLOUDINARY_RATE_LIMITED' };
    if (status === 400 || status === 413) return { status: 400, error: 'CLOUDINARY_INVALID_REQUEST' };
    return { status: 502, error: 'CLOUDINARY_UPSTREAM_ERROR' };
  }
  function signCloudinaryParams(params: Record<string, string>): string {
    const canonical = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    return crypto.createHash('sha1').update(canonical + cloudinaryApiSecret).digest('hex');
  }

  app.get('/api/admin/product-images/status', requireAdmin, (_req, res) => {
    res.json({ configured: isCloudinaryConfigured() });
  });

  app.post(
    '/api/admin/product-images/upload',
    requireAdmin,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_IMAGE_BYTES }),
    async (req, res) => {
      const adminUid = String(res.locals.adminUid ?? '');
      if (!adminUid || !checkProductImageRateLimit(adminUid)) {
        res.status(429).json({ error: 'UPLOAD_RATE_LIMITED' }); return;
      }
      if (!isCloudinaryConfigured()) {
        res.status(503).json({ error: 'CLOUDINARY_NOT_CONFIGURED' });
        return;
      }

      const productId = String(req.headers['x-product-id'] ?? '').trim();
      if (!SAFE_PRODUCT_ID_PATTERN.test(productId)) {
        res.status(400).json({ error: 'INVALID_PRODUCT_ID' });
        return;
      }

      const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
      if (!MIME_TO_EXT[contentType] || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'INVALID_IMAGE_FILE' });
        return;
      }
      if (req.body.length > MAX_IMAGE_BYTES) {
        res.status(413).json({ error: 'IMAGE_TOO_LARGE' });
        return;
      }
      if (detectImageMime(req.body) !== contentType) {
        res.status(400).json({ error: 'IMAGE_CONTENT_MISMATCH' });
        return;
      }

      const folder = `${CLOUDINARY_FOLDER_ROOT}/${productId}`;
      const publicId = crypto.randomUUID();
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signedParams = { folder, public_id: publicId, timestamp };
      const signature = signCloudinaryParams(signedParams);
      const rawName = typeof req.headers['x-file-name'] === 'string'
        ? req.headers['x-file-name']
        : 'carpet-image';
      const fileName = sanitizeDisplayFileName(rawName, MIME_TO_EXT[contentType]);

      try {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(req.body)], { type: contentType }), fileName);
        form.append('api_key', cloudinaryApiKey);
        form.append('timestamp', timestamp);
        form.append('folder', folder);
        form.append('public_id', publicId);
        form.append('signature', signature);

        const upstream = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`,
          { method: 'POST', body: form, signal: AbortSignal.timeout(35_000) }
        );
        const payload = await upstream.json().catch(() => ({})) as {
          public_id?: string;
          secure_url?: string;
          error?: { message?: string };
        };
        if (!upstream.ok || !payload.public_id || !payload.secure_url) {
          const classified = classifyCloudinaryUpstreamError(upstream.status);
          console.error('Cloudinary product upload rejected:', upstream.status);
          res.status(classified.status).json({ error: classified.error }); return;
        }
        const expectedPrefix = `${folder}/`;
        const returnedAssetId = payload.public_id.startsWith(expectedPrefix) ? payload.public_id.slice(expectedPrefix.length) : '';
        let parsedSecureUrl: URL | null = null;
        try { parsedSecureUrl = new URL(payload.secure_url); } catch { parsedSecureUrl = null; }
        if (!/^[A-Za-z0-9_-]{8,128}$/.test(returnedAssetId) || !parsedSecureUrl ||
            parsedSecureUrl.protocol !== 'https:' || parsedSecureUrl.hostname !== 'res.cloudinary.com') {
          console.error('Cloudinary product upload returned an invalid asset reference.');
          res.status(502).json({ error: 'CLOUDINARY_INVALID_RESPONSE' }); return;
        }
        res.status(201).json({
          id: returnedAssetId,
          url: parsedSecureUrl.toString(),
          storagePath: `cloudinary:${payload.public_id}`,
          fileName,
          mimeType: contentType,
          sizeBytes: req.body.length,
        });
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        console.error('Cloudinary product upload failed:', timedOut ? 'timeout' : 'upstream error');
        res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'CLOUDINARY_TIMEOUT' : 'CLOUDINARY_UPLOAD_FAILED' });
      }
    }
  );

  app.delete(
    '/api/admin/product-images',
    requireAdmin,
    express.json({ limit: '4kb' }),
    async (req, res) => {
      const adminUid = String(res.locals.adminUid ?? '');
      if (!adminUid || !checkProductImageRateLimit(adminUid)) {
        res.status(429).json({ error: 'DELETE_RATE_LIMITED' }); return;
      }
      if (!isCloudinaryConfigured()) {
        res.status(503).json({ error: 'CLOUDINARY_NOT_CONFIGURED' }); return;
      }
      const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
      if (!SAFE_PRODUCT_ID_PATTERN.test(productId)) {
        res.status(400).json({ error: 'INVALID_PRODUCT_ID' }); return;
      }
      const storagePath = typeof req.body?.storagePath === 'string' ? req.body.storagePath : '';
      const prefix = `cloudinary:${CLOUDINARY_FOLDER_ROOT}/`;
      if (!storagePath.startsWith(prefix)) {
        res.status(400).json({ error: 'INVALID_IMAGE_ID' });
        return;
      }
      const publicId = storagePath.slice('cloudinary:'.length);
      const publicIdMatch = SAFE_CLOUDINARY_PUBLIC_ID_PATTERN.exec(publicId);
      if (!publicIdMatch || publicIdMatch[1] !== productId) {
        res.status(400).json({ error: 'INVALID_IMAGE_ID' }); return;
      }

      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = signCloudinaryParams({ public_id: publicId, timestamp });
      try {
        const form = new FormData();
        form.append('public_id', publicId);
        form.append('api_key', cloudinaryApiKey);
        form.append('timestamp', timestamp);
        form.append('signature', signature);
        const upstream = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/destroy`,
          { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) }
        );
        const payload = await upstream.json().catch(() => ({})) as { result?: string };
        if (!upstream.ok || (payload.result !== 'ok' && payload.result !== 'not found')) {
          const classified = classifyCloudinaryUpstreamError(upstream.status);
          console.error('Cloudinary product delete rejected:', upstream.status);
          res.status(classified.status).json({ error: upstream.status === 429 ? 'DELETE_RATE_LIMITED' : 'CLOUDINARY_DELETE_FAILED' });
          return;
        }
        res.status(204).end();
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        console.error('Cloudinary product delete failed:', timedOut ? 'timeout' : 'upstream error');
        res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'CLOUDINARY_TIMEOUT' : 'CLOUDINARY_DELETE_FAILED' });
      }
    }
  );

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

  // ---------------------------------------------------------------------------
  // Zarinpal v4 Payment Gateway (Server-Authoritative — Iranian Toman Orders)
  // ---------------------------------------------------------------------------
  app.get('/api/payments/zarinpal/status', (_req, res) => {
    res.json({
      configured: Boolean(ZARINPAL_MERCHANT_ID && resolvePublicAppUrl()),
      sandbox: ZARINPAL_SANDBOX,
    });
  });

  app.post(
    '/api/payments/zarinpal/request',
    express.json({ limit: '16kb' }),
    async (req, res) => {
      const appUrl = resolvePublicAppUrl();
      if (!ZARINPAL_MERCHANT_ID || !appUrl) {
        res.status(503).json({ error: 'ZARINPAL_NOT_CONFIGURED' });
        return;
      }

      const rawOrderId =
        req.body && typeof req.body === 'object' ? String(req.body.orderId ?? '').trim() : '';
      if (!SAFE_ORDER_ID_PATTERN.test(rawOrderId)) {
        res.status(400).json({ error: 'INVALID_ORDER_ID' });
        return;
      }

      const adminDb = getAdminFirestore();
      let orderSnap;
      try {
        orderSnap = await adminDb.collection('orders').doc(rawOrderId).get();
      } catch (err) {
        console.error('Zarinpal request: failed to read order from Firestore', err instanceof Error ? err.message : 'unknown');
        res.status(503).json({ error: 'SERVER_DB_NOT_CONFIGURED' });
        return;
      }

      if (!orderSnap.exists) {
        res.status(404).json({ error: 'ORDER_NOT_FOUND' });
        return;
      }

      const order = orderSnap.data() ?? {};
      if (order.locale !== 'fa' || order.currency !== 'IRT' || order.paymentMethod !== 'zarinpal') {
        res.status(400).json({ error: 'ORDER_NOT_ELIGIBLE_FOR_ZARINPAL' });
        return;
      }
      if (order.paymentStatus === 'paid') {
        res.status(409).json({ error: 'ORDER_ALREADY_PAID' });
        return;
      }
      if (order.status === 'cancelled') {
        res.status(409).json({ error: 'ORDER_CANCELLED' });
        return;
      }

      // Amount strictly comes from the persisted order document (NEVER from client body)
      const amountToman = Number(order.finalAmount);
      if (!Number.isInteger(amountToman) || amountToman < 1000) {
        res.status(400).json({ error: 'INVALID_ORDER_AMOUNT' });
        return;
      }

      const trackingCode = String(order.trackingCode ?? rawOrderId);
      const callbackUrl = `${appUrl}/api/payments/zarinpal/callback?orderId=${encodeURIComponent(rawOrderId)}`;

      try {
        const zpResponse = await fetch(`${ZARINPAL_API_BASE}/pg/v4/payment/request.json`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            merchant_id: ZARINPAL_MERCHANT_ID,
            amount: amountToman,
            currency: 'IRT',
            callback_url: callbackUrl,
            description: `ARIA CARPET Order ${trackingCode}`,
            metadata: {
              order_id: trackingCode,
            },
          }),
        });

        const zpJson = (await zpResponse.json().catch(() => ({}))) as {
          data?: { code?: number; authority?: string };
          errors?: unknown;
        };

        if (!zpResponse.ok || zpJson.data?.code !== 100 || !zpJson.data?.authority) {
          console.error('Zarinpal request rejected:', zpJson.data?.code ?? zpResponse.status);
          res.status(502).json({ error: 'ZARINPAL_GATEWAY_REJECTED' });
          return;
        }

        const authority = zpJson.data.authority;
        await adminDb.collection('orders').doc(rawOrderId).update({
          paymentAuthority: authority,
          updatedAt: FieldValue.serverTimestamp(),
        });

        res.json({
          authority,
          paymentUrl: `${ZARINPAL_API_BASE}/pg/StartPay/${encodeURIComponent(authority)}`,
        });
      } catch (err) {
        console.error('Zarinpal request network error:', err instanceof Error ? err.message : 'unknown');
        res.status(502).json({ error: 'ZARINPAL_NETWORK_ERROR' });
      }
    }
  );

  app.get('/api/payments/zarinpal/callback', async (req, res) => {
    const orderId = String(req.query.orderId ?? '').trim();
    const authority = String(req.query.Authority ?? '').trim();
    const status = String(req.query.Status ?? '').trim();

    if (!ZARINPAL_MERCHANT_ID || !SAFE_ORDER_ID_PATTERN.test(orderId) || !SAFE_AUTHORITY_PATTERN.test(authority)) {
      res.redirect('/#/track?payment=error');
      return;
    }

    const adminDb = getAdminFirestore();
    const orderRef = adminDb.collection('orders').doc(orderId);

    let orderSnap;
    try {
      orderSnap = await orderRef.get();
    } catch {
      res.redirect('/#/track?payment=error');
      return;
    }

    if (!orderSnap.exists) {
      res.redirect('/#/track?payment=error');
      return;
    }

    const order = orderSnap.data() ?? {};
    const trackingCode = String(order.trackingCode ?? '');
    const trackingRef = trackingCode ? adminDb.collection('orderTracking').doc(trackingCode) : null;
    const refParam = trackingCode ? `ref=${encodeURIComponent(trackingCode)}&` : '';

    // Prevent double-verification mutation if already marked paid
    if (order.paymentStatus === 'paid') {
      res.redirect(`/#/track?${refParam}payment=success`);
      return;
    }

    // Reject forged or mismatched authority tokens
    if (!order.paymentAuthority || order.paymentAuthority !== authority) {
      res.redirect(`/#/track?${refParam}payment=failed`);
      return;
    }

    if (status !== 'OK') {
      try {
        const batch = adminDb.batch();
        batch.update(orderRef, {
          paymentStatus: 'failed',
          updatedAt: FieldValue.serverTimestamp(),
        });
        if (trackingRef) {
          batch.update(trackingRef, {
            paymentStatus: 'failed',
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        await batch.commit();
      } catch {
        // Keep safe redirect even if failure status write fails
      }
      res.redirect(`/#/track?${refParam}payment=cancelled`);
      return;
    }

    const amountToman = Number(order.finalAmount);
    if (!Number.isInteger(amountToman) || amountToman < 1000) {
      res.redirect(`/#/track?${refParam}payment=failed`);
      return;
    }

    try {
      const verifyResponse = await fetch(`${ZARINPAL_API_BASE}/pg/v4/payment/verify.json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          merchant_id: ZARINPAL_MERCHANT_ID,
          amount: amountToman,
          authority,
        }),
      });

      const verifyJson = (await verifyResponse.json().catch(() => ({}))) as {
        data?: { code?: number; ref_id?: number | string; card_pan?: string };
      };
      const code = verifyJson.data?.code;
      const refId = verifyJson.data?.ref_id ? String(verifyJson.data.ref_id) : '';

      if (verifyResponse.ok && (code === 100 || code === 101) && refId) {
        await adminDb.runTransaction(async (tx) => {
          const fresh = await tx.get(orderRef);
          if (!fresh.exists) return;
          if (fresh.data()?.paymentStatus === 'paid') return;
          tx.update(orderRef, {
            paymentStatus: 'paid',
            status: 'confirmed',
            transactionRef: refId,
            updatedAt: FieldValue.serverTimestamp(),
          });
          if (trackingRef) {
            tx.update(trackingRef, {
              paymentStatus: 'paid',
              status: 'confirmed',
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
        });
        res.redirect(`/#/track?${refParam}payment=success`);
        return;
      }

      console.error('Zarinpal verify failed:', code ?? verifyResponse.status);
      const failBatch = adminDb.batch();
      failBatch.update(orderRef, {
        paymentStatus: 'failed',
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (trackingRef) {
        failBatch.update(trackingRef, {
          paymentStatus: 'failed',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      await failBatch.commit();
      res.redirect(`/#/track?${refParam}payment=failed`);
    } catch (err) {
      console.error('Zarinpal verify network error:', err instanceof Error ? err.message : 'unknown');
      res.redirect(`/#/track?${refParam}payment=error`);
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Product Auto-Translation (FA -> EN & AR via Gemini Interactions API)
  // ---------------------------------------------------------------------------
  app.post(
    '/api/admin/translate-product',
    requireAdmin,
    express.json({ limit: '32kb' }),
    async (req, res) => {
      const adminUid = String(res.locals.adminUid ?? 'admin');
      if (!checkTranslateRateLimit(adminUid)) {
        res.status(429).json({
          error: 'TRANSLATION_RATE_LIMITED',
          message: 'Too many translation requests. Please wait a moment and try again.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'TRANSLATION_NOT_CONFIGURED',
          message: 'Server translation service is not configured (missing GEMINI_API_KEY).',
        });
        return;
      }

      const body = req.body;
      if (!body || typeof body !== 'object') {
        res.status(400).json({
          error: 'INVALID_TRANSLATION_PAYLOAD',
          message: 'Invalid translation request body.',
        });
        return;
      }

      const source: ProductTranslationPayload = {
        name: sanitizeTranslationText((body as Record<string, unknown>).name, PRODUCT_FIELD_MAX.name),
        description: sanitizeTranslationText(
          (body as Record<string, unknown>).description,
          PRODUCT_FIELD_MAX.description
        ),
        material: sanitizeTranslationText(
          (body as Record<string, unknown>).material,
          PRODUCT_FIELD_MAX.material
        ),
        color: sanitizeTranslationText(
          (body as Record<string, unknown>).color,
          PRODUCT_FIELD_MAX.color
        ),
      };

      if (!source.name) {
        res.status(400).json({
          error: 'FA_NAME_REQUIRED',
          message: 'Persian carpet name is required for translation.',
        });
        return;
      }

      const pairSchema = {
        type: 'object',
        properties: {
          en: { type: 'string' },
          ar: { type: 'string' },
        },
        required: ['en', 'ar'],
      };

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: [
            'You are a luxury Persian carpet catalog translator for ARIA CARPET.',
            'Translate each Persian (FA) product field faithfully into natural, refined English (en) and Modern Standard Arabic (ar).',
            'Rules:',
            '- For any empty input string "", return "" for both "en" and "ar".',
            '- Do NOT convert, mention, or invent prices or currencies.',
            '- In "en", use strictly Latin script (no Persian or Arabic letters).',
            '- In "ar", use strictly standard Arabic letters (never Persian-specific letters such as پ چ ژ گ ک ی).',
            '- Keep brand names, product codes, and numeric specs accurate.',
            '- Preserve concise, editorial luxury tone without adding extra marketing claims.',
          ].join('\n'),
          input: JSON.stringify(source),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                name: pairSchema,
                description: pairSchema,
                material: pairSchema,
                color: pairSchema,
              },
              required: ['name', 'description', 'material', 'color'],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          res.status(502).json({
            error: 'TRANSLATION_EMPTY_OUTPUT',
            message: 'Translation service returned an empty response.',
          });
          return;
        }

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(rawJson) as Record<string, unknown>;
        } catch {
          res.status(502).json({
            error: 'TRANSLATION_INVALID_OUTPUT',
            message: 'Translation service returned malformed JSON.',
          });
          return;
        }

        const namePair = validateTranslatedPair(source.name, parsed.name, PRODUCT_FIELD_MAX.name);
        const descriptionPair = validateTranslatedPair(
          source.description,
          parsed.description,
          PRODUCT_FIELD_MAX.description
        );
        const materialPair = validateTranslatedPair(
          source.material,
          parsed.material,
          PRODUCT_FIELD_MAX.material
        );
        const colorPair = validateTranslatedPair(
          source.color,
          parsed.color,
          PRODUCT_FIELD_MAX.color
        );

        if (!namePair || !descriptionPair || !materialPair || !colorPair) {
          res.status(502).json({
            error: 'TRANSLATION_INVALID_OUTPUT',
            message: 'Translation output failed completeness or script validation.',
          });
          return;
        }

        res.json({
          name: namePair,
          description: descriptionPair,
          material: materialPair,
          color: colorPair,
        });
      } catch (err) {
        const classified = classifyGeminiError(err);
        console.error(
          'Product translation failed:',
          classified.code,
          err instanceof Error ? err.message : 'unknown'
        );
        res.status(classified.status).json({
          error: classified.code,
          message: classified.message,
        });
      }
    }
  );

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
);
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

  res.locals.adminUid = decoded.uid;
  next();
}

// ---------------------------------------------------------------------------
// Server-side Product Translation Helper (Gemini Interactions API)
// ---------------------------------------------------------------------------
let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiKey = apiKey;
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

const translateRateBuckets = new Map<string, number[]>();
const TRANSLATE_WINDOW_MS = 5 * 60 * 1000;
const TRANSLATE_MAX_REQUESTS = 30;

function checkTranslateRateLimit(uid: string): boolean {
  const now = Date.now();
  const recent = (translateRateBuckets.get(uid) ?? []).filter(
    (ts) => now - ts < TRANSLATE_WINDOW_MS
  );
  if (recent.length >= TRANSLATE_MAX_REQUESTS) {
    translateRateBuckets.set(uid, recent);
    return false;
  }
  recent.push(now);
  translateRateBuckets.set(uid, recent);
  if (translateRateBuckets.size > 200) {
    for (const [key, list] of translateRateBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < TRANSLATE_WINDOW_MS);
      if (fresh.length === 0) translateRateBuckets.delete(key);
      else translateRateBuckets.set(key, fresh);
    }
  }
  return true;
}

const PERSIAN_ARABIC_SCRIPT_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PERSIAN_ONLY_CHARS_RE = /[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06F0-\u06F9]/;

interface TranslationPairOutput {
  en: string;
  ar: string;
}

interface ProductTranslationPayload {
  name: string;
  description: string;
  material: string;
  color: string;
}

const PRODUCT_FIELD_MAX: Record<keyof ProductTranslationPayload, number> = {
  name: 160,
  description: 4000,
  material: 140,
  color: 140,
};

function sanitizeTranslationText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateTranslatedPair(
  sourceFa: string,
  candidate: unknown,
  maxLen: number
): TranslationPairOutput | null {
  if (!sourceFa) {
    return { en: '', ar: '' };
  }
  if (!candidate || typeof candidate !== 'object') return null;
  const obj = candidate as { en?: unknown; ar?: unknown };
  const en = sanitizeTranslationText(obj.en, maxLen);
  const ar = sanitizeTranslationText(obj.ar, maxLen);
  if (!en || !ar) return null;
  if (PERSIAN_ARABIC_SCRIPT_RE.test(en)) return null;
  if (PERSIAN_ONLY_CHARS_RE.test(ar)) return null;
  return { en, ar };
}

function classifyGeminiError(err: unknown): { status: number; code: string; message: string } {
  const rawStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();

  if (
    rawStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'TRANSLATION_QUOTA_EXCEEDED',
      message: 'Translation quota or rate limit exceeded. Please try again later.',
    };
  }
  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('invalid api key')
  ) {
    return {
      status: 502,
      code: 'TRANSLATION_AUTH_FAILED',
      message: 'Translation service credentials were rejected by the upstream API.',
    };
  }
  return {
    status: 502,
    code: 'TRANSLATION_FAILED',
    message: 'Translation request failed upstream. Please retry.',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // ---------------------------------------------------------------------------
  // Admin Product Images (Cloudinary)
  // ---------------------------------------------------------------------------
  const cloudinaryCloudName = (process.env.CLOUDINARY_CLOUD_NAME ?? '').trim();
  const cloudinaryApiKey = (process.env.CLOUDINARY_API_KEY ?? '').trim();
  const cloudinaryApiSecret = (process.env.CLOUDINARY_API_SECRET ?? '').trim();
  const productImageRateBuckets = new Map<string, number[]>();
  const PRODUCT_IMAGE_RATE_WINDOW_MS = 5 * 60 * 1000;
  const PRODUCT_IMAGE_RATE_MAX_REQUESTS = 60;
  function isCloudinaryConfigured(): boolean {
    return Boolean(cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret);
  }
  function checkProductImageRateLimit(adminUid: string): boolean {
    const now = Date.now();
    const recent = (productImageRateBuckets.get(adminUid) ?? []).filter(ts => now - ts < PRODUCT_IMAGE_RATE_WINDOW_MS);
    if (recent.length >= PRODUCT_IMAGE_RATE_MAX_REQUESTS) { productImageRateBuckets.set(adminUid, recent); return false; }
    recent.push(now); productImageRateBuckets.set(adminUid, recent);
    if (productImageRateBuckets.size > 200) {
      for (const [uid, timestamps] of productImageRateBuckets.entries()) {
        const fresh = timestamps.filter(ts => now - ts < PRODUCT_IMAGE_RATE_WINDOW_MS);
        if (!fresh.length) productImageRateBuckets.delete(uid); else productImageRateBuckets.set(uid, fresh);
      }
    }
    return true;
  }
  function classifyCloudinaryUpstreamError(status: number): { status: number; error: string } {
    if (status === 401 || status === 403) return { status: 502, error: 'CLOUDINARY_AUTH_FAILED' };
    if (status === 429) return { status: 429, error: 'CLOUDINARY_RATE_LIMITED' };
    if (status === 400 || status === 413) return { status: 400, error: 'CLOUDINARY_INVALID_REQUEST' };
    return { status: 502, error: 'CLOUDINARY_UPSTREAM_ERROR' };
  }
  function signCloudinaryParams(params: Record<string, string>): string {
    const canonical = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    return crypto.createHash('sha1').update(canonical + cloudinaryApiSecret).digest('hex');
  }

  app.get('/api/admin/product-images/status', requireAdmin, (_req, res) => {
    res.json({ configured: isCloudinaryConfigured() });
  });

  app.post(
    '/api/admin/product-images/upload',
    requireAdmin,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_IMAGE_BYTES }),
    async (req, res) => {
      const adminUid = String(res.locals.adminUid ?? '');
      if (!adminUid || !checkProductImageRateLimit(adminUid)) {
        res.status(429).json({ error: 'UPLOAD_RATE_LIMITED' }); return;
      }
      if (!isCloudinaryConfigured()) {
        res.status(503).json({ error: 'CLOUDINARY_NOT_CONFIGURED' });
        return;
      }

      const productId = String(req.headers['x-product-id'] ?? '').trim();
      if (!SAFE_PRODUCT_ID_PATTERN.test(productId)) {
        res.status(400).json({ error: 'INVALID_PRODUCT_ID' });
        return;
      }

      const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
      if (!MIME_TO_EXT[contentType] || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'INVALID_IMAGE_FILE' });
        return;
      }
      if (req.body.length > MAX_IMAGE_BYTES) {
        res.status(413).json({ error: 'IMAGE_TOO_LARGE' });
        return;
      }
      if (detectImageMime(req.body) !== contentType) {
        res.status(400).json({ error: 'IMAGE_CONTENT_MISMATCH' });
        return;
      }

      const folder = `${CLOUDINARY_FOLDER_ROOT}/${productId}`;
      const publicId = crypto.randomUUID();
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signedParams = { folder, public_id: publicId, timestamp };
      const signature = signCloudinaryParams(signedParams);
      const rawName = typeof req.headers['x-file-name'] === 'string'
        ? req.headers['x-file-name']
        : 'carpet-image';
      const fileName = sanitizeDisplayFileName(rawName, MIME_TO_EXT[contentType]);

      try {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(req.body)], { type: contentType }), fileName);
        form.append('api_key', cloudinaryApiKey);
        form.append('timestamp', timestamp);
        form.append('folder', folder);
        form.append('public_id', publicId);
        form.append('signature', signature);

        const upstream = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`,
          { method: 'POST', body: form, signal: AbortSignal.timeout(35_000) }
        );
        const payload = await upstream.json().catch(() => ({})) as {
          public_id?: string;
          secure_url?: string;
          error?: { message?: string };
        };
        if (!upstream.ok || !payload.public_id || !payload.secure_url) {
          const classified = classifyCloudinaryUpstreamError(upstream.status);
          console.error('Cloudinary product upload rejected:', upstream.status);
          res.status(classified.status).json({ error: classified.error }); return;
        }
        const expectedPrefix = `${folder}/`;
        const returnedAssetId = payload.public_id.startsWith(expectedPrefix) ? payload.public_id.slice(expectedPrefix.length) : '';
        let parsedSecureUrl: URL | null = null;
        try { parsedSecureUrl = new URL(payload.secure_url); } catch { parsedSecureUrl = null; }
        if (!/^[A-Za-z0-9_-]{8,128}$/.test(returnedAssetId) || !parsedSecureUrl ||
            parsedSecureUrl.protocol !== 'https:' || parsedSecureUrl.hostname !== 'res.cloudinary.com') {
          console.error('Cloudinary product upload returned an invalid asset reference.');
          res.status(502).json({ error: 'CLOUDINARY_INVALID_RESPONSE' }); return;
        }
        res.status(201).json({
          id: returnedAssetId,
          url: parsedSecureUrl.toString(),
          storagePath: `cloudinary:${payload.public_id}`,
          fileName,
          mimeType: contentType,
          sizeBytes: req.body.length,
        });
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        console.error('Cloudinary product upload failed:', timedOut ? 'timeout' : 'upstream error');
        res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'CLOUDINARY_TIMEOUT' : 'CLOUDINARY_UPLOAD_FAILED' });
      }
    }
  );

  app.delete(
    '/api/admin/product-images',
    requireAdmin,
    express.json({ limit: '4kb' }),
    async (req, res) => {
      const adminUid = String(res.locals.adminUid ?? '');
      if (!adminUid || !checkProductImageRateLimit(adminUid)) {
        res.status(429).json({ error: 'DELETE_RATE_LIMITED' }); return;
      }
      if (!isCloudinaryConfigured()) {
        res.status(503).json({ error: 'CLOUDINARY_NOT_CONFIGURED' }); return;
      }
      const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
      if (!SAFE_PRODUCT_ID_PATTERN.test(productId)) {
        res.status(400).json({ error: 'INVALID_PRODUCT_ID' }); return;
      }
      const storagePath = typeof req.body?.storagePath === 'string' ? req.body.storagePath : '';
      const prefix = `cloudinary:${CLOUDINARY_FOLDER_ROOT}/`;
      if (!storagePath.startsWith(prefix)) {
        res.status(400).json({ error: 'INVALID_IMAGE_ID' });
        return;
      }
      const publicId = storagePath.slice('cloudinary:'.length);
      const publicIdMatch = SAFE_CLOUDINARY_PUBLIC_ID_PATTERN.exec(publicId);
      if (!publicIdMatch || publicIdMatch[1] !== productId) {
        res.status(400).json({ error: 'INVALID_IMAGE_ID' }); return;
      }

      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = signCloudinaryParams({ public_id: publicId, timestamp });
      try {
        const form = new FormData();
        form.append('public_id', publicId);
        form.append('api_key', cloudinaryApiKey);
        form.append('timestamp', timestamp);
        form.append('signature', signature);
        const upstream = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/destroy`,
          { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) }
        );
        const payload = await upstream.json().catch(() => ({})) as { result?: string };
        if (!upstream.ok || (payload.result !== 'ok' && payload.result !== 'not found')) {
          const classified = classifyCloudinaryUpstreamError(upstream.status);
          console.error('Cloudinary product delete rejected:', upstream.status);
          res.status(classified.status).json({ error: upstream.status === 429 ? 'DELETE_RATE_LIMITED' : 'CLOUDINARY_DELETE_FAILED' });
          return;
        }
        res.status(204).end();
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        console.error('Cloudinary product delete failed:', timedOut ? 'timeout' : 'upstream error');
        res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'CLOUDINARY_TIMEOUT' : 'CLOUDINARY_DELETE_FAILED' });
      }
    }
  );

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

  // ---------------------------------------------------------------------------
  // Zarinpal v4 Payment Gateway (Server-Authoritative — Iranian Toman Orders)
  // ---------------------------------------------------------------------------
  app.get('/api/payments/zarinpal/status', (_req, res) => {
    res.json({
      configured: Boolean(ZARINPAL_MERCHANT_ID && resolvePublicAppUrl()),
      sandbox: ZARINPAL_SANDBOX,
    });
  });

  app.post(
    '/api/payments/zarinpal/request',
    express.json({ limit: '16kb' }),
    async (req, res) => {
      const appUrl = resolvePublicAppUrl();
      if (!ZARINPAL_MERCHANT_ID || !appUrl) {
        res.status(503).json({ error: 'ZARINPAL_NOT_CONFIGURED' });
        return;
      }

      const rawOrderId =
        req.body && typeof req.body === 'object' ? String(req.body.orderId ?? '').trim() : '';
      if (!SAFE_ORDER_ID_PATTERN.test(rawOrderId)) {
        res.status(400).json({ error: 'INVALID_ORDER_ID' });
        return;
      }

      const adminDb = getAdminFirestore();
      let orderSnap;
      try {
        orderSnap = await adminDb.collection('orders').doc(rawOrderId).get();
      } catch (err) {
        console.error('Zarinpal request: failed to read order from Firestore', err instanceof Error ? err.message : 'unknown');
        res.status(503).json({ error: 'SERVER_DB_NOT_CONFIGURED' });
        return;
      }

      if (!orderSnap.exists) {
        res.status(404).json({ error: 'ORDER_NOT_FOUND' });
        return;
      }

      const order = orderSnap.data() ?? {};
      if (order.locale !== 'fa' || order.currency !== 'IRT' || order.paymentMethod !== 'zarinpal') {
        res.status(400).json({ error: 'ORDER_NOT_ELIGIBLE_FOR_ZARINPAL' });
        return;
      }
      if (order.paymentStatus === 'paid') {
        res.status(409).json({ error: 'ORDER_ALREADY_PAID' });
        return;
      }
      if (order.status === 'cancelled') {
        res.status(409).json({ error: 'ORDER_CANCELLED' });
        return;
      }

      // Amount strictly comes from the persisted order document (NEVER from client body)
      const amountToman = Number(order.finalAmount);
      if (!Number.isInteger(amountToman) || amountToman < 1000) {
        res.status(400).json({ error: 'INVALID_ORDER_AMOUNT' });
        return;
      }

      const trackingCode = String(order.trackingCode ?? rawOrderId);
      const callbackUrl = `${appUrl}/api/payments/zarinpal/callback?orderId=${encodeURIComponent(rawOrderId)}`;

      try {
        const zpResponse = await fetch(`${ZARINPAL_API_BASE}/pg/v4/payment/request.json`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            merchant_id: ZARINPAL_MERCHANT_ID,
            amount: amountToman,
            currency: 'IRT',
            callback_url: callbackUrl,
            description: `ARIA CARPET Order ${trackingCode}`,
            metadata: {
              order_id: trackingCode,
            },
          }),
        });

        const zpJson = (await zpResponse.json().catch(() => ({}))) as {
          data?: { code?: number; authority?: string };
          errors?: unknown;
        };

        if (!zpResponse.ok || zpJson.data?.code !== 100 || !zpJson.data?.authority) {
          console.error('Zarinpal request rejected:', zpJson.data?.code ?? zpResponse.status);
          res.status(502).json({ error: 'ZARINPAL_GATEWAY_REJECTED' });
          return;
        }

        const authority = zpJson.data.authority;
        await adminDb.collection('orders').doc(rawOrderId).update({
          paymentAuthority: authority,
          updatedAt: FieldValue.serverTimestamp(),
        });

        res.json({
          authority,
          paymentUrl: `${ZARINPAL_API_BASE}/pg/StartPay/${encodeURIComponent(authority)}`,
        });
      } catch (err) {
        console.error('Zarinpal request network error:', err instanceof Error ? err.message : 'unknown');
        res.status(502).json({ error: 'ZARINPAL_NETWORK_ERROR' });
      }
    }
  );

  app.get('/api/payments/zarinpal/callback', async (req, res) => {
    const orderId = String(req.query.orderId ?? '').trim();
    const authority = String(req.query.Authority ?? '').trim();
    const status = String(req.query.Status ?? '').trim();

    if (!ZARINPAL_MERCHANT_ID || !SAFE_ORDER_ID_PATTERN.test(orderId) || !SAFE_AUTHORITY_PATTERN.test(authority)) {
      res.redirect('/#/track?payment=error');
      return;
    }

    const adminDb = getAdminFirestore();
    const orderRef = adminDb.collection('orders').doc(orderId);

    let orderSnap;
    try {
      orderSnap = await orderRef.get();
    } catch {
      res.redirect('/#/track?payment=error');
      return;
    }

    if (!orderSnap.exists) {
      res.redirect('/#/track?payment=error');
      return;
    }

    const order = orderSnap.data() ?? {};
    const trackingCode = String(order.trackingCode ?? '');
    const trackingRef = trackingCode ? adminDb.collection('orderTracking').doc(trackingCode) : null;
    const refParam = trackingCode ? `ref=${encodeURIComponent(trackingCode)}&` : '';

    // Prevent double-verification mutation if already marked paid
    if (order.paymentStatus === 'paid') {
      res.redirect(`/#/track?${refParam}payment=success`);
      return;
    }

    // Reject forged or mismatched authority tokens
    if (!order.paymentAuthority || order.paymentAuthority !== authority) {
      res.redirect(`/#/track?${refParam}payment=failed`);
      return;
    }

    if (status !== 'OK') {
      try {
        const batch = adminDb.batch();
        batch.update(orderRef, {
          paymentStatus: 'failed',
          updatedAt: FieldValue.serverTimestamp(),
        });
        if (trackingRef) {
          batch.update(trackingRef, {
            paymentStatus: 'failed',
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        await batch.commit();
      } catch {
        // Keep safe redirect even if failure status write fails
      }
      res.redirect(`/#/track?${refParam}payment=cancelled`);
      return;
    }

    const amountToman = Number(order.finalAmount);
    if (!Number.isInteger(amountToman) || amountToman < 1000) {
      res.redirect(`/#/track?${refParam}payment=failed`);
      return;
    }

    try {
      const verifyResponse = await fetch(`${ZARINPAL_API_BASE}/pg/v4/payment/verify.json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          merchant_id: ZARINPAL_MERCHANT_ID,
          amount: amountToman,
          authority,
        }),
      });

      const verifyJson = (await verifyResponse.json().catch(() => ({}))) as {
        data?: { code?: number; ref_id?: number | string; card_pan?: string };
      };
      const code = verifyJson.data?.code;
      const refId = verifyJson.data?.ref_id ? String(verifyJson.data.ref_id) : '';

      if (verifyResponse.ok && (code === 100 || code === 101) && refId) {
        await adminDb.runTransaction(async (tx) => {
          const fresh = await tx.get(orderRef);
          if (!fresh.exists) return;
          if (fresh.data()?.paymentStatus === 'paid') return;
          tx.update(orderRef, {
            paymentStatus: 'paid',
            status: 'confirmed',
            transactionRef: refId,
            updatedAt: FieldValue.serverTimestamp(),
          });
          if (trackingRef) {
            tx.update(trackingRef, {
              paymentStatus: 'paid',
              status: 'confirmed',
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
        });
        res.redirect(`/#/track?${refParam}payment=success`);
        return;
      }

      console.error('Zarinpal verify failed:', code ?? verifyResponse.status);
      const failBatch = adminDb.batch();
      failBatch.update(orderRef, {
        paymentStatus: 'failed',
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (trackingRef) {
        failBatch.update(trackingRef, {
          paymentStatus: 'failed',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      await failBatch.commit();
      res.redirect(`/#/track?${refParam}payment=failed`);
    } catch (err) {
      console.error('Zarinpal verify network error:', err instanceof Error ? err.message : 'unknown');
      res.redirect(`/#/track?${refParam}payment=error`);
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Product Auto-Translation (FA -> EN & AR via Gemini Interactions API)
  // ---------------------------------------------------------------------------
  app.post(
    '/api/admin/translate-product',
    requireAdmin,
    express.json({ limit: '32kb' }),
    async (req, res) => {
      const adminUid = String(res.locals.adminUid ?? 'admin');
      if (!checkTranslateRateLimit(adminUid)) {
        res.status(429).json({
          error: 'TRANSLATION_RATE_LIMITED',
          message: 'Too many translation requests. Please wait a moment and try again.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'TRANSLATION_NOT_CONFIGURED',
          message: 'Server translation service is not configured (missing GEMINI_API_KEY).',
        });
        return;
      }

      const body = req.body;
      if (!body || typeof body !== 'object') {
        res.status(400).json({
          error: 'INVALID_TRANSLATION_PAYLOAD',
          message: 'Invalid translation request body.',
        });
        return;
      }

      const source: ProductTranslationPayload = {
        name: sanitizeTranslationText((body as Record<string, unknown>).name, PRODUCT_FIELD_MAX.name),
        description: sanitizeTranslationText(
          (body as Record<string, unknown>).description,
          PRODUCT_FIELD_MAX.description
        ),
        material: sanitizeTranslationText(
          (body as Record<string, unknown>).material,
          PRODUCT_FIELD_MAX.material
        ),
        color: sanitizeTranslationText(
          (body as Record<string, unknown>).color,
          PRODUCT_FIELD_MAX.color
        ),
      };

      if (!source.name) {
        res.status(400).json({
          error: 'FA_NAME_REQUIRED',
          message: 'Persian carpet name is required for translation.',
        });
        return;
      }

      const pairSchema = {
        type: 'object',
        properties: {
          en: { type: 'string' },
          ar: { type: 'string' },
        },
        required: ['en', 'ar'],
      };

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: [
            'You are a luxury Persian carpet catalog translator for ARIA CARPET.',
            'Translate each Persian (FA) product field faithfully into natural, refined English (en) and Modern Standard Arabic (ar).',
            'Rules:',
            '- For any empty input string "", return "" for both "en" and "ar".',
            '- Do NOT convert, mention, or invent prices or currencies.',
            '- In "en", use strictly Latin script (no Persian or Arabic letters).',
            '- In "ar", use strictly standard Arabic letters (never Persian-specific letters such as پ چ ژ گ ک ی).',
            '- Keep brand names, product codes, and numeric specs accurate.',
            '- Preserve concise, editorial luxury tone without adding extra marketing claims.',
          ].join('\n'),
          input: JSON.stringify(source),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                name: pairSchema,
                description: pairSchema,
                material: pairSchema,
                color: pairSchema,
              },
              required: ['name', 'description', 'material', 'color'],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          res.status(502).json({
            error: 'TRANSLATION_EMPTY_OUTPUT',
            message: 'Translation service returned an empty response.',
          });
          return;
        }

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(rawJson) as Record<string, unknown>;
        } catch {
          res.status(502).json({
            error: 'TRANSLATION_INVALID_OUTPUT',
            message: 'Translation service returned malformed JSON.',
          });
          return;
        }

        const namePair = validateTranslatedPair(source.name, parsed.name, PRODUCT_FIELD_MAX.name);
        const descriptionPair = validateTranslatedPair(
          source.description,
          parsed.description,
          PRODUCT_FIELD_MAX.description
        );
        const materialPair = validateTranslatedPair(
          source.material,
          parsed.material,
          PRODUCT_FIELD_MAX.material
        );
        const colorPair = validateTranslatedPair(
          source.color,
          parsed.color,
          PRODUCT_FIELD_MAX.color
        );

        if (!namePair || !descriptionPair || !materialPair || !colorPair) {
          res.status(502).json({
            error: 'TRANSLATION_INVALID_OUTPUT',
            message: 'Translation output failed completeness or script validation.',
          });
          return;
        }

        res.json({
          name: namePair,
          description: descriptionPair,
          material: materialPair,
          color: colorPair,
        });
      } catch (err) {
        const classified = classifyGeminiError(err);
        console.error(
          'Product translation failed:',
          classified.code,
          err instanceof Error ? err.message : 'unknown'
        );
        res.status(classified.status).json({
          error: classified.code,
          message: classified.message,
        });
      }
    }
  );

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
