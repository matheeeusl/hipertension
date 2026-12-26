"use client";

import { useMemo } from "react";
import { ChartLegend, GapNote, ReadingChart } from "@/components/chart/ReadingChart";
import { useLocale } from "@/contexts/LocaleContext";
import type { ViewProps } from "./comparedType";
import { TypeSection } from "./TypeSection";

/** Every type in one chart, each on its own scale. */
export const OverlaidChart = ({ types, period, dates }: ViewProps) => {
  const { t } = useLocale();
  const series = useMemo(
    () => types.filter(({ hasPoints }) => hasPoints).flatMap((type) => type.series),
    [types],
  );
  const missing = types.filter(({ hasPoints }) => !hasPoints);
  const names = series.map(({ name }) => name).join(", ");
  const hasPressure = series.some(({ type }) => type === "bloodPressure");

  return (
    <div className="space-y-3 rounded-lg bg-card p-4">
      {series.length > 0 && (
        <>
          <ChartLegend series={series} />
          <ReadingChart
            label={`${names}, ${t.graph.filters[period]}`}
            series={series}
            dates={dates}
            height={320}
          />
          {series.length > 1 && (
            <p className="text-sm text-muted-foreground">
              {t.compare.ownScales}
              {hasPressure && ` ${t.compare.sharedScale}`}
            </p>
          )}
          <GapNote series={series} />
        </>
      )}
      {missing.length > 0 && (
        <div className="divide-y">
          {missing.map((type) => (
            <TypeSection key={type.type} type={type} period={period} />
          ))}
        </div>
      )}
    </div>
  );
};
