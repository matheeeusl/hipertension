"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import { useWidth } from "@/hooks/useWidth";
import { chartLayout, timeAt } from "@/utils/chartLayout";
import {
  chartTimes,
  hasGap,
  pointsNear,
  type ChartDates,
  type ChartPoint,
  type ChartSeries,
} from "@/utils/chartSeries";
import { formatMoment } from "@/utils/formatDate";
import { ChartDrawing, Mark, screenColors } from "./ChartDrawing";

/** Charts that are pointed at together, each at its reading nearest to the same time. */
interface LinkedCharts {
  /** What is around all of them. The values stay while a touch or the keyboard moves inside it. */
  area: RefObject<HTMLElement | null>;
  pointedAt: number | undefined;
  onPoint: (time: number | undefined) => void;
  /** What the other charts show, to say it to screen readers too. */
  others: ChartSeries[];
}

interface Props {
  /** What the chart shows, for screen readers. */
  label: string;
  series: ChartSeries[];
  dates: ChartDates;
  height?: number;
  /** False when a chart below has the same dates and shows them. */
  dateLabels?: boolean;
  /** The page then shows the values, where they don't cover the other charts. Must have its own state. */
  linked?: LinkedCharts;
}

/**
 * Lines over real time, with exact values by pointer, touch or keyboard. The
 * keyboard and screen readers use a slider over the times with a reading, which
 * says the date and values at each one.
 */
