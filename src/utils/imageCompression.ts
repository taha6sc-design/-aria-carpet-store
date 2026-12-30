export const MAX_UPLOAD_INPUT_BYTES = 20 * 1024 * 1024; // Accept high-res camera originals up to 20 MB pre-compression
export const MAX_STORED_IMAGE_BYTES = 5 * 1024 * 1024; // Matches storage.rules 5 MB ceiling
export const DEFAULT_MAX_DIMENSION_PX = 1800;

export type ImagePrepErrorCode =
  | 'EMPTY_FILE'
  | 'INVALID_IMAGE_TYPE'
  | 'INPUT_TOO_LARGE'
  | 'DECODE_FAILED'
  | 'COMPRESSION_FAILED'
  | 'OUTPUT_TOO_LARGE';

export class ImagePreparationError extends Error {
  readonly code: ImagePrepErrorCode;

  constructor(code: ImagePrepErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ImagePreparationError';
    this.code = code;
  }
}

export interface PreparedImageResult {
  file: File;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  ext: 'webp' | 'jpg' | 'png';
  width: number;
  height: number;
  originalBytes: number;
  finalBytes: number;
  wasCompressed: boolean;
}

const DIRECT_ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const EXT_MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  pjpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
};

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/x-png': 'image/png',
};

/**
 * Resolves a normalized image MIME type, handling mobile browser quirks such as
 * `image/jpg` or empty `file.type` on Android/Telegram/WhatsApp pickers.
 */
export function normalizeImageMime(file: Pick<File, 'type' | 'name'>): string {
  const rawType = (file.type ?? '').trim().toLowerCase();
  if (rawType) {
    return MIME_ALIASES[rawType] ?? rawType;
  }
  const ext = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
  return EXT_MIME_MAP[ext] ?? '';
}

export function isSupportedInputImage(file: Pick<File, 'type' | 'name'>): boolean {
  const mime = normalizeImageMime(file);
  if (!mime) return false;
  if (DIRECT_ALLOWED_MIMES.has(mime)) return true;
  // Allow modern camera/browser formats if the browser can decode them to WebP/JPEG via Canvas
  return mime === 'image/heic' || mime === 'image/heif' || mime === 'image/avif';
}

function replaceFileExtension(name: string, nextExt: string): string {
  const base = name.replace(/\.[^.]+$/, '').trim() || 'carpet-image';
  return `${base.slice(0, 100)}.${nextExt}`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function decodeImageDimensions(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; dispose: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => {
          ctx.drawImage(bitmap, 0, 0, w, h);
        },
        dispose: () => {
          bitmap.close();
        },
      };
    } catch {
      // Fallback to HTMLImageElement for browsers that fail createImageBitmap on specific profiles
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
    };

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        cleanup();
        reject(new ImagePreparationError('DECODE_FAILED', 'Decoded image has invalid dimensions.'));
        return;
      }
      resolve({
        width,
        height,
        draw: (ctx, w, h) => {
          ctx.drawImage(img, 0, 0, w, h);
        },
        dispose: cleanup,
      });
    };

    img.onerror = () => {
      cleanup();
      reject(new ImagePreparationError('DECODE_FAILED', 'Unable to decode the selected image file.'));
    };

    img.src = url;
  });
}

function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width, height };
  }
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Validates and compresses high-resolution carpet photography client-side using Canvas.
 * Converts eligible images to WebP (with JPEG fallback on older engines), preserves
 * aspect ratio, keeps small already-optimized files crisp, and guarantees the output
 * adheres to storage.rules (`image/(jpeg|png|webp)`, <= 5 MB).
 */
