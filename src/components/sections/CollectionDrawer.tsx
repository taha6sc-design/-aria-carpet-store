import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import type { HomepageBranchItem } from '../../types/commerce';
import { resolveCmsText } from '../../utils/homepageVisibility';
import { EditorialImageFrame } from '../ui/EditorialImageFrame';

interface CollectionDrawerProps {
  item: HomepageBranchItem | null;
  statusLabel: string;
  specsHeading: string;
  note: string;
  onClose: () => void;
}

const EXIT_TRANSITION_MS = 220;

export function CollectionDrawer({
  item,
  statusLabel,
  specsHeading,
  note,
  onClose,
}: CollectionDrawerProps) {
  const { locale, formatNumber } = useLocale();
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const [renderedItem, setRenderedItem] = useState<HomepageBranchItem | null>(item);

  useEffect(() => {
    if (item) {
      setRenderedItem(item);
      return;
    }
    const timer = window.setTimeout(() => {
      setRenderedItem(null);
    }, EXIT_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [item]);

  const isOpen = item !== null;

  useDrawerA11y({
    isOpen,
    onClose,
    containerRef: drawerRef,
    initialFocusRef: closeButtonRef,
  });

  const title = renderedItem ? resolveCmsText(renderedItem.title, locale) : '';
  const tag = renderedItem ? resolveCmsText(renderedItem.tag, locale) : '';
  const description = renderedItem ? resolveCmsText(renderedItem.description, locale) : '';
  const imageAlt = renderedItem ? resolveCmsText(renderedItem.imageAlt, locale) : '';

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
        aria-label={title || statusLabel}
        className={`absolute inset-y-0 end-0 flex w-full max-w-[480px] flex-col overflow-y-auto border-s border-[#D9D5CC] bg-[#FAF9F6] text-[#141413] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? 'translate-x-0'
            : 'ltr:translate-x-full rtl:-translate-x-full'
        }`}
      >
        {renderedItem && (
          <>
            <div className="flex items-center justify-between border-b border-[#E3DFD7] px-6 py-4 sm:py-5">
              <span className="text-[13px] font-medium text-[#6B655B]">{statusLabel}</span>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#D9D5CC] text-[#141413] transition-colors hover:border-[#141413]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="flex-1 p-6 sm:p-8">
              <EditorialImageFrame
                tone={renderedItem.tone}
                imageSrc={renderedItem.imageUrl || undefined}
                imageAlt={imageAlt}
                aspectClassName="aspect-[4/3]"
                className="w-full"
              />

              <div className="mt-6">
                {tag && <p className="text-[12px] text-[#6B655B]">{tag}</p>}
                <h3 className="font-display mt-2 text-[28px] leading-[1.25] text-[#141413]">
                  {title}
                </h3>
                {description && (
                  <p className="mt-4 text-[15px] leading-[1.85] text-[#524E47]">{description}</p>
                )}
              </div>

              {(renderedItem.plannedFields.length > 0 || note) && (
                <div className="mt-8 border-t border-[#E3DFD7] pt-6">
                  {specsHeading && (
                    <h4 className="text-[14px] font-semibold text-[#141413]">{specsHeading}</h4>
                  )}
                  {renderedItem.plannedFields.length > 0 && (
                    <ul className="mt-4 divide-y divide-[#EAE6DE]">
                      {renderedItem.plannedFields.map((field, index) => (
                        <li
                          key={index}
                          className="flex items-baseline gap-4 py-3 text-[14px] text-[#3F3C36]"
                        >
                          <span className="tabular-nums text-[12px] text-[#9C815D]">
                            {index + 1 < 10 ? formatNumber(0) : ''}
                            {formatNumber(index + 1)}
                          </span>
                          <span>{resolveCmsText(field, locale)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {note && (
                    <p className="mt-6 border-t border-[#E3DFD7] pt-4 text-[13px] leading-[1.75] text-[#6B655B]">
                      {note}
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