export const ReadingChart = ({ label, series, dates, height = 220, dateLabels = true, linked }: Props) => {
  const { locale } = useLocale();
  const { unit } = useTemperatureUnit();
  const today = useToday();
  const [box, width] = useWidth();
  /** Where a touch started, until it turns out to go sideways. */
  const touchStart = useRef<{ x: number; y: number }>(undefined);
  const [own, setOwn] = useState<number>();
  const point = linked?.onPoint ?? setOwn;
  const area = linked?.area ?? box;

  const times = useMemo(() => chartTimes(series), [series]);
  const asked = linked ? linked.pointedAt : own;
  // What was pointed at may be gone after a change of period.
  const time = asked === undefined || times.length === 0 ? undefined : nearest(times, asked);

  const { from, to } = dates;
  const layout = useMemo(
    () => chartLayout(series, { from, to, width, height, locale, unit, dateLabels }),
    [series, from, to, width, height, locale, unit, dateLabels],
  );
  // Thousands of readings are drawn once, not on every move of the pointer.
  const drawing = useMemo(() => <ChartDrawing layout={layout} />, [layout]);

  const readout = (all: ChartSeries[], at: number) => {
    const near = all.flatMap((one) => pointsNear(one, at).map((reading) => ({ series: one, reading })));
    return [...new Set(near.map(({ reading }) => reading.time))].map((moment) => ({
      moment,
      date: formatMoment(moment, today, locale),
      readings: near.filter(({ reading }) => reading.time === moment),
    }));
  };
  const everything = linked ? [...series, ...linked.others] : series;
  const nameOf = (one: ChartSeries) => (everything.length > 1 ? `${one.name} ` : "");
  const shown = time === undefined ? [] : readout(series, time);
  const spoken = readout(everything, time ?? times[times.length - 1])
    .map(({ date, readings }) => {
      const values = readings.map((r) => nameOf(r.series) + r.reading.text).join(", ");
      return `${date}: ${values}`;
    })
    .join("; ");

  const isPointed = time !== undefined;
  useEffect(() => {
    if (!isPointed) return;
    // A touch leaves the values on screen until the next one elsewhere.
    const clear = (event: Event) => {
      if (!area.current?.contains(event.target as Node)) point(undefined);
    };
    document.addEventListener("pointerdown", clear);
    return () => document.removeEventListener("pointerdown", clear);
  }, [isPointed, area, point]);

  const pointAt = (event: { clientX: number; clientY: number }) => {
    const { left, top } = box.current!.getBoundingClientRect();
    point(timeAt(layout, { x: event.clientX - left, y: event.clientY - top }));
  };
  const move = (event: PointerEvent) => {
    const start = touchStart.current;
    if (start) {
      const across = Math.abs(event.clientX - start.x);
      // Probably the start of scrolling the page.
      if (across <= Math.abs(event.clientY - start.y)) return;
      touchStart.current = undefined;
    }
    pointAt(event);
  };
  const leave = (event: PointerEvent) => {
    const isFocused = area.current?.querySelector("input[type=range]:focus");
    if (event.pointerType !== "touch" && !isFocused) point(undefined);
  };

  const x = time === undefined ? 0 : layout.x(time);
  return (
    <div
      ref={box}
      // Scrolling up and down and zooming still work on top of the chart.
      style={{ height, touchAction: "pan-y pinch-zoom" }}
      className="relative select-none rounded-md text-muted-foreground outline-2 outline-offset-4 outline-ring has-[:focus-visible]:outline"
      onPointerDown={({ pointerType, clientX, clientY }) => {
        touchStart.current = pointerType === "touch" ? { x: clientX, y: clientY } : undefined;
      }}
      onPointerMove={move}
      onClick={pointAt}
      onPointerLeave={leave}
      // The browser took the touch to scroll.
      onPointerCancel={() => point(undefined)}
    >
      {width > 0 && <div className="absolute inset-0">{drawing}</div>}
      {width > 0 && time !== undefined && (
        <svg width={width} height={height} aria-hidden className="absolute inset-0">
          <line x1={x} x2={x} y1={layout.plot.top} y2={layout.plot.bottom} stroke="currentColor" />
          {shown.flatMap(({ readings }) =>
            readings.flatMap(({ series: one, reading }) => (
              <PointedDots key={reading.id} layout={layout} series={one} reading={reading} />
            )),
          )}
        </svg>
      )}
      {time !== undefined && !linked && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 z-10 max-w-[70%] space-y-1 rounded-md border border-input bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
          style={x > width / 2 ? { right: width - x + 12 } : { left: x + 12 }}
        >
          {shown.map(({ moment, date, readings }) => (
            <div key={moment}>
              <p className="text-muted-foreground">{date}</p>
              {readings.map(({ series: one, reading }) => (
                <p key={reading.id} className="font-semibold">
                  {series.length > 1 && <span className="font-normal">{one.name} </span>}
                  <span className="whitespace-nowrap">{reading.text}</span>
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
      {times.length > 0 && (
        <input
          type="range"
          aria-label={label}
          aria-valuetext={spoken}
          min={0}
          max={times.length - 1}
          value={time === undefined ? times.length - 1 : times.indexOf(time)}
          onChange={(event) => point(times[Number(event.target.value)])}
          onFocus={() => time === undefined && point(times[times.length - 1])}
          onBlur={(event) => {
            if (!area.current?.contains(event.relatedTarget)) point(undefined);
          }}
          onKeyDown={(event) => event.key === "Escape" && point(undefined)}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      )}
    </div>
  );
};

const PointedDots = ({
  layout,
  series,
  reading,
}: {
  layout: ReturnType<typeof chartLayout>;
  series: ChartSeries;
  reading: ChartPoint;
}) =>
  series.lines.map(({ field }, line) => (
    <Mark
      key={field}
      x={layout.x(reading.time)}
      y={layout.y(series, reading.values[line])}
      field={field}
      colors={screenColors}
      size={5}
    />
  ));

/** Which line is which. Needed as soon as there is more than one. */
export const ChartLegend = ({ series }: { series: ChartSeries[] }) => {
  const lines = series.flatMap((one) => one.lines);
  if (lines.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {lines.map(({ field, name }) => (
        <li key={field} className="flex items-center gap-1.5">
          <svg width={22} height={12} aria-hidden>
            <line x1={1} x2={21} y1={6} y2={6} stroke={screenColors.lines[field]} strokeWidth={2} />
            <Mark x={11} y={6} field={field} colors={screenColors} />
          </svg>
          {name}
        </li>
      ))}
    </ul>
  );
};

/** Why some lines are dotted, if any are. */
export const GapNote = ({ series }: { series: ChartSeries[] }) => {
  const { t } = useLocale();
  return hasGap(series) ? <p className="text-sm text-muted-foreground">{t.chart.gapNote}</p> : null;
};

const nearest = (times: number[], time: number): number =>
  times.reduce((best, other) => (Math.abs(other - time) < Math.abs(best - time) ? other : best));
