import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UploadQueueItem } from '../../hooks/useProductImageUpload';
import { useLocale } from '../../i18n/LocaleContext';
import { MAX_PRODUCT_IMAGES } from '../../services/productsService';
import type { ProductImage } from '../../types/commerce';
import { tr } from '../../utils/localization';

interface ProductImageUploaderProps {
  images: ProductImage[];
  queue: UploadQueueItem[];
  isUploading: boolean;
  disabled: boolean;
  bannerError: string | null;
  altFallback: string;
  onSelectFiles: (files: FileList | File[]) => Promise<void> | void;
  onReplaceFile: (index: number, file: File) => Promise<void> | void;
  onRetryItem: (itemId: string) => Promise<void> | void;
  onDismissItem: (itemId: string) => void;
  onReorder: (fromIdx: number, toIdx: number) => void;
  onMove: (idx: number, direction: -1 | 1) => void;
  onSetPrimary: (idx: number) => void;
  onRemove: (idx: number) => void;
  onClearError: () => void;
}

function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProductImageUploader({
  images,
  queue,
  isUploading,
  disabled,
  bannerError,
  altFallback,
  onSelectFiles,
  onReplaceFile,
  onRetryItem,
  onDismissItem,
  onReorder,
  onMove,
  onSetPrimary,
  onRemove,
  onClearError,
}: ProductImageUploaderProps) {
  const { locale, dir } = useLocale();
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const nonReplaceActiveCount = queue.filter(
    (item) => item.replaceIndex === null && item.status !== 'error'
  ).length;
  const totalSlotsUsed = images.length + nonReplaceActiveCount;
  const canAddMore = !disabled && totalSlotsUsed < MAX_PRODUCT_IMAGES;

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    // Clear immediately so re-selecting the exact same file always triggers onChange
    event.target.value = '';
    if (files.length === 0) return;
    void onSelectFiles(files);
  };

  const handleReplaceInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    const idx = replacingIndex;
    setReplacingIndex(null);
    if (!file || idx === null || disabled) return;
    void onReplaceFile(idx, file);
  };

  const handleZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canAddMore) return;
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!isDraggingFiles) setIsDraggingFiles(true);
  };

  const handleZoneDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDraggingFiles(false);
  };

  const handleZoneDrop = (event: DragEvent<HTMLDivElement>) => {
    setIsDraggingFiles(false);
    if (!canAddMore) return;
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) {
      void onSelectFiles(files);
    }
  };

  const handleTileDragStart = (event: DragEvent<HTMLDivElement>, idx: number) => {
    if (disabled || isUploading) {
      event.preventDefault();
      return;
    }
    setDraggedIdx(idx);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(idx));
  };

  const handleTileDragOver = (event: DragEvent<HTMLDivElement>, idx: number) => {
    if (draggedIdx === null || draggedIdx === idx) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverIdx !== idx) setDragOverIdx(idx);
  };

  const handleTileDrop = (event: DragEvent<HTMLDivElement>, targetIdx: number) => {
    event.preventDefault();
    const from = draggedIdx;
    setDraggedIdx(null);
    setDragOverIdx(null);
    if (from === null || from === targetIdx || disabled || isUploading) return;
    onReorder(from, targetIdx);
  };

  const handleTileDragEnd = () => {
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const hasAnyVisual = images.length > 0 || queue.length > 0;

  return (
    <section
      className="space-y-4"
      onDragOver={handleZoneDragOver}
      onDragLeave={handleZoneDragLeave}
      onDrop={handleZoneDrop}
    >
      {/* Hidden-visually (sr-only, NOT display:none) file inputs for reliable mobile WebView & Safari file pickers */}
      <input
        id="pf-image-upload"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        disabled={!canAddMore}
        onChange={handleFileInputChange}
        className="sr-only"
      />
      <input
        ref={replaceInputRef}
        id="pf-image-replace"
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        disabled={disabled || isUploading}
        onChange={handleReplaceInputChange}
        className="sr-only"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E1D8] pb-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-[14px] font-semibold text-[#141413]">
            {tr(
              locale,
              `۴. تصاویر فرش (${totalSlotsUsed}/${MAX_PRODUCT_IMAGES})`,
              `4. Carpet Images (${totalSlotsUsed}/${MAX_PRODUCT_IMAGES})`,
              `٤. صور السجادة (${totalSlotsUsed}/${MAX_PRODUCT_IMAGES})`
            )}
          </h3>
          {isUploading && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7B6343]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>{tr(locale, 'در حال آپلود...', 'Uploading...', 'جارٍ الرفع...')}</span>
            </span>
          )}
        </div>

        <label
          htmlFor="pf-image-upload"
          aria-disabled={!canAddMore}
          className={`inline-flex min-h-[42px] items-center gap-2 border border-[#141413] bg-[#FFFFFF] px-4 text-[12px] font-medium text-[#141413] transition-colors ${
            canAddMore
              ? 'cursor-pointer hover:bg-[#141413] hover:text-[#FAF9F6]'
              : 'pointer-events-none opacity-50'
          }`}
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>{tr(locale, 'افزودن تصویر', 'Upload Images', 'رفع صور')}</span>
        </label>
      </div>

      {bannerError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[12px] leading-[1.6] text-[#7A3530]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{bannerError}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label={tr(locale, 'بستن پیام خطا', 'Dismiss error', 'إغلاق الخطأ')}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center text-[#7A3530] hover:bg-[#EFE2E0]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {!hasAnyVisual ? (
        <label
          htmlFor="pf-image-upload"
          aria-disabled={!canAddMore}
          className={`flex w-full flex-col items-center justify-center gap-2 border border-dashed px-6 py-10 text-center transition-colors ${
            isDraggingFiles
              ? 'border-[#7B6343] bg-[#F7F1E6]'
              : 'border-[#BFB8AA] bg-[#FFFFFF] hover:border-[#9C815D]'
          } ${canAddMore ? 'cursor-pointer' : 'pointer-events-none opacity-60'}`}
        >
          <Upload className="h-6 w-6 text-[#7B6343]" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-[13px] font-medium text-[#141413]">
            {tr(
              locale,
              'برای انتخاب عکس فرش لمس کنید یا فایل را اینجا بکشید',
              'Tap to select carpet images or drag and drop here',
              'انقر لاختيار صور السجادة أو اسحب الملفات وأفلتها هنا'
            )}
          </p>
          <p className="text-[11px] leading-[1.6] text-[#6B655B]">
            JPG, PNG, WEBP ·{' '}
            {tr(
              locale,
              'فشرده‌سازی خودکار WebP · حداکثر ۱۲ تصویر (هر کدام پس از بهینه‌سازی تا ۵ مگابایت) · تصویر اول، کاور اصلی است',
              'Auto WebP optimization · Up to 12 images (max 5 MB stored) · First image is the cover',
              'تحسين تلقائي WebP · حتى ١٢ صورة (بحد أقصى 5 ميجابايت) · الصورة الأولى هي الغلاف'
            )}
          </p>
        </label>
      ) : (
        <div
          className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${
            isDraggingFiles ? 'ring-2 ring-[#9C815D] ring-offset-2' : ''
          }`}
        >
          {images.map((img, idx) => {
            const isCover = idx === 0;
            const MovePrevIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
            const MoveNextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;
            const isBeingDragged = draggedIdx === idx;
            const isDropTarget = dragOverIdx === idx;
            const hasPendingReplace = queue.some((item) => item.replaceIndex === idx);

            return (
              <div
                key={img.id}
                draggable={!disabled && !isUploading && images.length > 1}
                onDragStart={(e) => handleTileDragStart(e, idx)}
                onDragOver={(e) => handleTileDragOver(e, idx)}
                onDrop={(e) => handleTileDrop(e, idx)}
                onDragEnd={handleTileDragEnd}
                className={`flex flex-col overflow-hidden border bg-[#FFFFFF] transition-opacity duration-200 ${
                  isDropTarget
                    ? 'border-[#7B6343] ring-2 ring-[#9C815D]/50'
                    : isCover
                      ? 'border-[#9C815D]'
                      : 'border-[#D6D1C6]'
                } ${isBeingDragged ? 'opacity-45' : 'opacity-100'}`}
              >
                <div className="relative aspect-[4/5] w-full bg-[#ECE9E2]">
                  <img
                    src={img.url}
                    alt={img.alt || altFallback || 'Carpet preview'}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  {isCover && (
                    <span className="absolute start-2 top-2 inline-flex items-center gap-1 bg-[#141413]/90 px-2 py-0.5 text-[10px] font-medium text-[#FAF9F6]">
                      <Star
                        className="h-2.5 w-2.5 fill-[#C9A96E] text-[#C9A96E]"
                        aria-hidden="true"
                      />
                      <span>{tr(locale, 'کاور اصلی', 'Cover', 'الغلاف')}</span>
                    </span>
                  )}
                  {images.length > 1 && !disabled && !isUploading && (
                    <span
                      aria-hidden="true"
                      className="absolute end-2 top-2 inline-flex h-7 w-7 cursor-grab items-center justify-center bg-[#141413]/70 text-[#FAF9F6]"
                      title={tr(locale, 'برای جابه‌جایی بکشید', 'Drag to reorder', 'اسحب لإعادة الترتيب')}
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {hasPendingReplace && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#141413]/45 text-[#FAF9F6]">
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 p-2.5">
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span
                      className={
                        isCover ? 'font-semibold text-[#7B6343]' : 'text-[#6B655B]'
                      }
                    >
                      {isCover
                        ? tr(locale, 'تصویر اصلی', 'Primary', 'الصورة الرئيسية')
                        : tr(
                            locale,
                            `تصویر ${idx + 1}`,
                            `Image ${idx + 1}`,
                            `صورة ${idx + 1}`
                          )}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onMove(idx, -1)}
                        disabled={disabled || isUploading || idx === 0}
                        aria-label={tr(locale, 'جابه‌جایی به قبل', 'Move earlier', 'نقل للأمام')}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413] disabled:opacity-30"
                      >
                        <MovePrevIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMove(idx, 1)}
                        disabled={disabled || isUploading || idx === images.length - 1}
                        aria-label={tr(locale, 'جابه‌جایی به بعد', 'Move later', 'نقل للخلف')}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413] disabled:opacity-30"
                      >
                        <MoveNextIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isCover && (
                      <button
                        type="button"
                        disabled={disabled || isUploading}
                        onClick={() => onSetPrimary(idx)}
                        className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1 border border-[#D6D1C6] px-2 text-[11px] text-[#141413] hover:border-[#9C815D] disabled:opacity-40"
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span>{tr(locale, 'اصلی', 'Primary', 'رئيسية')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={disabled || isUploading}
                      onClick={() => {
                        setReplacingIndex(idx);
                        replaceInputRef.current?.click();
                      }}
                      aria-label={tr(locale, 'جایگزینی تصویر', 'Replace image', 'استبدال الصورة')}
                      className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 border border-[#D6D1C6] px-2.5 text-[11px] text-[#141413] hover:border-[#141413] disabled:opacity-40"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>{tr(locale, 'جایگزین', 'Replace', 'استبدال')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={disabled || isUploading}
                      onClick={() => onRemove(idx)}
                      aria-label={tr(locale, 'حذف تصویر', 'Remove image', 'حذف الصورة')}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3] disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {queue.map((item) => {
            const isError = item.status === 'error';
            const isPreparing = item.status === 'preparing';
            return (
              <div
                key={item.id}
                className={`flex flex-col overflow-hidden border bg-[#FFFFFF] ${
                  isError ? 'border-[#D8B9B6]' : 'border-dashed border-[#9C815D]'
                }`}
              >
                <div className="relative aspect-[4/5] w-full bg-[#ECE9E2]">
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className={`h-full w-full object-cover ${isError ? 'opacity-40 grayscale' : 'opacity-55'}`}
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#141413]/45 p-3 text-center text-[#FAF9F6]">
                    {isError ? (
                      <>
                        <AlertCircle className="h-5 w-5 text-[#F6B4AE]" aria-hidden="true" />
                        <span className="text-[11px] font-medium leading-[1.4]">
                          {tr(locale, 'آپلود ناموفق بود', 'Upload failed', 'فشل الرفع')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        <span className="text-[11px] font-medium">
                          {isPreparing
                            ? tr(locale, 'در حال بهینه‌سازی...', 'Optimizing...', 'جارٍ التحسين...')
                            : `${tr(locale, 'آپلود', 'Uploading', 'رفع')} ${item.progress}%`}
                        </span>
                        <div className="h-1.5 w-full max-w-[140px] overflow-hidden bg-white/25">
                          <div
                            className="h-full bg-[#C9A96E] transition-transform duration-150 ease-out"
                            style={{
                              width: '100%',
                              transformOrigin: dir === 'rtl' ? 'right center' : 'left center',
                              transform: `scaleX(${isPreparing ? 0.12 : Math.max(0.05, item.progress / 100)})`,
                            }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-2.5 text-[11px]">
                  <div>
                    <span className="block truncate font-medium text-[#141413]">
                      {item.fileName}
                    </span>
                    <span dir="ltr" className="tabular-nums text-[10px] text-[#6B655B]">
                      {formatBytesCompact(item.originalBytes)}
                      {item.finalBytes !== null && item.finalBytes !== item.originalBytes
                        ? ` → ${formatBytesCompact(item.finalBytes)}`
                        : ''}
                    </span>
                    {isError && item.errorMessage && (
                      <p className="mt-1 line-clamp-3 text-[10px] leading-[1.5] text-[#7A3530]">
                        {item.errorMessage}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isError && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void onRetryItem(item.id)}
                        className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 border border-[#141413] bg-[#141413] px-2 text-[10px] font-medium text-[#FAF9F6] hover:bg-[#7B6343] disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismissItem(item.id)}
                      aria-label={
                        isError
                          ? tr(locale, 'حذف از صف', 'Dismiss failed upload', 'إزالة')
                          : tr(locale, 'لغو آپلود', 'Cancel upload', 'إلغاء الرفع')
                      }
                      className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 border border-[#D8B9B6] px-2 text-[10px] text-[#7A3530] hover:bg-[#FAF4F3] ${
                        isError ? '' : 'w-full'
                      }`}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {isError
                          ? tr(locale, 'حذف', 'Remove', 'حذف')
                          : tr(locale, 'لغو', 'Cancel', 'إلغاء')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {canAddMore && (
            <label
              htmlFor="pf-image-upload"
              className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-[#BFB8AA] bg-[#FAF9F6] p-4 text-center text-[#58554F] transition-colors hover:border-[#9C815D] hover:text-[#141413]"
            >
              <ImagePlus className="h-5 w-5 text-[#7B6343]" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-[11px] font-medium">
                {tr(locale, 'افزودن تصویر دیگر', 'Add another', 'إضافة صورة')}
              </span>
            </label>
          )}
        </div>
      )}
    </section>
  );
}