export async function prepareProductImageForUpload(
  file: File,
  options: {
    maxDimension?: number;
    targetMaxBytes?: number;
    signal?: AbortSignal;
  } = {}
): Promise<PreparedImageResult> {
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION_PX;
  const targetMaxBytes = options.targetMaxBytes ?? MAX_STORED_IMAGE_BYTES;

  if (options.signal?.aborted) {
    throw new ImagePreparationError('COMPRESSION_FAILED', 'Operation canceled.');
  }

  if (file.size <= 0) {
    throw new ImagePreparationError('EMPTY_FILE', 'Selected image file is empty.');
  }

  const normalizedMime = normalizeImageMime(file);
  if (!isSupportedInputImage(file)) {
    throw new ImagePreparationError('INVALID_IMAGE_TYPE', `Unsupported file type: ${normalizedMime || 'unknown'}`);
  }

  if (file.size > MAX_UPLOAD_INPUT_BYTES) {
    throw new ImagePreparationError('INPUT_TOO_LARGE', 'Original image exceeds 20 MB limit.');
  }

  const canPassThroughDirectly =
    DIRECT_ALLOWED_MIMES.has(normalizedMime) && file.size <= targetMaxBytes;

  // Attempt Canvas decode + WebP optimization; if browser lacks Canvas or decoding fails
  // for an already-valid <=5MB JPG/PNG/WEBP, fall back safely to uploading the original file.
  if (typeof document === 'undefined') {
    if (canPassThroughDirectly) {
      const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
      return {
        file: file.type === normalizedMime ? file : new File([file], replaceFileExtension(file.name, ext), { type: normalizedMime }),
        mimeType: normalizedMime as 'image/webp' | 'image/jpeg' | 'image/png',
        ext,
        width: 0,
        height: 0,
        originalBytes: file.size,
        finalBytes: file.size,
        wasCompressed: false,
      };
    }
    throw new ImagePreparationError('COMPRESSION_FAILED', 'Canvas unavailable for image compression.');
  }

  let decoded: Awaited<ReturnType<typeof decodeImageDimensions>>;
  try {
    decoded = await decodeImageDimensions(file);
  } catch (err) {
    if (canPassThroughDirectly) {
      const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
      return {
        file: file.type === normalizedMime ? file : new File([file], replaceFileExtension(file.name, ext), { type: normalizedMime }),
        mimeType: normalizedMime as 'image/webp' | 'image/jpeg' | 'image/png',
        ext,
        width: 0,
        height: 0,
        originalBytes: file.size,
        finalBytes: file.size,
        wasCompressed: false,
      };
    }
    throw err instanceof ImagePreparationError
      ? err
      : new ImagePreparationError('DECODE_FAILED', 'Browser could not decode this image.');
  }

  try {
    if (options.signal?.aborted) {
      throw new ImagePreparationError('COMPRESSION_FAILED', 'Operation canceled.');
    }

    const shouldSkipResize =
      DIRECT_ALLOWED_MIMES.has(normalizedMime) &&
      file.size <= 350 * 1024 &&
      Math.max(decoded.width, decoded.height) <= maxDimension;

    if (shouldSkipResize) {
      const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
      return {
        file: file.type === normalizedMime ? file : new File([file], replaceFileExtension(file.name, ext), { type: normalizedMime }),
        mimeType: normalizedMime as 'image/webp' | 'image/jpeg' | 'image/png',
        ext,
        width: decoded.width,
        height: decoded.height,
        originalBytes: file.size,
        finalBytes: file.size,
        wasCompressed: false,
      };
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: normalizedMime === 'image/png' });
    if (!ctx) {
      if (canPassThroughDirectly) {
        const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
        return {
          file,
          mimeType: normalizedMime as 'image/webp' | 'image/jpeg' | 'image/png',
          ext,
          width: decoded.width,
          height: decoded.height,
          originalBytes: file.size,
          finalBytes: file.size,
          wasCompressed: false,
        };
      }
      throw new ImagePreparationError('COMPRESSION_FAILED', 'Canvas 2D context unavailable.');
    }

    const dimensionSteps = [maxDimension, Math.round(maxDimension * 0.8), 1200];
    const qualitySteps = [0.85, 0.78, 0.7];
    let bestBlob: Blob | null = null;
    let bestWidth = decoded.width;
    let bestHeight = decoded.height;
    let chosenMime: 'image/webp' | 'image/jpeg' = 'image/webp';

    for (const dimCap of dimensionSteps) {
      const scaled = computeScaledDimensions(decoded.width, decoded.height, dimCap);
      canvas.width = scaled.width;
      canvas.height = scaled.height;
      ctx.clearRect(0, 0, scaled.width, scaled.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      decoded.draw(ctx, scaled.width, scaled.height);

      for (const quality of qualitySteps) {
        if (options.signal?.aborted) {
          throw new ImagePreparationError('COMPRESSION_FAILED', 'Operation canceled.');
        }

        let blob = await canvasToBlob(canvas, 'image/webp', quality);
        let mime: 'image/webp' | 'image/jpeg' = 'image/webp';
        if (!blob || blob.type !== 'image/webp') {
          blob = await canvasToBlob(canvas, 'image/jpeg', quality);
          mime = 'image/jpeg';
        }

        if (blob && blob.size > 0) {
          bestBlob = blob;
          bestWidth = scaled.width;
          bestHeight = scaled.height;
          chosenMime = mime;
          if (blob.size <= targetMaxBytes) {
            break;
          }
        }
      }

      if (bestBlob && bestBlob.size <= targetMaxBytes) {
        break;
      }
    }

    // Release canvas backing store promptly on memory-constrained mobile devices
    canvas.width = 0;
    canvas.height = 0;

    if (!bestBlob) {
      if (canPassThroughDirectly) {
        const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
        return {
          file,
          mimeType: normalizedMime as 'image/webp' | 'image/jpeg' | 'image/png',
          ext,
          width: decoded.width,
          height: decoded.height,
          originalBytes: file.size,
          finalBytes: file.size,
          wasCompressed: false,
        };
      }
      throw new ImagePreparationError('COMPRESSION_FAILED', 'Failed to encode compressed image.');
    }

    // If re-encoding inflated a small original file that already satisfied rules, keep original
    if (canPassThroughDirectly && bestBlob.size >= file.size) {
      const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
      return {
        file: file.type === normalizedMime ? file : new File([file], replaceFileExtension(file.name, ext), { type: normalizedMime }),
        mimeType: normalizedMime as 'image/webp' | 'image/jpeg' | 'image/png',
        ext,
        width: decoded.width,
        height: decoded.height,
        originalBytes: file.size,
        finalBytes: file.size,
        wasCompressed: false,
      };
    }

    if (bestBlob.size > targetMaxBytes) {
      throw new ImagePreparationError('OUTPUT_TOO_LARGE', 'Image remains above 5 MB after compression.');
    }

    const ext: 'webp' | 'jpg' = chosenMime === 'image/webp' ? 'webp' : 'jpg';
    const nextFile = new File([bestBlob], replaceFileExtension(file.name, ext), {
      type: chosenMime,
      lastModified: Date.now(),
    });

    return {
      file: nextFile,
      mimeType: chosenMime,
      ext,
      width: bestWidth,
      height: bestHeight,
      originalBytes: file.size,
      finalBytes: nextFile.size,
      wasCompressed: true,
    };
  } finally {
    decoded.dispose();
  }
}
