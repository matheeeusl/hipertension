"use client";

import { useMemo } from "react";
import { ChartDrawing } from "@/components/chart/ChartDrawing";
import { useLocale } from "@/contexts/LocaleContext";
import { useWidth } from "@/hooks/useWidth";
import { chartLayout } from "@/utils/chartLayout";
import type { ChartDates, ChartSeries } from "@/utils/chartSeries";

interface Props {
  /** The readings of the last 30 days. */
  series: ChartSeries;
  /** The same for every trend on screen. */
  dates: ChartDates;
  /** For what describes the trend in words. */
  id: string;
}

const HEIGHT = 48;
/** Leaves a line for words above it. */
const SMALL_HEIGHT = 28;

/** A small chart without numbers, which screen readers get in words. Says so when there is little or nothing to draw. */
export const Trend = ({ series, dates, id }: Props) => {
  const { t, locale } = useLocale();
  const [box, width] = useWidth();
  const { from, to } = dates;
  const count = series.points.length;
  const height = count === 1 ? SMALL_HEIGHT : HEIGHT;
  // Its unit only matters for the numbers along the axes.
  const layout = useMemo(
    () => chartLayout([series], { from, to, width, height, locale, axes: false }),
    [series, from, to, width, height, locale],
  );

  return (
    <div ref={box} style={{ minHeight: HEIGHT }} className="[&>svg]:block">
      {count === 0 && (
        <p id={id} className="pt-3 text-sm text-muted-foreground">
          {t.period.none["30days"]}
        </p>
      )}
      {count === 1 && (
        <p id={id} className="text-sm leading-5 text-muted-foreground">
          {t.overview.oneReading}
        </p>
      )}
      {count > 1 && (
        <span id={id} className="sr-only">
          {t.overview.trend(count, series.points[0].text)}
        </span>
      )}
      {count > 0 && width > 0 && <ChartDrawing layout={layout} />}
    </div>
  );
};
