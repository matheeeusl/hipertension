import type { Reading } from "@/interfaces/Reading";
import { gapLength, valueFields, valueOf, type MeasurementType } from "./measurementTypes";

/**
 * Reading history: which readings belong to a period, the days they fall on, the
 * gaps between them and the average they are compared with. The same for every
 * measurement type and for any list of readings, newest first.
 *
 * A day is a calendar day where the person is, not 24 hours, so nothing here
 * depends on the time of day or on clock changes.
 */

/** Named after what is shown, today included. */
export type Period = "7days" | "30days" | "90days" | "all";

/** Shortest first, as offered. */
export const PERIODS: readonly Period[] = ["7days", "30days", "90days", "all"];

export const DEFAULT_PERIOD: Period = "30days";

const periodDays: Record<Exclude<Period, "all">, number> = { "7days": 7, "30days": 30, "90days": 90 };

type Time = Date | string | number;

/** Counts calendar days, so that subtracting two gives the days between them. */
const dayNumber = (time: Time): number => {
  const date = new Date(time);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
};

/** How many calendar days later `newer` is: 0 on the same day, 1 on the next. */
export const daysBetween = (older: Time, newer: Time): number => dayNumber(newer) - dayNumber(older);

/** The first moment of a period, or undefined for all readings. */
export const periodStart = (period: Period, today: Time): Date | undefined => {
  if (period === "all") return undefined;
  const date = new Date(today);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - periodDays[period] + 1);
};

/** The readings from the start of the period on. */
export const inPeriod = <R extends { recorded_at: string }>(
  readings: R[],
  period: Period,
  today: Time,
): R[] => {
  const start = periodStart(period, today);
  return start ? readings.filter((reading) => new Date(reading.recorded_at) >= start) : readings;
};

/**
 * The whole days without a reading between two readings that follow each other,
 * if they are enough to point out. Otherwise 0.
 *
 * Only days between two readings are a gap. The days since the latest reading are
 * its age, and those between the start of a period and its first reading may not
 * have been free of readings at all: neither is a gap.
 */
export const gapBetween = (type: MeasurementType, older: Time, newer: Time): number => {
  const days = daysBetween(older, newer) - 1;
  return days >= gapLength[type] ? days : 0;
};

export interface HistoryDay<R> {
  /** Identifies the day, whichever readings it has. */
  day: number;
  /** The time of its latest reading. */
  at: string;
  readings: R[];
  /** Days without a reading between this day and the one listed above it, if it is a gap. */
  gapAfter: number;
}

/** Groups readings by day, in the order given. */
export const byDay = <R extends { recorded_at: string }>(
  type: MeasurementType,
  readings: R[],
): HistoryDay<R>[] => {
  const days: HistoryDay<R>[] = [];
  for (const reading of readings) {
    const at = reading.recorded_at;
    const above = days[days.length - 1];
    if (above && daysBetween(at, above.at) === 0) above.readings.push(reading);
    else {
      const gapAfter = above ? gapBetween(type, at, above.at) : 0;
      days.push({ day: dayNumber(at), at, readings: [reading], gapAfter });
    }
  }
  return days;
};

const AVERAGE_DAYS = 30;

/**
 * How much higher the latest reading is than the average of the others from the
 * 30 days before it, or undefined if there are none. Blood pressure uses systolic.
 */
export const differenceFromAverage = (
  type: MeasurementType,
  [latest, ...others]: Reading[],
): number | undefined => {
  const [field] = valueFields[type];
  const values = others
    .filter((reading) => daysBetween(reading.recorded_at, latest.recorded_at) <= AVERAGE_DAYS)
    .map((reading) => valueOf(reading, field));
  if (values.length === 0) return undefined;
  return valueOf(latest, field) - values.reduce((sum, value) => sum + value, 0) / values.length;
};
