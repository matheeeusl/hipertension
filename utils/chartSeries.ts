import type { Reading } from "@/interfaces/Reading";
import type { Translations } from "@/locales/en";
import {
  toFieldText,
  typeUnit,
  valueFields,
  valueOf,
  valueText,
  type MeasurementType,
  type TemperatureUnit,
  type ValueField,
} from "./measurementTypes";
import { gapBetween, periodStart, type Period } from "./readingHistory";

/**
 * What a chart shows, for any measurement type and any place it is drawn. A
 * series is the readings of one type: one line for each value they have, on one
 * scale. Numbers and texts are in the unit the person chose.
 */
export interface ChartSeries {
  type: MeasurementType;
  /** The measurement type in the chosen language. */
  name: string;
  lines: { field: ValueField; name: string }[];
  /** Oldest first. Readings with the same time are separate points. */
  points: ChartPoint[];
}

export interface ChartPoint {
  id: string;
  time: number;
  /** One for each line. */
  values: number[];
  /** As shown to a person, such as "118/76 mmHg". */
  text: string;
  /** Whether there is a gap since the point before, by the same rule as the list of readings. */
  afterGap: boolean;
}

const lineName = (field: ValueField, t: Translations): string =>
  ({
    systolic_pressure: t.bloodPressure.columns.systolic,
    diastolic_pressure: t.bloodPressure.columns.diastolic,
    weight: t.measurementTypes.weight,
    temperature: t.measurementTypes.temperature,
  })[field];

/** Takes the readings to show, newest first. */
export const chartSeries = (
  type: MeasurementType,
  readings: Reading[],
  { t, unit = "C" }: { t: Translations; unit?: TemperatureUnit },
): ChartSeries => {
  const fields = valueFields[type];
  const points = readings
    .map((reading) => ({
      id: reading.id,
      time: new Date(reading.recorded_at).getTime(),
      values: fields.map((field) => Number(toFieldText(field, valueOf(reading, field), unit))),
      text: `${valueText(type, reading, unit)} ${typeUnit(type, unit)}`,
      afterGap: false,
    }))
    .reverse()
    .sort((a, b) => a.time - b.time);
  for (let i = 1; i < points.length; i++) {
    points[i].afterGap = gapBetween(type, points[i - 1].time, points[i].time) > 0;
  }
  return {
    type,
    name: t.measurementTypes[type],
    lines: fields.map((field) => ({ field, name: lineName(field, t) })),
    points,
  };
};

export const hasGap = (series: ChartSeries[]): boolean =>
  series.some(({ points }) => points.some((point) => point.afterGap));

export interface ChartDates {
  from: number;
  to: number;
}

/**
 * The dates of a chart: the whole period up to the end of today, so that days
 * without readings at either end show too. Charts that share dates share this.
 */
export const chartDates = (period: Period, series: ChartSeries[], today: number): ChartDates => {
  const ends = series.flatMap(({ points }) =>
    points.length > 0 ? [points[0].time, points[points.length - 1].time] : [],
  );
  const tomorrow = new Date(today);
  tomorrow.setHours(24, 0, 0, 0);
  const from = periodStart(period, today) ?? new Date(Math.min(today, ...ends)).setHours(0, 0, 0, 0);
  return { from: from.valueOf(), to: Math.max(tomorrow.getTime(), ...ends) };
};

/** Every time with a reading, oldest first and each once. */
export const chartTimes = (series: ChartSeries[]): number[] =>
  [...new Set(series.flatMap(({ points }) => points.map(({ time }) => time)))].sort((a, b) => a - b);

/** The readings of a series closest in time. More than one if they have the same time. */
export const pointsNear = ({ points }: ChartSeries, time: number): ChartPoint[] => {
  if (points.length === 0) return [];
  const nearest = points.reduce((best, point) =>
    Math.abs(point.time - time) < Math.abs(best.time - time) ? point : best,
  );
  return points.filter((point) => point.time === nearest.time);
};
