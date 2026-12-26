import {
  BloodPressure,
  BloodPressureChartData,
} from "@/interfaces/BloodPressure";
import { formatChartDate } from "./formatDate";

export const transformBloodPressureData = (
  readings: BloodPressure[],
  locale?: string
): BloodPressureChartData[] => {
  if (!readings || readings.length === 0) return [];

  return readings
    .toSorted(
      (a, b) =>
        new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
    )
    .map((reading) => ({
      date: formatChartDate(reading.recorded_at, locale),
      datetime: reading.recorded_at,
      systolic: reading.systolic_pressure,
      diastolic: reading.diastolic_pressure,
    }));
};
