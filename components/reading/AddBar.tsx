"use client";

import { Plus } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";
import { useReadingPanel } from "./ReadingPanelProvider";

/**
 * The way to add a reading, at the bottom of every screen. It is the last thing in
 * the page and sticks to the bottom, so it has its own room below the footer.
 */
export const AddBar = () => {
  const { t } = useLocale();
  const { add, addButton } = useReadingPanel();
  return (
    <div className="sticky bottom-0 z-20 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button
        ref={addButton}
        type="button"
        onClick={() => add?.()}
        disabled={!add}
        className="mx-auto flex min-h-14 w-full max-w-4xl items-center justify-center gap-2 rounded-xl border border-transparent bg-primary text-lg font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        <Plus aria-hidden />
        {t.panel.add}
      </button>
    </div>
  );
};
