import { auth } from '../lib/firebase';
import type { LocalizedText } from '../types/commerce';

export interface ProductTranslationSource {
  name: string;
  description: string;
  material: string;
  color: string;
}

export interface ProductTranslationResult {
  name: LocalizedText;
  description: LocalizedText;
  material: LocalizedText;
  color: LocalizedText;
}

export type TranslationErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_FORBIDDEN'
  | 'TRANSLATION_NOT_CONFIGURED'
  | 'TRANSLATION_RATE_LIMITED'
  | 'TRANSLATION_QUOTA_EXCEEDED'
  | 'TRANSLATION_AUTH_FAILED'
  | 'TRANSLATION_INVALID_OUTPUT'
  | 'TRANSLATION_EMPTY_OUTPUT'
  | 'TRANSLATION_NETWORK_ERROR'
  | 'TRANSLATION_TIMEOUT'
  | 'TRANSLATION_UNAVAILABLE'
  | 'TRANSLATION_FAILED';

export class TranslationServiceError extends Error {
  readonly code: TranslationErrorCode;
  readonly status: number;

  constructor(code: TranslationErrorCode, message: string, status = 0) {
    super(message);
    this.name = 'TranslationServiceError';
    this.code = code;
    this.status = status;
  }
}

const PERSIAN_ARABIC_SCRIPT_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PERSIAN_ONLY_CHARS_RE = /[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06F0-\u06F9]/;

function assertValidPair(
  fieldName: string,
  sourceFa: string,
  pair: unknown
): { en: string; ar: string } {
  const fa = sourceFa.trim();
  if (!fa) return { en: '', ar: '' };

  if (!pair || typeof pair !== 'object') {
    throw new TranslationServiceError(
      'TRANSLATION_INVALID_OUTPUT',
      `Missing translation object for field "${fieldName}".`
    );
  }
  const { en, ar } = pair as { en?: unknown; ar?: unknown };
  const enText = typeof en === 'string' ? en.trim() : '';
  const arText = typeof ar === 'string' ? ar.trim() : '';

  if (!enText || !arText) {
    throw new TranslationServiceError(
      'TRANSLATION_INVALID_OUTPUT',
      `Incomplete EN/AR translation returned for field "${fieldName}".`
    );
  }
  if (PERSIAN_ARABIC_SCRIPT_RE.test(enText)) {
    throw new TranslationServiceError(
      'TRANSLATION_INVALID_OUTPUT',
      `English translation for "${fieldName}" contained unexpected Persian/Arabic script.`
    );
  }
  if (PERSIAN_ONLY_CHARS_RE.test(arText)) {
    throw new TranslationServiceError(
      'TRANSLATION_INVALID_OUTPUT',
      `Arabic translation for "${fieldName}" contained unexpected Persian-specific characters.`
    );
  }

  return { en: enText, ar: arText };
}

function normalizeErrorCode(raw: unknown, status: number): TranslationErrorCode {
  if (status === 401) return 'AUTH_REQUIRED';
  if (status === 403) return 'AUTH_FORBIDDEN';
  switch (raw) {
    case 'TRANSLATION_NOT_CONFIGURED':
    case 'TRANSLATION_RATE_LIMITED':
    case 'TRANSLATION_QUOTA_EXCEEDED':
    case 'TRANSLATION_AUTH_FAILED':
    case 'TRANSLATION_INVALID_OUTPUT':
    case 'TRANSLATION_EMPTY_OUTPUT':
    case 'TRANSLATION_TIMEOUT':
    case 'TRANSLATION_UNAVAILABLE':
    case 'TRANSLATION_FAILED':
      return raw;
    default:
      if (status === 429) return 'TRANSLATION_RATE_LIMITED';
      if (status === 504) return 'TRANSLATION_TIMEOUT';
      if (status === 503) return 'TRANSLATION_UNAVAILABLE';
      return 'TRANSLATION_FAILED';
  }
}

const REQUEST_TIMEOUT_MS = 25_000;

/**
 * Typed service adapter for automated server-side FA -> (EN & AR) product translation.
 * Calls POST /api/admin/translate-product with the signed-in admin's Firebase ID token
 * so API keys stay strictly on the server.
 */
export const translationService = {
  async translateProductFromFa(
    source: ProductTranslationSource
  ): Promise<ProductTranslationResult> {
    const faName = source.name.trim();
    const faDescription = source.description.trim();
    const faMaterial = source.material.trim();
    const faColor = source.color.trim();

    if (!faName) {
      throw new TranslationServiceError(
        'TRANSLATION_INVALID_OUTPUT',
        'Persian carpet name is required before translating.'
      );
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new TranslationServiceError(
        'AUTH_REQUIRED',
        'Administrator sign-in is required for translation.',
        401
      );
    }

    let idToken: string;
    try {
      idToken = await currentUser.getIdToken();
    } catch {
      throw new TranslationServiceError(
        'AUTH_REQUIRED',
        'Unable to acquire authentication token for translation.',
        401
      );
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch('/api/admin/translate-product', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          name: faName,
          description: faDescription,
          material: faMaterial,
          color: faColor,
        }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new TranslationServiceError(
          'TRANSLATION_TIMEOUT',
          'Translation request timed out. Please retry.'
        );
      }
      throw new TranslationServiceError(
        'TRANSLATION_NETWORK_ERROR',
        'Network error while reaching the translation endpoint.'
      );
    } finally {
      window.clearTimeout(timeoutId);
    }

    const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) {
      const code = normalizeErrorCode(data?.error, response.status);
      const message =
        typeof data?.message === 'string' && data.message.trim()
          ? data.message
          : 'Failed to translate product content.';
      throw new TranslationServiceError(code, message, response.status);
    }

    if (!data) {
      throw new TranslationServiceError(
        'TRANSLATION_INVALID_OUTPUT',
        'Empty JSON response received from translation service.',
        response.status
      );
    }

    const namePair = assertValidPair('name', faName, data.name);
    const descriptionPair = assertValidPair('description', faDescription, data.description);
    const materialPair = assertValidPair('material', faMaterial, data.material);
    const colorPair = assertValidPair('color', faColor, data.color);

    return {
      name: { fa: faName, en: namePair.en, ar: namePair.ar },
      description: { fa: faDescription, en: descriptionPair.en, ar: descriptionPair.ar },
      material: { fa: faMaterial, en: materialPair.en, ar: materialPair.ar },
      color: { fa: faColor, en: colorPair.en, ar: colorPair.ar },
    };
  },
};
