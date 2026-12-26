import { useLayoutEffect, type RefObject } from "react";

/**
 * After a dialog closes, puts the keyboard back where it was when it opened.
 * Radix does this only for dialogs with their own trigger. `fallback` is for when
 * that place is gone, because the dialog was used to delete it.
 */
export const useFocusReturn = (open: boolean, fallback?: RefObject<HTMLElement | null>) => {
  // A layout effect, to look before the dialog moves the focus into itself.
  useLayoutEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    return () => {
      // Afterwards, because the dialog holds on to the focus until it has closed.
      setTimeout(() => {
        // The fallback as it is by then: what the dialog deleted may have taken others with it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        const target = opener?.isConnected ? opener : fallback?.current;
        if (target instanceof HTMLElement) target.focus();
      });
    };
  }, [open, fallback]);
};
