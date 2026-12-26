"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import type { MeasurementType } from "@/utils/measurementTypes";
import { exportReadings, type ExportFormat, type ReadingExport } from "@/utils/readingExport";

type ExportMenuProps<T extends MeasurementType> = Omit<ReadingExport<T>, "locale" | "unit">;

/** Exports the given readings in the app's language and temperature unit. */
export const ExportMenu = <T extends MeasurementType>(props: ExportMenuProps<T>) => {
  const { t, locale } = useLocale();
  const { unit } = useTemperatureUnit();
  const [isExporting, setIsExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const handleExport = async (as: ExportFormat) => {
    setOpen(false);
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
    <div className="relative" ref={containerRef}>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        disabled={props.readings.length === 0 || isExporting}
        className="flex items-center gap-1.5"
      >
        {isExporting ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Download size={14} />
        )}
        {isExporting ? t.export.exporting : t.export.button}
      </Button>

      {open && (
        <div className="absolute right-0 z-20 mt-1 w-40 rounded-md border bg-background shadow-md">
          <button
            onClick={() => handleExport("csv")}
            className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors rounded-t-md"
          >
            {t.export.csv}
          </button>
          <button
            onClick={() => handleExport("pdf")}
            className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors rounded-b-md"
          >
            {t.export.pdf}
          </button>
        </div>
      )}
    </div>
  );
};
