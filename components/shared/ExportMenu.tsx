"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import type { MeasurementType } from "@/utils/measurementTypes";
import {
  exportReadings,
  prepareExport,
  type ExportFormat,
  type ReadingExport,
} from "@/utils/readingExport";

type ExportMenuProps<T extends MeasurementType> = Omit<ReadingExport<T>, "locale" | "unit">;

const formats: readonly ExportFormat[] = ["csv", "pdf"];

/**
 * Exports the given readings in the app's language and temperature unit. A
 * button that shows two more: Tab goes through them and Escape closes them.
 */
export const ExportMenu = <T extends MeasurementType>(props: ExportMenuProps<T>) => {
  const { t, locale } = useLocale();
  const { unit } = useTemperatureUnit();
  const [isExporting, setIsExporting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const choices = useId();

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: Event) => {
      if (!container.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const toggle = () => {
    if (isExporting) return;
    if (!isOpen) prepareExport();
    setIsOpen(!isOpen);
  };

  const handleExport = async (as: ExportFormat) => {
    // The choice that has the focus is about to go.
    button.current?.focus();
    setIsOpen(false);
    setIsExporting(true);
    try {
      await exportReadings(as, { ...props, locale, unit });
    } catch (error) {
      console.error("Export failed:", error);
      toast.error(as === "csv" ? t.export.csvError : t.export.pdfError);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="relative ml-auto" ref={container}>
      <Button
        ref={button}
        variant="outline"
        onClick={toggle}
        disabled={props.readings.length === 0}
        // Not disabled while exporting, which would lose the keyboard's place.
        aria-disabled={isExporting}
        aria-expanded={isOpen}
        aria-controls={isOpen ? choices : undefined}
        className="min-h-11 aria-disabled:opacity-80"
      >
        {isExporting ? (
          <Loader2 aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <Download aria-hidden />
        )}
        {isExporting ? t.export.exporting : t.export.button}
      </Button>
      <span role="status" className="sr-only">
        {isExporting && t.export.exporting}
      </span>

      {isOpen && (
        <div
          id={choices}
          className="absolute right-0 z-20 mt-1 flex w-max min-w-full flex-col rounded-md border border-input bg-popover p-1 text-popover-foreground shadow-md"
        >
          {formats.map((as) => (
            <button
              key={as}
              type="button"
              onClick={() => handleExport(as)}
              className="min-h-11 rounded px-3 text-left text-sm hover:bg-accent hover:text-accent-foreground"
            >
              {t.export[as]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
