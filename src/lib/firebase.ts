import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const PRIMARY_ADMIN_EMAIL = 'taha6sc@gmail.com';

const app = initializeApp(firebaseConfig);
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';

function createFirestoreClient(): Firestore {
  const settings =
    typeof window !== 'undefined'
      ? { experimentalForceLongPolling: true }
      : {};
  try {
    return initializeFirestore(app, settings, databaseId);
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const storage = getStorage(app);
// Bound retry windows so CORS/rules/network errors surface promptly instead of stalling for 10 minutes
storage.maxUploadRetryTime = 30_000;
storage.maxOperationRetryTime = 15_000;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code: string | null;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export class FirestoreAppError extends Error {
  readonly code: string | null;
  readonly operationType: OperationType;
  readonly path: string | null;

  constructor(
    message: string,
    code: string | null,
    operationType: OperationType,
    path: string | null
  ) {
    super(message);
    this.name = 'FirestoreAppError';
    this.code = code;
    this.operationType = operationType;
    this.path = path;
  }
}

export function getFirebaseErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCode = (error as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim().length > 0) {
      return rawCode.trim().toLowerCase();
    }
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('missing or insufficient permissions') || msg.includes('permission-denied')) {
      return 'permission-denied';
    }
    if (msg.includes('unauthenticated')) {
      return 'unauthenticated';
    }
    if (msg.includes('client is offline') || msg.includes('unavailable')) {
      return 'unavailable';
    }
  }
  return null;
}

export function formatAdminFirestoreError(
  error: unknown,
  locale: 'fa' | 'en' | 'ar',
  fallback: string
): string {
  const code = getFirebaseErrorCode(error);
  if (!code) return fallback;

  if (code === 'permission-denied') {
    return locale === 'fa'
      ? `دسترسی رد شد (${code}). سطح دسترسی حساب مدیر و قوانین پایگاه داده را بررسی کنید.`
      : locale === 'ar'
        ? `تم رفض الصلاحية (${code}). تحقق من صلاحيات المدير وقواعد قاعدة البيانات.`
        : `Permission denied (${code}). Verify admin access and database security rules.`;
  }

  if (code === 'unauthenticated') {
    return locale === 'fa'
      ? `نشست کاربری معتبر نیست (${code}). لطفاً دوباره وارد حساب مدیر شوید.`
      : locale === 'ar'
        ? `يلزم تسجيل الدخول (${code}). يرجى تسجيل الدخول مجدداً كمدير.`
        : `Authentication required (${code}). Please sign in again as an admin.`;
  }

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return locale === 'fa'
      ? `ارتباط با سرور پایگاه داده برقرار نشد (${code}). اتصال شبکه را بررسی کرده و دوباره تلاش کنید.`
      : locale === 'ar'
        ? `تعذر الاتصال بقاعدة البيانات مؤقتاً (${code}). تحقق من الاتصال وأعد المحاولة.`
        : `Database service is temporarily unavailable (${code}). Check your connection and retry.`;
  }

  if (code === 'failed-precondition') {
    return locale === 'fa'
      ? `پیش‌نیاز اجرای درخواست برقرار نیست (${code}). ممکن است ایندکس موردنیاز ایجاد نشده باشد.`
      : locale === 'ar'
        ? `لم يتحقق شرط الاستعلام (${code}). قد يكون هناك فهرس مطلوب غير منشأ.`
        : `Query precondition failed (${code}). A required database index may be missing.`;
  }

  if (code === 'invalid-argument') {
    return locale === 'fa'
      ? `داده‌های ارسالی نامعتبر است (${code}). مقادیر واردشده را بررسی کنید.`
      : locale === 'ar'
        ? `البيانات المرسلة غير صالحة (${code}). يرجى مراجعة المدخلات.`
        : `Invalid data submitted (${code}). Please review the entered values.`;
  }

  if (code === 'not-found') {
    return locale === 'fa'
      ? `سند موردنظر یافت نشد (${code}). ممکن است قبلاً حذف شده باشد.`
      : locale === 'ar'
        ? `لم يتم العثور على السجل المطلوب (${code}). قد يكون قد حُذف مسبقاً.`
        : `Requested record was not found (${code}). It may have been deleted.`;
  }

  if (code === 'resource-exhausted') {
    return locale === 'fa'
      ? `سهمیه درخواست‌های پایگاه داده موقتاً تکمیل شده است (${code}). کمی بعد دوباره تلاش کنید.`
      : locale === 'ar'
        ? `تم تجاوز حد الطلبات مؤقتاً (${code}). يرجى المحاولة لاحقاً.`
        : `Database quota temporarily exceeded (${code}). Please try again later.`;
  }

  return `${fallback} (${code})`;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const code = getFirebaseErrorCode(error);
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    code,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new FirestoreAppError(errInfo.error, code, operationType, path);
}

/**
 * Retries a Firestore read once after a short delay when the SDK hits a transient
 * cold-start `unavailable` / offline blip (e.g. WebChannel falling back to long-polling).
 * Never retries permission-denied, unauthenticated, or validation errors.
 */
export async function retryOnTransientOffline<T>(
  operation: () => Promise<T>,
  delayMs = 1500
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (getFirebaseErrorCode(error) !== 'unavailable') {
      throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return operation();
  }
}
