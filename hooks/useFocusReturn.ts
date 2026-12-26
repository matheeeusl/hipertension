import { useLayoutEffect, useRef } from "react";

/** How long a list may take to settle after a dialog changed it, in milliseconds. */
const SETTLING = 2_000;

/** Whether nothing has the focus, as after what had it was removed or moved. */
const isLost = () => !document.activeElement || document.activeElement === document.body;

/**
 * After a dialog closes, puts the keyboard back where it was when it opened.
 * Radix does this only for dialogs with their own trigger. `find` is for when that
 * place is gone, because the dialog was used to delete or move what was there. The
 * place can also go a moment later, when the change reaches the list, so this
 * looks again until the person does something.
 */
export const useFocusReturn = (open: boolean, find?: () => HTMLElement | null | undefined) => {
  const latestFind = useRef(find);
  useLayoutEffect(() => {
    latestFind.current = find;
  });

  // A layout effect, to look before the dialog moves the focus into itself.
  useLayoutEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    const place = () =>
      opener instanceof HTMLElement && opener.isConnected && opener !== document.body
        ? opener
        : latestFind.current?.();

    return () => {
      // Afterwards, because the dialog holds on to the focus until it has closed.
      setTimeout(() => {
        place()?.focus();

        const observer = new MutationObserver(() => {
          if (isLost()) place()?.focus();
        });
        const stop = () => {
          observer.disconnect();
          clearTimeout(limit);
          window.removeEventListener("pointerdown", stop, true);
          window.removeEventListener("keydown", stop, true);
        };
        const limit = setTimeout(stop, SETTLING);
        observer.observe(document.body, { childList: true, subtree: true });
        window.addEventListener("pointerdown", stop, true);
        window.addEventListener("keydown", stop, true);
      });
    };
  }, [open]);
};
