import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface UseDrawerA11yOptions {
  isOpen: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Provides Escape-key dismissal, Tab focus trapping, body scroll locking,
 * and focus restoration for slide-over dialogs and navigation drawers.
 */
export function useDrawerA11y({
  isOpen,
  onClose,
  containerRef,
  initialFocusRef,
}: UseDrawerA11yOptions) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const containerRefRef = useRef(containerRef);
  const initialFocusRefRef = useRef(initialFocusRef);

  useEffect(() => {
    onCloseRef.current = onClose;
    containerRefRef.current = containerRef;
    initialFocusRefRef.current = initialFocusRef;
  }, [onClose, containerRef, initialFocusRef]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    triggerRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus close control (or first focusable element) after opening frame,
    // unless the user has already focused a control inside the drawer.
    const focusTimer = window.setTimeout(() => {
      const container = containerRefRef.current.current;
      const active = document.activeElement;
      if (container && active instanceof HTMLElement && container.contains(active)) {
        return;
      }

      const initialTarget = initialFocusRefRef.current?.current;
      if (initialTarget && initialTarget.isConnected) {
        initialTarget.focus({ preventScroll: true });
        return;
      }
      if (!container || !container.isConnected) {
        return;
      }
      const firstFocusable = container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable && firstFocusable.isConnected) {
        firstFocusable.focus({ preventScroll: true });
      }
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const container = containerRefRef.current.current;
      if (!container) {
        return;
      }

      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || active === container || !container.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !container.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;

      // Restore focus back to the element that opened the drawer.
      const trigger = triggerRef.current;
      if (trigger && trigger.isConnected) {
        trigger.focus();
      }
    };
  }, [isOpen]);
}
