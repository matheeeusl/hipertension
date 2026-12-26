import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Locale } from "@/locales";
import type { ChartDates, ChartSeries } from "./chartSeries";
import { unitLabel, type MeasurementType, type TemperatureUnit } from "./measurementTypes";
import { daysBetween } from "./readingHistory";

/** Where everything in a chart goes, in pixels. Used to draw it and to find what is pointed at. */
export interface ChartLayout {
  width: number;
  height: number;
  plot: { left: number; right: number; top: number; bottom: number };
  series: ChartSeries[];
  x: (time: number) => number;
  /** Each series has its own scale, shared by its lines. */
  y: (series: ChartSeries, value: number) => number;
  dates: { x: number; label: string }[];
  /** Empty with more than one series, because no number would be true for all of them. */
  values: { y: number; label: string }[];
  unit?: string;
}

/** The same for every type, so that charts above each other line up. */
const MARGIN = { left: 38, right: 12, top: 22, bottom: 30 };
/** Below the plot of a chart without dates: room for half a dot. */
const UNDATED_BOTTOM = 8;
/** What the dates take of a chart's height. */
export const DATES_HEIGHT = MARGIN.bottom - UNDATED_BOTTOM;
/** Without axes: room for half a dot. */
const BARE_MARGIN = { left: 6, right: 6, top: 6, bottom: 6 };

/** The smallest range of values shown, so that small everyday changes don't look dramatic. */
const smallestRange: Record<MeasurementType, number> = {
  bloodPressure: 20,
  weight: 2,
  temperature: 1,
};

interface Options extends ChartDates {
  width: number;
  height: number;
  locale: Locale;
  unit?: TemperatureUnit;
  /** Dates and values along the edges. Without them it is a small trend. */
  axes?: boolean;
  /** Without dates below, for charts above another one that has them. Ignored without axes. */
  dateLabels?: boolean;
}

export const chartLayout = (
  series: ChartSeries[],
  { from, to, width, height, locale, unit, axes = true, dateLabels = true }: Options,
): ChartLayout => {
  const margin = !axes ? BARE_MARGIN : dateLabels ? MARGIN : { ...MARGIN, bottom: UNDATED_BOTTOM };
  const plot = {
    left: margin.left,
    right: Math.max(margin.left + 1, width - margin.right),
    top: margin.top,
    bottom: height - margin.bottom,
  };
  const x = (time: number) => plot.left + ((time - from) / (to - from)) * (plot.right - plot.left);

  const scales = new Map(
    series.map(({ type, points }) => [type, valueScale(points.flatMap((p) => p.values), smallestRange[type])]),
  );
  const place = ({ min, max }: Scale, value: number) =>
    plot.bottom - ((value - min) / (max - min)) * (plot.bottom - plot.top);

  const own = axes && series.length === 1 ? scales.get(series[0].type) : undefined;
  return {
    width,
    height,
    plot,
    series,
    x,
    y: ({ type }, value) => place(scales.get(type)!, value),
    dates: axes && dateLabels
      ? dateTicks(from, to, plot.right - plot.left, locale).map(({ time, label }) => ({
          // About half the label's width, to keep the last one inside.
          x: Math.min(x(time), width - label.length * 3.6),
          label,
        }))
      : [],
    values: own ? own.ticks.map((value) => ({ y: place(own, value), label: own.label(value) })) : [],
    unit: own && unitLabel(series[0].lines[0].field, unit),
  };
};

interface Scale {
  min: number;
  max: number;
  ticks: number[];
  label: (value: number) => string;
}

/** A scale with a little space around the values, and round numbers to read it by. */
const valueScale = (values: number[], smallest: number): Scale => {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  if (values.length === 0) low = high = 0;
  const missing = Math.max(0, smallest - (high - low)) / 2;
  const space = Math.max(high - low, smallest) * 0.08;
  low -= missing + space;
  high += missing + space;

  const rough = (high - low) / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((size) => size * power >= rough)! * power;
  const first = Math.ceil(low / step);
  const last = Math.floor(high / step);
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  return {
    min: low,
    max: high,
    ticks: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step),
    label: (value) => value.toFixed(decimals),
  };
};

/** Room for the longest label, "28 mar", "Mar 2026" or "2026", and space beside it. */
const DAY_LABEL_WIDTH = 60;
const MONTH_LABEL_WIDTH = 80;
const YEAR_LABEL_WIDTH = 45;
const DAY_STEPS = [1, 2, 3, 4, 5, 7, 10, 14, 21, 28];
const MONTH_STEPS = [1, 2, 3, 6, 12, 24, 60, 120];

/** Starts of days counted back from the last one, or of months when days would be too many. */
const dateTicks = (from: number, to: number, width: number, locale: Locale) => {
  const label = (date: Date, pattern: string) =>
    format(date, pattern, locale === "pt-BR" ? { locale: ptBR } : undefined).replace(".", "");
  const last = new Date(to - 1);
  const days = daysBetween(from, last) + 1;
  const ticks: { time: number; label: string }[] = [];

  const dayStep = DAY_STEPS.find((step) => (step / days) * width >= DAY_LABEL_WIDTH);
  if (dayStep) {
    for (let back = 0; back < days; back += dayStep) {
      const date = new Date(last.getFullYear(), last.getMonth(), last.getDate() - back);
      ticks.unshift({ time: date.getTime(), label: label(date, "d MMM") });
    }
    return ticks;
  }

  const months = days / 30.4;
  const monthStep =
    MONTH_STEPS.find(
      (step) => (step / months) * width >= (step < 12 ? MONTH_LABEL_WIDTH : YEAR_LABEL_WIDTH),
    ) ?? MONTH_STEPS.at(-1)!;
  // Counted from year 0, so that steps of 3, 6 or 12 months start in January.
  const lastMonth = last.getFullYear() * 12 + last.getMonth();
  for (let month = lastMonth - (lastMonth % monthStep); ; month -= monthStep) {
    const date = new Date(Math.floor(month / 12), month % 12, 1);
    if (date.getTime() < from) return ticks;
    ticks.unshift({ time: date.getTime(), label: label(date, monthStep >= 12 ? "yyyy" : "MMM yyyy") });
  }
};

/**
 * The time of the reading pointed at. The closest one sideways counts, so there
 * is no need to aim. Among readings too close together to tell apart sideways,
 * it is the one whose dot is closest.
 */
export const timeAt = (layout: ChartLayout, pointer: { x: number; y: number }): number | undefined => {
  const TOGETHER = 2;
  const all = layout.series.flatMap((series) =>
    series.points.map((point) => ({
      time: point.time,
      across: Math.abs(layout.x(point.time) - pointer.x),
      up: Math.min(...point.values.map((value) => Math.abs(layout.y(series, value) - pointer.y))),
    })),
  );
  const closest = all.reduce((least, { across }) => Math.min(least, across), Infinity);
  let found: (typeof all)[number] | undefined;
  for (const point of all) {
    if (point.across <= closest + TOGETHER && (!found || point.up < found.up)) found = point;
  }
  return found?.time;
};
