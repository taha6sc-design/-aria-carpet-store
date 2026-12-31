import { useCallback, useEffect, useRef, useState } from 'react';
import type { Locale } from '../i18n/types';
import { getFirebaseErrorCode } from '../lib/firebase';
import {
  cleanupOrphanProductImages,
  MAX_PRODUCT_IMAGES,
  uploadProductImage,
} from '../services/productsService';
import type { ProductImage } from '../types/commerce';
import {
  ImagePreparationError,
  prepareProductImageForUpload,
} from '../utils/imageCompression';
import { tr } from '../utils/localization';

export type UploadItemStatus = 'preparing' | 'uploading' | 'error';

export interface UploadQueueItem {
  id: string;
  fileName: string;
  previewUrl: string;
  originalFile: File;
  status: UploadItemStatus;
  progress: number;
  errorMessage: string | null;
  errorCode: string | null;
  replaceIndex: number | null;
  originalBytes: number;
  finalBytes: number | null;
}

export function normalizeProductImageList(list: ProductImage[]): ProductImage[] {
  return list.slice(0, MAX_PRODUCT_IMAGES).map((img, idx) => ({
    ...img,
    sortOrder: idx,
    isPrimary: idx === 0,
  }));
}

export function formatProductUploadError(
  err: unknown,
  locale: Locale,
  action: 'upload' | 'replace' = 'upload'
): { message: string; code: string | null } {
  if (err instanceof ImagePreparationError) {
    switch (err.code) {
      case 'EMPTY_FILE':
        return {
          code: err.code,
          message: tr(
            locale,
            'فایل انتخاب‌شده خالی است.',
            'The selected file is empty.',
            'الملف المختار فارغ.'
          ),
        };
      case 'INVALID_IMAGE_TYPE':
        return {
          code: err.code,
          message: tr(
            locale,
            'فرمت فایل پشتیبانی نمی‌شود. فقط تصاویر JPG، PNG، WEBP یا فرمت‌های استاندارد دوربین مجاز هستند.',
            'Unsupported file format. Please choose JPG, PNG, or WEBP carpet images.',
            'صيغة الملف غير مدعومة. يرجى اختيار صور JPG أو PNG أو WEBP.'
          ),
        };
      case 'INPUT_TOO_LARGE':
        return {
          code: err.code,
          message: tr(
            locale,
            'حجم فایل اصلی بیش از ۲۰ مگابایت است. لطفاً تصویر سبک‌تری انتخاب کنید.',
            'Original image exceeds the 20 MB pre-compression limit.',
            'يتجاوز حجم الصورة الأصلية الحد الأقصى (20 ميجابايت).'
          ),
        };
      case 'OUTPUT_TOO_LARGE':
        return {
          code: err.code,
          message: tr(
            locale,
            'حتی پس از فشرده‌سازی خودکار، حجم تصویر بیشتر از ۵ مگابایت است.',
            'Image remains larger than 5 MB even after compression.',
            'لا يزال حجم الصورة أكبر من 5 ميجابايت بعد الضغط.'
          ),
        };
      case 'DECODE_FAILED':
        return {
          code: err.code,
          message: tr(
            locale,
            'مرورگر نتوانست این تصویر را بخواند. لطفاً تصویر را به JPG یا PNG تبدیل کرده و دوباره تلاش کنید.',
            'The browser could not decode this image. Please convert it to JPG or PNG and try again.',
            'تعذر على المتصفح قراءة هذه الصورة. يرجى تحويلها إلى JPG أو PNG والمحاولة مجدداً.'
          ),
        };
      default:
        return {
          code: err.code,
          message: tr(
            locale,
            'آماده‌سازی و فشرده‌سازی تصویر انجام نشد. لطفاً دوباره تلاش کنید.',
            'Image optimization failed. Please try again.',
            'تعذر تجهيز الصورة وضغطها. يرجى المحاولة مجدداً.'
          ),
        };
    }
  }

  const code =
    (err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '') ||
    getFirebaseErrorCode(err) || '';
  const rawMsg = err instanceof Error ? err.message.toLowerCase() : '';
  const suffix = code ? ' (' + code + ')' : '';
  const message = (fa: string, en: string, ar: string) => tr(locale, fa, en, ar) + suffix;
  if (['storage/unauthorized', 'storage/unauthenticated', 'http_401', 'http_403', 'permission-denied', 'unauthenticated'].includes(code)) {
    return { code, message: message('دسترسی مدیر برای آپلود تصویر تأیید نشد. دوباره وارد حساب مدیر شوید.', 'Administrator access was denied. Sign in again with an authorized admin account.', 'تم رفض صلاحية المدير لرفع الصورة. يرجى تسجيل الدخول مجدداً بحساب مدير.') };
  }
  if (code === 'CLOUDINARY_NOT_CONFIGURED') return { code, message: message('تنظیمات Cloudinary روی سرور کامل نیست.', 'Cloudinary is not configured on the server.', 'إعدادات Cloudinary غير مكتملة على الخادم.') };
  if (code === 'CLOUDINARY_QUOTA_EXCEEDED') return { code, message: message('سهمیه فضای ذخیره‌سازی Cloudinary تکمیل شده است.', 'Cloudinary storage quota has been exceeded.', 'تم تجاوز حصة التخزين في Cloudinary.') };
  if (code === 'CLOUDINARY_AUTH_FAILED') return { code, message: message('احراز هویت Cloudinary ناموفق بود. کلیدهای سرور را بررسی کنید.', 'Cloudinary rejected the server credentials.', 'رفض Cloudinary بيانات اعتماد الخادم.') };
  if (['CLOUDINARY_RATE_LIMITED', 'UPLOAD_RATE_LIMITED', 'DELETE_RATE_LIMITED', 'HTTP_429'].includes(code)) return { code, message: message('تعداد درخواست‌ها بیش از حد مجاز است. چند دقیقه بعد دوباره تلاش کنید.', 'Too many requests. Please wait a few minutes and retry.', 'عدد الطلبات تجاوز الحد المسموح. يرجى الانتظار بضع دقائق ثم المحاولة.') };
  if (['INVALID_IMAGE_FILE', 'INVALID_IMAGE_TYPE', 'IMAGE_CONTENT_MISMATCH', 'CLOUDINARY_INVALID_REQUEST'].includes(code)) return { code, message: message('فایل تصویر معتبر نیست. فقط JPG، PNG و WEBP پشتیبانی می‌شوند.', 'The image file is invalid. Only JPG, PNG, and WEBP are supported.', 'ملف الصورة غير صالح. الصيغ المدعومة هي JPG وPNG وWEBP فقط.') };
  if (['INVALID_IMAGE_SIZE', 'IMAGE_TOO_LARGE', 'HTTP_413'].includes(code)) return { code, message: message('حجم تصویر بیشتر از حد مجاز ۵ مگابایت است.', 'The image exceeds the 5 MB size limit.', 'يتجاوز حجم الصورة الحد الأقصى البالغ 5 ميجابايت.') };
  if (['INVALID_PRODUCT_ID', 'INVALID_IMAGE_ID', 'IMAGE_PRODUCT_MISMATCH', 'CLOUDINARY_INVALID_RESPONSE'].includes(code)) return { code, message: message('شناسه محصول یا تصویر معتبر نیست.', 'The product or image identifier is invalid.', 'معرّف المنتج أو الصورة غير صالح.') };
  if (code === 'storage/canceled') return { code, message: message('بارگذاری تصویر لغو شد.', 'Image upload was canceled.', 'تم إلغاء رفع الصورة.') };
  if (code === 'CLOUDINARY_TIMEOUT' || code === 'storage/retry-limit-exceeded') return { code, message: message('زمان ارتباط با Cloudinary به پایان رسید. دوباره تلاش کنید.', 'The Cloudinary request timed out. Please retry.', 'انتهت مهلة الاتصال بـCloudinary. يرجى المحاولة مجدداً.') };
  if (['CLOUDINARY_DELETE_FAILED', 'CLOUDINARY_UPLOAD_FAILED', 'CLOUDINARY_UPSTREAM_ERROR', 'HTTP_502', 'HTTP_503'].includes(code)) return { code, message: message('ارتباط با سرویس تصاویر با خطا مواجه شد. دوباره تلاش کنید.', 'The image service returned an error. Please retry.', 'حدث خطأ في خدمة الصور. يرجى المحاولة مجدداً.') };
  if (code === 'UPLOAD_NETWORK_ERROR' || rawMsg.includes('failed to fetch') || rawMsg.includes('network')) return { code, message: message('خطای شبکه هنگام آپلود تصویر رخ داد. اتصال اینترنت را بررسی کنید.', 'A network error interrupted the image upload. Check your connection.', 'حدث خطأ في الشبكة أثناء رفع الصورة. تحقق من الاتصال.') };
  return {
    code: code || null,
    message: (action === 'replace'
      ? tr(locale, 'جایگزینی تصویر ناموفق بود. دوباره تلاش کنید.', 'Image replacement failed. Please retry.', 'فشل استبدال الصورة. يرجى المحاولة مجدداً.')
      : tr(locale, 'آپلود تصویر ناموفق بود. دوباره تلاش کنید.', 'Image upload failed. Please retry.', 'فشل رفع الصورة. يرجى المحاولة مجدداً.')) + suffix,
  };
}

