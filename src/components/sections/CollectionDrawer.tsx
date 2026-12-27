import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { CollectionBlueprint } from '../../i18n/types';
import { useLocale } from '../../i18n/LocaleContext';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { EditorialImageFrame, type FrameTone } from '../ui/EditorialImageFrame';

interface CollectionDrawerProps {
  item: CollectionBlueprint | null;
  tone?: FrameTone;
  imageSrc?: string;
  imageAlt?: string;
  onClose: () => void;
}

const EXIT_TRANSITION_MS = 220;

export function CollectionDrawer({
  item,
  tone = 'travertine',
  imageSrc,
  imageAlt,
  onClose,
}: CollectionDrawerProps) {
  const { locale, t, formatNumber } = useLocale();
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Retain the last displayed item while sliding out so content never flashes blank.
  const [renderedItem, setRenderedItem] = useState<CollectionBlueprint | null>(item);
  const [renderedTone, setRenderedTone] = useState<FrameTone>(tone);
  const [renderedImage, setRenderedImage] = useState<{ src?: string; alt?: string }>({
    src: imageSrc,
    alt: imageAlt,
  });

  useEffect(() => {
    if (item) {
      setRenderedItem(item);
      setRenderedTone(tone);
      setRenderedImage({ src: imageSrc, alt: imageAlt });
      return;
    }

    const cleanupTimer = window.setTimeout(() => {
      setRenderedItem(null);
    }, EXIT_TRANSITION_MS);

    return () => window.clearTimeout(cleanupTimer);
  }, [item, tone, imageSrc, imageAlt]);

  // Keep outgoing item localized if the user happens to switch locale mid-transition.
  const displayItem = renderedItem
    ? t.collections.items.find((entry) => entry.id === renderedItem.id) ?? renderedItem
    : null;

  const isOpen = item !== null;

  useDrawerA11y({
    isOpen,
    onClose,
    containerRef: drawerRef,
    initialFocusRef: closeButtonRef,
  });

  const frameCaption =
    locale === 'fa'
      ? 'تصویر نمایشی موقت برای طراحی'
      : locale === 'ar'
        ? 'صورة مؤقتة لمرحلة التصميم'
        : 'Temporary visual preview for design stage';

  return (
    <div
      inert={!isOpen}
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 ${
        isOpen ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={displayItem?.title ?? t.collections.drawer.statusLabel}
        className={`absolute inset-y-0 end-0 flex w-full max-w-[480px] flex-col overflow-y-auto border-s border-[#D9D5CC] bg-[#FAF9F6] text-[#141413] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? 'translate-x-0'
            : 'ltr:translate-x-full rtl:-translate-x-full'
        }`}
      >
        {displayItem ? (
          <>
            <div className="flex items-center justify-between border-b border-[#E3DFD7] px-6 py-4 sm:py-5">
              <span className="text-[13px] font-medium text-[#6B655B]">
                {t.collections.drawer.statusLabel}
              </span>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label={t.collections.drawer.closeLabel}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#D9D5CC] text-[#141413] transition-colors hover:border-[#141413]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="flex-1 p-6 sm:p-8">
              <EditorialImageFrame
                tone={renderedTone}
                imageSrc={renderedImage.src}
                imageAlt={renderedImage.alt}
                label={frameCaption}
                aspectClassName="aspect-[4/3]"
                className="w-full"
              />

              <div className="mt-6">
                <p className="text-[12px] text-[#6B655B]">{displayItem.subtitle}</p>
                <h3 className="font-display mt-2 text-[28px] leading-[1.25] text-[#141413]">
                  {displayItem.title}
                </h3>
                <p className="mt-4 text-[15px] leading-[1.85] text-[#524E47]">
                  {displayItem.description}
                </p>
              </div>

              <div className="mt-8 border-t border-[#E3DFD7] pt-6">
                <h4 className="text-[14px] font-semibold text-[#141413]">
                  {t.collections.drawer.schemaHeading}
                </h4>
                <ul className="mt-4 divide-y divide-[#EAE6DE]">
                  {displayItem.plannedFields.map((field, index) => (
                    <li
                      key={field}
                      className="flex items-baseline gap-4 py-3 text-[14px] text-[#3F3C36]"
                    >
                      <span className="tabular-nums text-[12px] text-[#9C815D]">
                        {index + 1 < 10 ? formatNumber(0) : ''}
                        {formatNumber(index + 1)}
                      </span>
                      <span>{field}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 border-t border-[#E3DFD7] pt-4 text-[13px] leading-[1.75] text-[#6B655B]">
                  {t.collections.drawer.schemaNote}
                </p>
              </div>
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}
