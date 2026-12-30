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

  const code = getFirebaseErrorCode(err);
  const rawMsg = err instanceof Error ? err.message.toLowerCase() : '';
  const suffix = code ? ` (${code})` : '';

  if (
    code === 'storage/unauthorized' ||
    code === 'storage/unauthenticated' ||
    code === 'http_401' ||
    code === 'http_403'
  ) {
    return {
      code,
      message: `${tr(
        locale,
        'آپلود تصویر رد شد. لطفاً از حساب مدیر خارج و دوباره وارد شوید و سطح دسترسی حساب مدیر را بررسی کنید.',
        'Upload denied. Please re-sign in as admin and verify administrator permissions.',
        'رُفض رفع الصورة. يرجى إعادة تسجيل الدخول كمدير والتحقق من صلاحيات المدير.'
      )}${suffix}`,
    };
  }

  if (code === 'cloudinary_not_configured' || code === 'http_503') {
    return {
      code,
      message: `${tr(
        locale,
        'سرویس آپلود Cloudinary روی سرور هنوز تنظیم نشده است (متغیرهای محیطی سرور کامل نیستند).',
        'Cloudinary upload service is not yet configured on the server.',
        'خدمة رفع Cloudinary غير مُهيأة بعد على الخادم.'
      )}${suffix}`,
    };
  }

  if (code === 'cloudinary_auth_failed') {
    return {
      code,
      message: `${tr(
        locale,
        'احراز هویت سرور در Cloudinary ناموفق بود. تنظیمات سرور را بررسی کنید.',
        'Server authentication with Cloudinary failed. Verify server credentials.',
        'فشل تحقق الخادم مع Cloudinary. يرجى مراجعة إعدادات الخادم.'
      )}${suffix}`,
    };
  }

  if (code === 'storage/quota-exceeded' || code === 'cloudinary_quota_exceeded') {
    return {
      code,
      message: `${tr(
        locale,
        'سهمیه فضای ذخیره‌سازی Cloudinary پر شده است.',
        'Cloudinary storage quota has been exceeded.',
        'تم تجاوز حصة التخزين في Cloudinary.'
      )}${suffix}`,
    };
  }

  if (
    code === 'upload_rate_limited' ||
    code === 'delete_rate_limited' ||
    code === 'cloudinary_rate_limited' ||
    code === 'http_429'
  ) {
    return {
      code,
      message: `${tr(
        locale,
        'تعداد درخواست‌های تصویر موقتاً زیاد بوده است. چند لحظه صبر کنید و دوباره تلاش کنید.',
        'Too many image requests. Please wait a moment and try again.',
        'عدد طلبات الصور مرتفع مؤقتاً. يرجى الانتظار قليلاً والمحاولة مجدداً.'
      )}${suffix}`,
    };
  }

  if (
    code === 'invalid_image_type' ||
    code === 'invalid_image_file' ||
    code === 'image_content_mismatch'
  ) {
    return {
      code,
      message: `${tr(
        locale,
        'فرمت یا محتوای تصویر نامعتبر است. فقط تصاویر سالم JPG، PNG یا WEBP مجاز هستند.',
        'Invalid image format or content. Only valid JPG, PNG, or WEBP images are allowed.',
        'صيغة أو محتوى الصورة غير صالح. يُسمح فقط بصور JPG أو PNG أو WEBP السليمة.'
      )}${suffix}`,
    };
  }

  if (code === 'invalid_image_size' || code === 'image_too_large' || code === 'http_413') {
    return {
      code,
      message: `${tr(
        locale,
        'حجم تصویر بیش از سقف مجاز (۵ مگابایت) است.',
        'Image exceeds the 5 MB maximum upload size.',
        'يتجاوز حجم الصورة الحد الأقصى المسموح به (5 ميجابايت).'
      )}${suffix}`,
    };
  }

  if (
    code === 'invalid_product_id' ||
    code === 'invalid_image_id' ||
    code === 'image_product_mismatch'
  ) {
    return {
      code,
      message: `${tr(
        locale,
        'شناسه محصول یا تصویر نامعتبر است و عملیات مجاز نشد.',
        'Invalid product or image identifier; the request was rejected.',
        'معرّف المنتج أو الصورة غير صالح؛ تم رفض العملية.'
      )}${suffix}`,
    };
  }

  if (code === 'storage/retry-limit-exceeded' || code === 'cloudinary_timeout') {
    return {
      code,
      message: `${tr(
        locale,
        'زمان آپلود تصویر به پایان رسید. اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.',
        'Image upload timed out. Check your connection and try again.',
        'انتهت مهلة رفع الصورة. تحقق من الاتصال بالإنترنت وأعد المحاولة.'
      )}${suffix}`,
    };
  }

  if (code === 'storage/canceled') {
    return {
      code,
      message: `${tr(
        locale,
        'بارگذاری تصویر لغو شد.',
        'Image upload was canceled.',
        'تم إلغاء رفع الصورة.'
      )}${suffix}`,
    };
  }

  if (code === 'cloudinary_delete_failed') {
    return {
      code,
      message: `${tr(
        locale,
        'حذف تصویر از Cloudinary انجام نشد. لطفاً دوباره تلاش کنید.',
        'Failed to delete image from Cloudinary. Please try again.',
        'تعذر حذف الصورة من Cloudinary. يرجى المحاولة مجدداً.'
      )}${suffix}`,
    };
  }

  if (
    code === 'upload_network_error' ||
    code === 'cloudinary_upload_failed' ||
    code === 'http_502' ||
    code === 'storage/unknown' ||
    rawMsg.includes('failed to fetch') ||
    rawMsg.includes('network')
  ) {
    return {
      code,
      message: `${tr(
        locale,
        'ارتباط با سرویس آپلود تصویر (Cloudinary) برقرار نشد. اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.',
        'Could not reach the Cloudinary image upload service. Please check your connection and retry.',
        'تعذر الاتصال بخدمة رفع الصور (Cloudinary). يرجى التحقق من الاتصال والمحاولة مجدداً.'
      )}${suffix}`,
    };
  }

  return {
    code,
    message: `${
      action === 'replace'
        ? tr(
            locale,
            'جایگزینی تصویر با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
            'Failed to replace image. Please try again.',
            'فشل استبدال الصورة. يرجى المحاولة مرة أخرى.'
          )
        : tr(
            locale,
            'آپلود تصویر ناموفق بود. لطفاً دوباره تلاش کنید.',
            'Image upload failed. Please try again.',
            'فشل رفع الصورة. يرجى المحاولة مرة أخرى.'
          )
    }${suffix}`,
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
    const activeProductId = productIdRef.current;
    const orphans = [...sessionUploadedPathsRef.current];
    sessionUploadedPathsRef.current = [];
    removedStoragePathsRef.current = [];
    setQueue([]);
    setBannerError(null);
    if (orphans.length > 0) {
      void cleanupOrphanProductImages(orphans, activeProductId).then((result) => {
        if (result.failed.length > 0) {
          console.error('[ProductImageUpload] discard cleanup failed:', {
            productId: activeProductId,
            failed: result.failed,
          });
        }
      });
    }
  }, [abortAllActive, revokeAllPreviews]);

  const commitSession = useCallback(async () => {
    const activeProductId = productIdRef.current;
    const toDelete = [...removedStoragePathsRef.current];
    sessionUploadedPathsRef.current = [];
    removedStoragePathsRef.current = [];
    setDirty(false);
    if (toDelete.length > 0) {
      const result = await cleanupOrphanProductImages(toDelete, activeProductId);
      if (result.failed.length > 0) {
        console.error('[ProductImageUpload] commit cleanup failed:', {
          productId: activeProductId,
          failed: result.failed,
        });
        if (isMountedRef.current) {
          setBannerError(
            tr(
              localeRef.current,
              'محصول ذخیره شد، اما حذف برخی تصاویر قدیمی از Cloudinary ناموفق بود.',
              'Product saved, but deleting some old Cloudinary images failed.',
              'تم حفظ المنتج، لكن تعذر حذف بعض الصور القديمة من Cloudinary.'
            )
          );
        }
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
