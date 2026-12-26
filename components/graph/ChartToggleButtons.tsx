"use client";

import { useLocale } from "@/contexts/LocaleContext";

interface Props {
  hasBpData: boolean;
  hasWeight: boolean;
  hasTemperature: boolean;
  showBp: boolean;
  showWeight: boolean;
  showTemperature: boolean;
  onToggleBp: () => void;
  onToggleWeight: () => void;
  onToggleTemperature: () => void;
}

export const ChartToggleButtons = ({
  hasBpData,
  hasWeight,
  hasTemperature,
  showBp,
  showWeight,
  showTemperature,
  onToggleBp,
  onToggleWeight,
  onToggleTemperature,
}: Props) => {
  const { t } = useLocale();

  return (
    <div className="flex flex-wrap justify-end gap-2 mt-2">
      {hasBpData && (
        <button
          onClick={onToggleBp}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            showBp
              ? "bg-secondary border-input text-secondary-foreground"
              : "bg-muted border-border text-muted-foreground"
          }`}
        >
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ backgroundColor: showBp ? "hsl(var(--chart-1))" : "currentColor" }}
          />
          {showBp ? t.graph.hideBp : t.graph.showBp}
        </button>
      )}
      {hasWeight && (
        <button
          onClick={onToggleWeight}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            showWeight
              ? "bg-secondary border-input text-secondary-foreground"
              : "bg-muted border-border text-muted-foreground"
          }`}
        >
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ backgroundColor: showWeight ? "hsl(var(--chart-3))" : "currentColor" }}
          />
          {showWeight ? t.graph.hideWeight : t.graph.showWeight}
        </button>
      )}
      {hasTemperature && (
        <button
          onClick={onToggleTemperature}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            showTemperature
              ? "bg-secondary border-input text-secondary-foreground"
              : "bg-muted border-border text-muted-foreground"
          }`}
        >
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ backgroundColor: showTemperature ? "hsl(var(--chart-4))" : "currentColor" }}
          />
          {showTemperature ? t.graph.hideTemperature : t.graph.showTemperature}
        </button>
      )}
    </div>
  );
};
