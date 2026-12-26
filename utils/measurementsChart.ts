import { Temperature, TemperatureChartData } from "@/interfaces/Temperature";
import { Weight, WeightChartData } from "@/interfaces/Weight";
import { formatChartDate } from "./formatDate";

const transformReadings = <T extends { recorded_at: string }, R>(
  data: T[],
  extract: (item: T) => R,
  locale?: string
): Array<{ date: string; datetime: string } & R> =>
  [...data]
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
    .map((r) => ({ date: formatChartDate(r.recorded_at, locale), datetime: r.recorded_at, ...extract(r) }));

export const transformTemperatureData = (data: Temperature[], locale?: string): TemperatureChartData[] =>
  transformReadings(data, (r) => ({ temperature: r.temperature }), locale);

export const transformWeightData = (data: Weight[], locale?: string): WeightChartData[] =>
  transformReadings(data, (r) => ({ weight: r.weight }), locale);
