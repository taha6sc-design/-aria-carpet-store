import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type { Locale } from '../i18n/types';
import { db, handleFirestoreError, OperationType } from './firebase';

export type QuoteStatus = 'new' | 'under_review' | 'quoted' | 'completed' | 'rejected';

export type PreferredContactMethod = '' | 'phone' | 'telegram' | 'whatsapp' | 'email';

export interface QuoteImageRef {
  id: string;
  url: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
}

export interface QuoteFormValues {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  country: string;
  preferredContactMethod: PreferredContactMethod;
  carpetNameOrDesign: string;
  carpetType: string;
  dimensions: string;
  material: string;
  preferredQuantity: string;
  additionalDetails: string;
}

export interface QuoteRequestRecord extends QuoteFormValues {
  id: string;
  inquiryCode: string;
  images: QuoteImageRef[];
  status: QuoteStatus;
  adminNotes: string;
  locale: Locale;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const QUOTE_LIMITS = {
  maxImages: 6,
  maxImageBytes: 5 * 1024 * 1024,
  firstNameMax: 100,
  lastNameMax: 100,
  phoneMin: 5,
  phoneMax: 40,
  countryMax: 100,
  carpetNameMax: 160,
  carpetTypeMax: 100,
  dimensionsMax: 100,
  materialMax: 100,
  quantityMax: 40,
  additionalDetailsMax: 2000,
  adminNotesMax: 3000,
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const QUOTE_STATUSES: QuoteStatus[] = [
  'new',
  'under_review',
  'quoted',
  'completed',
  'rejected',
];

export function resolveImageMimeType(file: File): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const normalized = file.type.trim().toLowerCase();
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'image/jpeg';
  if (normalized === 'image/png') return 'image/png';
  if (normalized === 'image/webp') return 'image/webp';

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';

  return null;
}

export function generateInquiryCode(): string {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `AC-${year}${month}${day}-${suffix}`;
}

export async function uploadQuoteImage(file: File): Promise<QuoteImageRef> {
  const mimeType = resolveImageMimeType(file);
  if (!mimeType) {
    throw new Error('INVALID_IMAGE_TYPE');
  }
  if (file.size <= 0 || file.size > QUOTE_LIMITS.maxImageBytes) {
    throw new Error('IMAGE_TOO_LARGE');
  }

  const response = await fetch('/api/quote-images/upload', {
    method: 'POST',
    headers: {
      'Content-Type': mimeType,
      'x-file-name': encodeURIComponent(file.name),
    },
    body: file,
  });

  if (!response.ok) {
    let serverMessage = 'UPLOAD_FAILED';
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) serverMessage = payload.error;
    } catch {
      // Keep default error key
    }
    throw new Error(serverMessage);
  }

  return (await response.json()) as QuoteImageRef;
}

function generateRequestId(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function submitQuoteRequest(
  values: QuoteFormValues,
  images: QuoteImageRef[],
  locale: Locale
): Promise<{ id: string; inquiryCode: string }> {
  const requestId = generateRequestId();
  const inquiryCode = generateInquiryCode();
  const docPath = `quoteRequests/${requestId}`;

  try {
    await setDoc(doc(db, 'quoteRequests', requestId), {
      inquiryCode,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phoneNumber: values.phoneNumber.trim(),
      country: values.country.trim(),
      preferredContactMethod: values.preferredContactMethod,
      carpetNameOrDesign: values.carpetNameOrDesign.trim(),
      carpetType: values.carpetType.trim(),
      dimensions: values.dimensions.trim(),
      material: values.material.trim(),
      preferredQuantity: values.preferredQuantity.trim(),
      additionalDetails: values.additionalDetails.trim(),
      images,
      status: 'new',
      adminNotes: '',
      locale,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return { id: requestId, inquiryCode };
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export async function listQuoteRequests(): Promise<QuoteRequestRecord[]> {
  try {
    const q = query(
      collection(db, 'quoteRequests'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        inquiryCode: String(data.inquiryCode ?? ''),
        firstName: String(data.firstName ?? ''),
        lastName: String(data.lastName ?? ''),
        phoneNumber: String(data.phoneNumber ?? ''),
        country: String(data.country ?? ''),
        preferredContactMethod: (data.preferredContactMethod ?? '') as PreferredContactMethod,
        carpetNameOrDesign: String(data.carpetNameOrDesign ?? ''),
        carpetType: String(data.carpetType ?? ''),
        dimensions: String(data.dimensions ?? ''),
        material: String(data.material ?? ''),
        preferredQuantity: String(data.preferredQuantity ?? ''),
        additionalDetails: String(data.additionalDetails ?? ''),
        images: Array.isArray(data.images) ? (data.images as QuoteImageRef[]) : [],
        status: (data.status ?? 'new') as QuoteStatus,
        adminNotes: String(data.adminNotes ?? ''),
        locale: (data.locale ?? 'fa') as Locale,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quoteRequests');
  }
}

export async function updateQuoteRequest(
  id: string,
  updates: { status: QuoteStatus; adminNotes: string }
): Promise<void> {
  const docPath = `quoteRequests/${id}`;
  try {
    await updateDoc(doc(db, 'quoteRequests', id), {
      status: updates.status,
      adminNotes: updates.adminNotes.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteQuoteRequest(
  record: QuoteRequestRecord,
  idToken: string | null
): Promise<void> {
  const docPath = `quoteRequests/${record.id}`;
  try {
    await deleteDoc(doc(db, 'quoteRequests', record.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }

  if (idToken && record.images.length > 0) {
    await Promise.allSettled(
      record.images.map((img) =>
        fetch(img.url, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        })
      )
    );
  }
}

export async function fetchProtectedImageObjectUrl(
  imageUrl: string,
  idToken: string
): Promise<string> {
  const response = await fetch(imageUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!response.ok) {
    throw new Error(`HTTP_${response.status}`);
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
