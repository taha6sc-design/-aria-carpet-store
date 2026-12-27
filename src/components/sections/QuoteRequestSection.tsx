import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import {
  QUOTE_LIMITS,
  resolveImageMimeType,
  submitQuoteRequest,
  uploadQuoteImage,
  type PreferredContactMethod,
  type QuoteFormValues,
  type QuoteImageRef,
} from '../../lib/quoteService';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

interface SelectedImageItem {
  localId: string;
  file: File;
  previewUrl: string;
}

const INITIAL_VALUES: QuoteFormValues = {
  firstName: '',
  lastName: '',
  phoneNumber: '',
  country: '',
  preferredContactMethod: '',
  carpetNameOrDesign: '',
  carpetType: '',
  dimensions: '',
  material: '',
  preferredQuantity: '',
  additionalDetails: '',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface QuoteRequestSectionProps {
  standalone?: boolean;
  onBackToHome?: () => void;
}

export function QuoteRequestSection({
  standalone = false,
  onBackToHome,
}: QuoteRequestSectionProps) {
  const { locale, dir, t } = useLocale();
  const [values, setValues] = useState<QuoteFormValues>(INITIAL_VALUES);
  const [selectedImages, setSelectedImages] = useState<SelectedImageItem[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitPhase, setSubmitPhase] = useState<'idle' | 'uploading' | 'submitting'>('idle');
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isSubmittingRef = useRef(false);
  const selectedImagesRef = useRef<SelectedImageItem[]>([]);
  selectedImagesRef.current = selectedImages;

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  useEffect(() => {
    return () => {
      for (const item of selectedImagesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const updateField = <K extends keyof QuoteFormValues>(key: K, value: QuoteFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (submitError) setSubmitError(null);
  };

  const addFiles = (incomingList: FileList | File[]) => {
    const incoming = Array.from(incomingList);
    if (incoming.length === 0) return;

    setImageError(null);
    setSubmitError(null);

    const remainingSlots = QUOTE_LIMITS.maxImages - selectedImages.length;
    if (remainingSlots <= 0) {
      setImageError(t.quote.errors.maxImagesExceeded);
      return;
    }

    const accepted: SelectedImageItem[] = [];
    let firstError: string | null = null;

    for (const file of incoming) {
      if (accepted.length >= remainingSlots) {
        firstError = firstError ?? t.quote.errors.maxImagesExceeded;
        break;
      }

      const mimeType = resolveImageMimeType(file);
      if (!mimeType) {
        firstError = firstError ?? t.quote.errors.imageTypeInvalid;
        continue;
      }

      if (file.size <= 0 || file.size > QUOTE_LIMITS.maxImageBytes) {
        firstError = firstError ?? t.quote.errors.imageTooLarge;
        continue;
      }

      accepted.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (accepted.length > 0) {
      setSelectedImages((prev) => [...prev, ...accepted]);
    }
    if (firstError) {
      setImageError(firstError);
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      addFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) {
      addFiles(event.dataTransfer.files);
    }
  };

  const handleRemoveImage = (localId: string) => {
    setSelectedImages((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.localId !== localId);
    });
    if (imageError) setImageError(null);
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    const firstName = values.firstName.trim();
    const lastName = values.lastName.trim();
    const phone = values.phoneNumber.trim();
    const digitsOnly = phone.replace(/[^\d]/g, '');

    if (!firstName) {
      errors.firstName = t.quote.errors.firstNameRequired;
    }
    if (!lastName) {
      errors.lastName = t.quote.errors.lastNameRequired;
    }
    if (!phone) {
      errors.phoneNumber = t.quote.errors.phoneRequired;
    } else if (digitsOnly.length < 5 || phone.length > QUOTE_LIMITS.phoneMax) {
      errors.phoneNumber = t.quote.errors.phoneInvalid;
    }

    setFieldErrors(errors);

    if (selectedImages.length === 0) {
      setImageError(t.quote.errors.imageRequired);
    }

    return Object.keys(errors).length === 0 && selectedImages.length > 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    setSubmitError(null);
    if (!validate()) return;

    isSubmittingRef.current = true;
    try {
      setSubmitPhase('uploading');
      const uploadedRefs: QuoteImageRef[] = [];
      for (const item of selectedImages) {
        try {
          const uploaded = await uploadQuoteImage(item.file);
          uploadedRefs.push(uploaded);
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg === 'INVALID_IMAGE_TYPE') {
            setImageError(t.quote.errors.imageTypeInvalid);
          } else if (msg === 'IMAGE_TOO_LARGE') {
            setImageError(t.quote.errors.imageTooLarge);
          } else {
            setImageError(t.quote.errors.uploadFailed);
          }
          setSubmitPhase('idle');
          return;
        }
      }

      setSubmitPhase('submitting');
      const result = await submitQuoteRequest(values, uploadedRefs, locale);

      for (const item of selectedImages) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setSelectedImages([]);
      setValues(INITIAL_VALUES);
      setFieldErrors({});
      setImageError(null);
      setSubmittedCode(result.inquiryCode);
    } catch {
      setSubmitError(t.quote.errors.submitFailed);
    } finally {
      setSubmitPhase('idle');
      isSubmittingRef.current = false;
    }
  };

  const handleReset = () => {
    setSubmittedCode(null);
    setSubmitError(null);
    setImageError(null);
    setFieldErrors({});
  };

  const isBusy = submitPhase !== 'idle';

  const inputBaseClass =
    'mt-2 w-full border border-[#2C2C30] bg-[#141416] px-4 py-3 text-[14px] text-[#F5F3EE] placeholder:text-[#7E7970] transition-colors duration-200 focus:border-[#9C815D] focus:outline-none disabled:opacity-60';
  const labelBaseClass = 'flex items-center justify-between text-[13px] font-medium text-[#E5E0D7]';

  return (
    <section
      id="quote"
      className={`border-t border-[#1E1E20] bg-[#0E0E0F] text-[#F5F3EE] ${
        standalone ? 'min-h-[calc(100vh-4rem)] py-12 sm:py-16 lg:py-20' : 'py-16 sm:py-20 lg:py-28'
      }`}
    >
      <Container>
        {standalone && onBackToHome && (
          <div className="mb-10">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-[13px] text-[#C8C3B9] transition-colors hover:text-[#F5F3EE]"
            >
              <BackIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span>{t.admin.backToStoreLabel}</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Heading Column */}
          <div className="lg:col-span-4">
            <SectionHeading
              kicker={t.quote.kicker}
              title={t.quote.title}
              description={t.quote.description}
              tone="dark"
            />
            <p className="mt-6 text-[13px] text-[#9E9990]">{t.quote.requiredHint}</p>
          </div>

          {/* Form / Confirmation Column */}
          <div className="lg:col-span-8">
            {submittedCode ? (
              <div
                role="status"
                aria-live="polite"
                className="border border-[#3A352C] bg-[#141416] p-8 sm:p-10"
              >
                <div className="flex items-start gap-4">
                  <CheckCircle2
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#9C815D]"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-display text-[26px] leading-[1.3] text-[#FAF9F6]">
                      {t.quote.successTitle}
                    </h3>
                    <p className="mt-4 max-w-xl text-[15px] leading-[1.9] text-[#E2DDD4]">
                      {t.quote.successMessage}
                    </p>
                    <div className="mt-6 inline-flex flex-col border-t border-[#2E2C28] pt-4">
                      <span className="text-[12px] text-[#9E9990]">
                        {t.quote.referenceCodeLabel}
                      </span>
                      <span
                        dir="ltr"
                        className="tabular-nums mt-1 font-mono text-[15px] tracking-[0.06em] text-[#F5F3EE]"
                      >
                        {submittedCode}
                      </span>
                    </div>
                    <div className="mt-8">
                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center border border-[#F5F3EE] px-6 text-[13px] font-medium text-[#F5F3EE] transition-colors hover:border-[#9C815D] hover:bg-[#9C815D] hover:text-[#080808]"
                      >
                        {t.quote.resetLabel}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="border-t border-[#262629] pt-8"
              >
                {/* Customer Information */}
                <div>
                  <h3 className="font-display text-[22px] text-[#F5F3EE]">
                    {t.quote.customerHeading}
                  </h3>
                  <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label htmlFor="quote-first-name" className={labelBaseClass}>
                        <span>
                          {t.quote.fields.firstName} <span className="text-[#9C815D]">*</span>
                        </span>
                      </label>
                      <input
                        id="quote-first-name"
                        type="text"
                        required
                        maxLength={QUOTE_LIMITS.firstNameMax}
                        disabled={isBusy}
                        value={values.firstName}
                        onChange={(e) => updateField('firstName', e.target.value)}
                        placeholder={t.quote.fields.firstNamePlaceholder}
                        aria-invalid={Boolean(fieldErrors.firstName)}
                        className={inputBaseClass}
                      />
                      {fieldErrors.firstName && (
                        <p className="mt-1.5 text-[12px] text-[#E6A29B]">{fieldErrors.firstName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="quote-last-name" className={labelBaseClass}>
                        <span>
                          {t.quote.fields.lastName} <span className="text-[#9C815D]">*</span>
                        </span>
                      </label>
                      <input
                        id="quote-last-name"
                        type="text"
                        required
                        maxLength={QUOTE_LIMITS.lastNameMax}
                        disabled={isBusy}
                        value={values.lastName}
                        onChange={(e) => updateField('lastName', e.target.value)}
                        placeholder={t.quote.fields.lastNamePlaceholder}
                        aria-invalid={Boolean(fieldErrors.lastName)}
                        className={inputBaseClass}
                      />
                      {fieldErrors.lastName && (
                        <p className="mt-1.5 text-[12px] text-[#E6A29B]">{fieldErrors.lastName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="quote-phone" className={labelBaseClass}>
                        <span>
                          {t.quote.fields.phoneNumber} <span className="text-[#9C815D]">*</span>
                        </span>
                      </label>
                      <input
                        id="quote-phone"
                        type="tel"
                        dir="ltr"
                        required
                        maxLength={QUOTE_LIMITS.phoneMax}
                        disabled={isBusy}
                        value={values.phoneNumber}
                        onChange={(e) => updateField('phoneNumber', e.target.value)}
                        placeholder={t.quote.fields.phoneNumberPlaceholder}
                        aria-invalid={Boolean(fieldErrors.phoneNumber)}
                        className={`${inputBaseClass} tabular-nums text-start`}
                      />
                      {fieldErrors.phoneNumber && (
                        <p className="mt-1.5 text-[12px] text-[#E6A29B]">{fieldErrors.phoneNumber}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="quote-country" className={labelBaseClass}>
                        <span>{t.quote.fields.country}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <input
                        id="quote-country"
                        type="text"
                        maxLength={QUOTE_LIMITS.countryMax}
                        disabled={isBusy}
                        value={values.country}
                        onChange={(e) => updateField('country', e.target.value)}
                        placeholder={t.quote.fields.countryPlaceholder}
                        className={inputBaseClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="quote-contact-method" className={labelBaseClass}>
                        <span>{t.quote.fields.preferredContactMethod}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <select
                        id="quote-contact-method"
                        disabled={isBusy}
                        value={values.preferredContactMethod}
                        onChange={(e) =>
                          updateField(
                            'preferredContactMethod',
                            e.target.value as PreferredContactMethod
                          )
                        }
                        className={inputBaseClass}
                      >
                        <option value="">{t.quote.fields.preferredContactPlaceholder}</option>
                        <option value="phone">{t.quote.fields.contactMethods.phone}</option>
                        <option value="telegram">{t.quote.fields.contactMethods.telegram}</option>
                        <option value="whatsapp">{t.quote.fields.contactMethods.whatsapp}</option>
                        <option value="email">{t.quote.fields.contactMethods.email}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Carpet Information */}
                <div className="mt-12 border-t border-[#262629] pt-8">
                  <h3 className="font-display text-[22px] text-[#F5F3EE]">
                    {t.quote.carpetHeading}
                  </h3>

                  {/* Multi-Image Uploader */}
                  <div className="mt-6">
                    <label htmlFor="quote-images-input" className={labelBaseClass}>
                      <span>
                        {t.quote.fields.images} <span className="text-[#9C815D]">*</span>
                      </span>
                      {selectedImages.length > 0 && (
                        <span className="tabular-nums text-[12px] font-normal text-[#C8C3B9]">
                          {selectedImages.length} / {QUOTE_LIMITS.maxImages}{' '}
                          {t.quote.fields.imagesCountLabel}
                        </span>
                      )}
                    </label>
                    <p className="mt-1.5 text-[12px] text-[#9E9990]">{t.quote.fields.imagesHint}</p>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (!isBusy) setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`mt-3 border border-dashed px-6 py-8 text-center transition-colors duration-200 ${
                        isDragging
                          ? 'border-[#9C815D] bg-[#191714]'
                          : 'border-[#38383C] bg-[#121214] hover:border-[#6A5A43]'
                      }`}
                    >
                      <ImagePlus
                        className="mx-auto h-6 w-6 text-[#9C815D]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <p className="mt-3 text-[13px] text-[#C8C3B9]">
                        {t.quote.fields.imagesDropLabel}
                      </p>
                      <input
                        ref={fileInputRef}
                        id="quote-images-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                        multiple
                        disabled={isBusy || selectedImages.length >= QUOTE_LIMITS.maxImages}
                        onChange={handleFileInputChange}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={isBusy || selectedImages.length >= QUOTE_LIMITS.maxImages}
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-4 inline-flex min-h-[40px] cursor-pointer items-center justify-center border border-[#45433E] bg-[#1A1A1D] px-5 text-[13px] font-medium text-[#F5F3EE] transition-colors hover:border-[#9C815D] hover:text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {t.quote.fields.imagesBrowseLabel}
                      </button>
                    </div>

                    {imageError && (
                      <p
                        role="alert"
                        className="mt-2.5 flex items-center gap-2 text-[12px] text-[#E6A29B]"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        <span>{imageError}</span>
                      </p>
                    )}

                    {selectedImages.length > 0 && (
                      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {selectedImages.map((item) => (
                          <li
                            key={item.localId}
                            className="group relative overflow-hidden border border-[#2C2C30] bg-[#141416]"
                          >
                            <div className="aspect-[4/3] w-full overflow-hidden bg-[#1D1D20]">
                              <img
                                src={item.previewUrl}
                                alt={item.file.name}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2 px-3 py-2">
                              <div className="min-w-0">
                                <p className="truncate text-[12px] text-[#E5E0D7]">
                                  {item.file.name}
                                </p>
                                <p className="tabular-nums text-[11px] text-[#9E9990]">
                                  {formatFileSize(item.file.size)}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRemoveImage(item.localId)}
                                aria-label={`${t.quote.fields.removeImageLabel}: ${item.file.name}`}
                                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-transparent text-[#B6B1A8] transition-colors hover:border-[#6A3834] hover:text-[#F0AEA7] disabled:opacity-40"
                              >
                                <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Optional Carpet Specs */}
                  <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label htmlFor="quote-carpet-name" className={labelBaseClass}>
                        <span>{t.quote.fields.carpetNameOrDesign}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <input
                        id="quote-carpet-name"
                        type="text"
                        maxLength={QUOTE_LIMITS.carpetNameMax}
                        disabled={isBusy}
                        value={values.carpetNameOrDesign}
                        onChange={(e) => updateField('carpetNameOrDesign', e.target.value)}
                        placeholder={t.quote.fields.carpetNameOrDesignPlaceholder}
                        className={inputBaseClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="quote-carpet-type" className={labelBaseClass}>
                        <span>{t.quote.fields.carpetType}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <input
                        id="quote-carpet-type"
                        type="text"
                        maxLength={QUOTE_LIMITS.carpetTypeMax}
                        disabled={isBusy}
                        value={values.carpetType}
                        onChange={(e) => updateField('carpetType', e.target.value)}
                        placeholder={t.quote.fields.carpetTypePlaceholder}
                        className={inputBaseClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="quote-dimensions" className={labelBaseClass}>
                        <span>{t.quote.fields.dimensions}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <input
                        id="quote-dimensions"
                        type="text"
                        maxLength={QUOTE_LIMITS.dimensionsMax}
                        disabled={isBusy}
                        value={values.dimensions}
                        onChange={(e) => updateField('dimensions', e.target.value)}
                        placeholder={t.quote.fields.dimensionsPlaceholder}
                        className={inputBaseClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="quote-material" className={labelBaseClass}>
                        <span>{t.quote.fields.material}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <input
                        id="quote-material"
                        type="text"
                        maxLength={QUOTE_LIMITS.materialMax}
                        disabled={isBusy}
                        value={values.material}
                        onChange={(e) => updateField('material', e.target.value)}
                        placeholder={t.quote.fields.materialPlaceholder}
                        className={inputBaseClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="quote-quantity" className={labelBaseClass}>
                        <span>{t.quote.fields.preferredQuantity}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <input
                        id="quote-quantity"
                        type="text"
                        maxLength={QUOTE_LIMITS.quantityMax}
                        disabled={isBusy}
                        value={values.preferredQuantity}
                        onChange={(e) => updateField('preferredQuantity', e.target.value)}
                        placeholder={t.quote.fields.preferredQuantityPlaceholder}
                        className={inputBaseClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="quote-details" className={labelBaseClass}>
                        <span>{t.quote.fields.additionalDetails}</span>
                        <span className="text-[11px] font-normal text-[#8F8A80]">
                          {t.quote.optionalLabel}
                        </span>
                      </label>
                      <textarea
                        id="quote-details"
                        rows={4}
                        maxLength={QUOTE_LIMITS.additionalDetailsMax}
                        disabled={isBusy}
                        value={values.additionalDetails}
                        onChange={(e) => updateField('additionalDetails', e.target.value)}
                        placeholder={t.quote.fields.additionalDetailsPlaceholder}
                        className={`${inputBaseClass} resize-y`}
                      />
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="mt-6 flex items-start gap-2.5 border border-[#5B322E] bg-[#1E1413] px-4 py-3 text-[13px] text-[#F0AEA7]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 border border-[#F5F3EE] bg-[#F5F3EE] px-8 text-[14px] font-medium text-[#080808] transition-colors duration-200 hover:border-[#9C815D] hover:bg-[#9C815D] hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
                  >
                    {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>
                      {submitPhase === 'uploading'
                        ? t.quote.uploadingLabel
                        : submitPhase === 'submitting'
                          ? t.quote.submittingLabel
                          : t.quote.submitLabel}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
