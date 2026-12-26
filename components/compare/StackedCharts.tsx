"use client";

import { useRef, useState } from "react";
import { ChartLegend, GapNote, ReadingChart } from "@/components/chart/ReadingChart";
import { useLocale } from "@/contexts/LocaleContext";
import { useToday } from "@/hooks/useToday";
import { DATES_HEIGHT } from "@/utils/chartLayout";
import { pointsNear, type ChartSeries } from "@/utils/chartSeries";
import { formatMoment } from "@/utils/formatDate";
import type { ViewProps } from "./comparedType";
import { TypeSection } from "./TypeSection";

const PLOT_HEIGHT = 118;

/** A chart for each type, on the same dates. Pointing at one shows the nearest reading in all of them. */
export const StackedCharts = ({ types, period, dates }: ViewProps) => {
  const { t } = useLocale();
  const area = useRef<HTMLDivElement>(null);
  const [pointedAt, onPoint] = useState<number>();
  const drawn = types.filter(({ hasPoints }) => hasPoints);
  // Under the last chart the dates serve them all, which keeps every value in sight on a phone.
  const last = drawn[drawn.length - 1];

  return (
    <div ref={area} className="rounded-lg bg-card p-4">
      <div className="divide-y">
        {types.map((type) => (
          <TypeSection
            key={type.type}
            type={type}
            period={period}
            aside={
              pointedAt !== undefined && <PointedValues series={type.series[0]} time={pointedAt} />
            }
          >
            <div className="mb-1">
              <ChartLegend series={type.series} />
            </div>
            <ReadingChart
              label={`${t.measurementTypes[type.type]}, ${t.graph.filters[period]}`}
              series={type.series}
              dates={dates}
              height={type === last ? PLOT_HEIGHT + DATES_HEIGHT : PLOT_HEIGHT}
              dateLabels={type === last}
              linked={{
                area,
                pointedAt,
                onPoint,
                others: drawn.filter((other) => other !== type).flatMap(({ series }) => series),
              }}
            />
          </TypeSection>
        ))}
      </div>
      <div className="mt-2">
        <GapNote series={drawn.flatMap(({ series }) => series)} />
      </div>
    </div>
  );
};

/** The reading nearest to a time and when it really was. Screen readers get it from the chart. */
const PointedValues = ({ series, time }: { series: ChartSeries; time: number }) => {
  const { locale } = useLocale();
  const today = useToday();
  const near = pointsNear(series, time);
  if (near.length === 0) return null;
  return (
    // TypeSection keeps room for both lines, so that nothing moves when they appear.
    <div aria-hidden className="text-right text-sm leading-[1.375rem]">
      <p className="font-semibold tabular-nums">{near.map(({ text }) => text).join(", ")}</p>
      <p className="whitespace-nowrap text-muted-foreground">{formatMoment(near[0].time, today, locale)}</p>
    </div>
  );
};
