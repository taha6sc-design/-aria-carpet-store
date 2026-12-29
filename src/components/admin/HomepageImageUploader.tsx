import { useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { formatAdminFirestoreError } from '../../lib/firebase';
import {
  deleteHomepageImage,
  uploadHomepageImage,
  validateHomepageImageFile,
  type HomepageMediaSection,
} from '../../services/homepageContentService';
import { tr } from '../../utils/localization';

interface HomepageImageUploaderProps {
  section: HomepageMediaSection;
  imageUrl: string;
  storagePath: string;
  aspectHint: string;
  aspectClassName?: string;
  disabled?: boolean;
  onChange: (next: { imageUrl: string; imageStoragePath: string }) => void;
}

export function HomepageImageUploader({
  section,
  imageUrl,
  storagePath,
  aspectHint,
  aspectClassName = 'aspect-[4/3]',
  disabled = false,
  onChange,
}: HomepageImageUploaderProps) {
  const { locale } = useLocale();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    const validationErr = validateHomepageImageFile(file);
    if (validationErr === 'INVALID_IMAGE_TYPE') {
      setError(
        tr(
          locale,
          'فرمت تصویر نامعتبر است. فقط JPG، PNG یا WEBP مجاز است.',
          'Invalid image format. Only JPG, PNG, or WEBP are allowed.',
          'تنسيق الصورة غير صالح. يُسمح فقط بـ JPG أو PNG أو WEBP.'
        )
      );
      return;
    }
    if (validationErr === 'INVALID_IMAGE_SIZE') {
      setError(
        tr(
          locale,
          'حجم تصویر باید کمتر از ۵ مگابایت باشد.',
          'Image size must be 5 MB or less.',
          'يجب أن لا يتجاوز حجم الصورة 5 ميغابايت.'
        )
      );
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadHomepageImage(section, file);
      if (storagePath && storagePath.startsWith('homepage/')) {
        void deleteHomepageImage(storagePath);
      }
      onChange({
        imageUrl: uploaded.url,
        imageStoragePath: uploaded.storagePath,
      });
      setConfirmRemove(false);
    } catch (err) {
      setError(
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'بارگذاری تصویر ناموفق بود. قوانین Firebase Storage و اتصال اینترنت را بررسی کنید.',
            'Image upload failed. Verify Firebase Storage rules and your connection.',
            'فشل رفع الصورة. تحقق من قواعد Firebase Storage والاتصال بالإنترنت.'
          )
        )
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    if (storagePath && storagePath.startsWith('homepage/')) {
      void deleteHomepageImage(storagePath);
    }
    onChange({ imageUrl: '', imageStoragePath: '' });
    setConfirmRemove(false);
    setError(null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#3F3C36]">
          {tr(locale, 'تصویر بخش', 'Section image', 'صورة القسم')}
        </span>
        <span className="text-[11px] text-[#6B655B]">{aspectHint}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[160px_1fr] sm:items-start">
        <div
          className={`relative overflow-hidden border border-[#D6D1C6] bg-[#ECE9E2] ${aspectClassName} w-full max-w-[160px]`}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              className="h-full w-full object-cover object-center"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#7A7368]">
              <ImageIcon className="h-5 w-5" strokeWidth={1.4} aria-hidden="true" />
              <span className="text-[10px]">
                {tr(locale, 'بدون تصویر', 'No image', 'بدون صورة')}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
            disabled={disabled || uploading}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#FAF9F6] px-3.5 text-[12px] font-medium text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#FAF9F6] disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>
                {uploading
                  ? tr(locale, 'در حال آپلود...', 'Uploading...', 'جارٍ الرفع...')
                  : imageUrl
                    ? tr(locale, 'جایگزینی تصویر', 'Replace image', 'استبدال الصورة')
                    : tr(locale, 'آپلود تصویر', 'Upload image', 'رفع صورة')}
              </span>
            </button>

            {imageUrl && !confirmRemove && (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => setConfirmRemove(true)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#D8B9B6] bg-[#FAF4F3] px-3 text-[12px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{tr(locale, 'حذف تصویر', 'Remove', 'حذف')}</span>
              </button>
            )}

            {imageUrl && confirmRemove && (
              <div className="flex items-center gap-2 border border-[#D8B9B6] bg-[#FAF4F3] px-2.5 py-1 text-[11px] text-[#7A3530]">
                <span>{tr(locale, 'حذف شود؟', 'Remove image?', 'تأكيد الحذف؟')}</span>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="cursor-pointer font-semibold underline"
                >
                  {tr(locale, 'بله', 'Yes', 'نعم')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(false)}
                  className="cursor-pointer text-[#58554F] underline"
                >
                  {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                </button>
              </div>
            )}
          </div>

          <input
            type="text"
            dir="ltr"
            value={imageUrl}
            disabled={disabled || uploading}
            onChange={(e) =>
              onChange({
                imageUrl: e.target.value,
                imageStoragePath: e.target.value === imageUrl ? storagePath : '',
              })
            }
            placeholder="https://... or /assets/..."
            className="min-h-[36px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 font-mono text-[11px] text-[#141413] placeholder:text-[#9A9386] focus:border-[#9C815D] focus:outline-none disabled:opacity-60"
          />

          <p className="text-[11px] text-[#6B655B]">
            {tr(
              locale,
              'JPG، PNG یا WEBP — حداکثر ۵ مگابایت. می‌توانید فایل آپلود کنید یا نشانی مستقیم HTTPS وارد نمایید.',
              'JPG, PNG, or WEBP — max 5 MB. Upload a file to Firebase Storage or paste an HTTPS URL.',
              'JPG أو PNG أو WEBP — حد أقصى 5 ميغابايت. يمكنك رفع ملف أو لصق رابط HTTPS.'
            )}
          </p>

          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-[12px] text-[#7A3530]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
              <span>{error}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