interface UseProductImageUploadOptions {
  productId: string;
  locale: Locale;
  getAltText: () => string;
}

export function useProductImageUpload({
  productId,
  locale,
  getAltText,
}: UseProductImageUploadOptions) {
  const [images, setImages] = useState<ProductImage[]>([]);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const isMountedRef = useRef(true);
  const imagesRef = useRef<ProductImage[]>([]);
  const queueRef = useRef<UploadQueueItem[]>([]);
  const productIdRef = useRef(productId);
  const localeRef = useRef(locale);
  const getAltTextRef = useRef(getAltText);

  const previewUrlsRef = useRef<Set<string>>(new Set());
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const sessionUploadedPathsRef = useRef<string[]>([]);
  const removedStoragePathsRef = useRef<string[]>([]);

  imagesRef.current = images;
  queueRef.current = queue;
  productIdRef.current = productId;
  localeRef.current = locale;
  getAltTextRef.current = getAltText;

  const revokePreview = useCallback((url: string) => {
    if (previewUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      previewUrlsRef.current.delete(url);
    }
  }, []);

  const revokeAllPreviews = useCallback(() => {
    for (const url of previewUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    previewUrlsRef.current.clear();
  }, []);

  const abortAllActive = useCallback(() => {
    for (const controller of abortControllersRef.current.values()) {
      controller.abort();
    }
    abortControllersRef.current.clear();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortAllActive();
      revokeAllPreviews();
    };
  }, [abortAllActive, revokeAllPreviews]);

  const updateQueueItem = useCallback((id: string, patch: Partial<UploadQueueItem>) => {
    if (!isMountedRef.current) return;
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }, []);

  const removeQueueItem = useCallback(
    (id: string) => {
      const target = queueRef.current.find((item) => item.id === id);
      if (target) {
        revokePreview(target.previewUrl);
      }
      if (!isMountedRef.current) return;
      setQueue((prev) => prev.filter((item) => item.id !== id));
    },
    [revokePreview]
  );

  const processSingleItem = useCallback(
    async (item: UploadQueueItem) => {
      const existingCtrl = abortControllersRef.current.get(item.id);
      existingCtrl?.abort();
      const controller = new AbortController();
      abortControllersRef.current.set(item.id, controller);

      updateQueueItem(item.id, {
        status: 'preparing',
        progress: 0,
        errorMessage: null,
        errorCode: null,
      });

      const activeProductId = productIdRef.current;
      const action: 'upload' | 'replace' = item.replaceIndex !== null ? 'replace' : 'upload';

      try {
        const prepared = await prepareProductImageForUpload(item.originalFile, {
          signal: controller.signal,
        });

        if (!isMountedRef.current || controller.signal.aborted || productIdRef.current !== activeProductId) {
          return;
        }

        updateQueueItem(item.id, {
          status: 'uploading',
          progress: 2,
          finalBytes: prepared.finalBytes,
        });

        const uploaded = await uploadProductImage(
          activeProductId,
          prepared.file,
          getAltTextRef.current() || prepared.file.name,
          {
            signal: controller.signal,
            timeoutMs: 45_000,
            onProgress: (percent) => {
              if (!isMountedRef.current || controller.signal.aborted) return;
              updateQueueItem(item.id, {
                status: 'uploading',
                progress: Math.max(2, percent),
              });
            },
          }
        );

        if (!isMountedRef.current || controller.signal.aborted || productIdRef.current !== activeProductId) {
          if (uploaded.storagePath) {
            void cleanupOrphanProductImages([uploaded.storagePath], activeProductId);
          }
          return;
        }

        if (uploaded.storagePath) {
          sessionUploadedPathsRef.current.push(uploaded.storagePath);
        }

        if (item.replaceIndex !== null) {
          const targetIdx = item.replaceIndex;
          const oldImg = imagesRef.current[targetIdx];
          if (oldImg?.storagePath) {
            removedStoragePathsRef.current.push(oldImg.storagePath);
          }
          setImages((prev) => {
            if (targetIdx < 0 || targetIdx >= prev.length) {
              return normalizeProductImageList([...prev, uploaded]);
            }
            const copy = [...prev];
            copy[targetIdx] = { ...uploaded, sortOrder: targetIdx };
            return normalizeProductImageList(copy);
          });
        } else {
          setImages((prev) => normalizeProductImageList([...prev, uploaded]));
        }

        setDirty(true);
        removeQueueItem(item.id);
      } catch (err) {
        if (controller.signal.aborted || !isMountedRef.current || productIdRef.current !== activeProductId) {
          return;
        }
        const formatted = formatProductUploadError(err, localeRef.current, action);
        updateQueueItem(item.id, {
          status: 'error',
          progress: 0,
          errorMessage: formatted.message,
          errorCode: formatted.code,
        });
        setBannerError(formatted.message);
        console.error('[ProductImageUpload] failed:', {
          fileName: item.fileName,
          code: formatted.code,
          error: err,
        });
      } finally {
        if (abortControllersRef.current.get(item.id) === controller) {
          abortControllersRef.current.delete(item.id);
        }
      }
    },
    [updateQueueItem, removeQueueItem]
  );

  const enqueueFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setBannerError(null);
      const occupiedCount =
        imagesRef.current.length +
        queueRef.current.filter((item) => item.replaceIndex === null && item.status !== 'error').length;
      const remaining = MAX_PRODUCT_IMAGES - occupiedCount;

      if (remaining <= 0) {
        setBannerError(
          tr(
            localeRef.current,
            `حداکثر ${MAX_PRODUCT_IMAGES} تصویر برای هر فرش مجاز است.`,
            `Maximum ${MAX_PRODUCT_IMAGES} images allowed per carpet.`,
            `الحد الأقصى هو ${MAX_PRODUCT_IMAGES} صورة لكل سجادة.`
          )
        );
        return;
      }

      const accepted = files.slice(0, remaining);
      if (files.length > remaining) {
        setBannerError(
          tr(
            localeRef.current,
            `فقط ${remaining} تصویر دیگر مجاز است؛ فایل‌های اضافی انتخاب نشدند.`,
            `Only ${remaining} more image(s) allowed; extra files were skipped.`,
            `يُسمح بـ ${remaining} صورة إضافية فقط؛ تم تخطي الملفات الزائدة.`
          )
        );
      }

      const newItems: UploadQueueItem[] = accepted.map((file, idx) => {
        const previewUrl = URL.createObjectURL(file);
        previewUrlsRef.current.add(previewUrl);
        return {
          id: `up-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name || `carpet-${idx + 1}.jpg`,
          previewUrl,
          originalFile: file,
          status: 'preparing',
          progress: 0,
          errorMessage: null,
          errorCode: null,
          replaceIndex: null,
          originalBytes: file.size,
          finalBytes: null,
        };
      });

      setQueue((prev) => [...prev, ...newItems]);

      // Process sequentially to avoid exhausting mobile memory during Canvas decoding & keep progress crystal clear
      for (const item of newItems) {
        await processSingleItem(item);
      }
    },
    [processSingleItem]
  );

  const replaceAt = useCallback(
    async (index: number, file: File) => {
      if (index < 0 || index >= imagesRef.current.length) return;
      setBannerError(null);

      // Abort any existing replace queued for this exact slot
      const prevForSlot = queueRef.current.filter((item) => item.replaceIndex === index);
      for (const prevItem of prevForSlot) {
        abortControllersRef.current.get(prevItem.id)?.abort();
        removeQueueItem(prevItem.id);
      }

      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      const item: UploadQueueItem = {
        id: `rep-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name || `carpet-replace-${index + 1}.jpg`,
        previewUrl,
        originalFile: file,
        status: 'preparing',
        progress: 0,
        errorMessage: null,
        errorCode: null,
        replaceIndex: index,
        originalBytes: file.size,
        finalBytes: null,
      };

      setQueue((prev) => [...prev, item]);
      await processSingleItem(item);
    },
    [processSingleItem, removeQueueItem]
  );

  const retryItem = useCallback(
    async (id: string) => {
      const target = queueRef.current.find((item) => item.id === id);
      if (!target) return;
      setBannerError(null);
      await processSingleItem(target);
    },
    [processSingleItem]
  );

  const dismissItem = useCallback(
    (id: string) => {
      const controller = abortControllersRef.current.get(id);
      if (controller) {
        controller.abort();
        abortControllersRef.current.delete(id);
      }
      removeQueueItem(id);
    },
    [removeQueueItem]
  );

  const reorderImages = useCallback((fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setImages((prev) => {
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return normalizeProductImageList(copy);
    });
    setDirty(true);
  }, []);

  const moveImage = useCallback(
    (idx: number, direction: -1 | 1) => {
      reorderImages(idx, idx + direction);
    },
    [reorderImages]
  );

  const setPrimaryImage = useCallback(
    (idx: number) => {
      if (idx <= 0) return;
      reorderImages(idx, 0);
    },
    [reorderImages]
  );

  const removeImage = useCallback((idx: number) => {
    const removed = imagesRef.current[idx];
    if (removed?.storagePath) {
      removedStoragePathsRef.current.push(removed.storagePath);
    }
    setImages((prev) => normalizeProductImageList(prev.filter((_, i) => i !== idx)));
    setDirty(true);
  }, []);

  const resetForSession = useCallback(
    (initialImages: ProductImage[], nextProductId: string) => {
      abortAllActive();
      revokeAllPreviews();
      productIdRef.current = nextProductId;
      sessionUploadedPathsRef.current = [];
      removedStoragePathsRef.current = [];

      const sorted = [...initialImages].sort((a, b) => a.sortOrder - b.sortOrder);
      const primaryIdx = sorted.findIndex((i) => i.isPrimary);
      if (primaryIdx > 0) {
        const [primary] = sorted.splice(primaryIdx, 1);
        sorted.unshift(primary);
      }
      setImages(normalizeProductImageList(sorted));
      setQueue([]);
      setBannerError(null);
      setDirty(false);
    },
    [abortAllActive, revokeAllPreviews]
  );

  const discardSessionUploads = useCallback(() => {
    abortAllActive();
    revokeAllPreviews();
    const orphans = [...sessionUploadedPathsRef.current];
    sessionUploadedPathsRef.current = [];
    removedStoragePathsRef.current = [];
    setQueue([]);
    setBannerError(null);
    if (orphans.length > 0) {
      void cleanupOrphanProductImages(orphans, productIdRef.current).then((result) => {
        if (result.failed.length > 0) console.error('[useProductImageUpload.discardSessionUploads] Cloudinary cleanup failed:', result.failed);
      });
    }
  }, [abortAllActive, revokeAllPreviews]);

  const commitSession = useCallback(async () => {
    const toDelete = [...removedStoragePathsRef.current];
    sessionUploadedPathsRef.current = [];
    removedStoragePathsRef.current = [];
    setDirty(false);
    if (toDelete.length > 0) {
      const result = await cleanupOrphanProductImages(toDelete, productIdRef.current);
      if (result.failed.length > 0) {
        if (isMountedRef.current) {
          setBannerError(tr(
            localeRef.current,
            'برخی تصاویر قدیمی در Cloudinary حذف نشدند. جزئیات در گزارش سرور ثبت شده است.',
            'Some old Cloudinary images could not be deleted. Details were logged.',
            'تعذر حذف بعض الصور القديمة من Cloudinary. تم تسجيل التفاصيل.'
          ));
        }
        console.error('[useProductImageUpload.commitSession] Cloudinary cleanup failed:', result.failed);
      }
    }
  }, []);

  const activeUploads = queue.filter((item) => item.status === 'preparing' || item.status === 'uploading');
  const failedUploads = queue.filter((item) => item.status === 'error');
  const isUploading = activeUploads.length > 0;
  const averageProgress =
    activeUploads.length > 0
      ? Math.round(
          activeUploads.reduce((sum, item) => sum + item.progress, 0) / activeUploads.length
        )
      : 0;

  return {
    images,
    queue,
    activeUploads,
    failedUploads,
    isUploading,
    averageProgress,
    bannerError,
    setBannerError,
    dirty,
    enqueueFiles,
    replaceAt,
    retryItem,
    dismissItem,
    reorderImages,
    moveImage,
    setPrimaryImage,
    removeImage,
    resetForSession,
    discardSessionUploads,
    commitSession,
    clearBannerError: useCallback(() => setBannerError(null), []),
  };
}
