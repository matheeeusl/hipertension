import { CartesianGrid, Customized, Line, LineChart, XAxis, YAxis } from "recharts";
import type { Reading } from "@/interfaces/Reading";
import { translations, type Locale } from "@/locales";
import type { Translations } from "@/locales/en";
import { formatChartDate } from "@/utils/formatDate";
import {
  toFieldText,
  unitLabel,
  type MeasurementType,
  type TemperatureUnit,
  type ValueField,
} from "@/utils/measurementTypes";

interface Series {
  field: ValueField;
  name: (t: Translations) => string;
  color: string;
}

/** `margin` is the space above and below the values, in the unit shown. */
const charts: Record<MeasurementType, { series: Series[]; margin: number }> = {
  bloodPressure: {
    series: [
      {
        field: "systolic_pressure",
        name: (t) => t.history.columns.systolic,
        color: "rgb(54, 162, 235)",
      },
      {
        field: "diastolic_pressure",
        name: (t) => t.history.columns.diastolic,
        color: "rgb(255, 99, 132)",
      },
    ],
    margin: 10,
  },
  weight: {
    series: [{ field: "weight", name: (t) => t.weight.columns.weight, color: "rgb(34, 197, 94)" }],
    margin: 2,
  },
  temperature: {
    series: [
      {
        field: "temperature",
        name: (t) => t.temperature.columns.temperature,
        color: "rgb(249, 115, 22)",
      },
    ],
    margin: 1,
  },
};

const WIDTH = 800;
const HEIGHT = 320;
const FONT = "Helvetica, Arial, sans-serif";
const LEGEND_ITEM_WIDTH = 110;

interface Props<T extends MeasurementType> {
  type: T;
  readings: Reading<T>[];
  unit?: TemperatureUnit;
  locale: Locale;
}

/** The chart in an exported PDF. It is one SVG at a fixed size: see `captureChart`. */
export const ExportChart = <T extends MeasurementType>({ type, readings, unit, locale }: Props<T>) => {
  const t = translations[locale];
  const { series, margin } = charts[type];

  const points = readings
    .toSorted((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
    .map((reading) => ({
      date: formatChartDate(reading.recorded_at, locale),
      ...Object.fromEntries(
        series.map(({ field }) => {
          const stored = (reading as unknown as Record<ValueField, number>)[field];
          return [field, Number(toFieldText(field, stored, unit))];
        }),
      ),
    }));

  const legend = (
    <g>
      {series.map(({ field, name, color }, i) => (
        <g key={field} transform={`translate(${80 + i * LEGEND_ITEM_WIDTH}, 16)`}>
          <line x2={18} stroke={color} strokeWidth={2} />
          <circle cx={9} r={3} fill="#fff" stroke={color} strokeWidth={2} />
          <text x={24} dy="0.35em" fontSize={12} fontFamily={FONT} fill="#444">
            {name(t)}
          </text>
        </g>
      ))}
    </g>
  );

  return (
    <LineChart
      width={WIDTH}
      height={HEIGHT}
      data={points}
      margin={{ top: 36, right: 30, left: 20, bottom: 30 }}
    >
      <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
      <XAxis
        dataKey="date"
        angle={-45}
        textAnchor="end"
        height={60}
        tick={{ fontSize: 11, fontFamily: FONT }}
      />
      <YAxis
        domain={[
          (min: number) => Math.floor(min - margin),
          (max: number) => Math.ceil(max + margin),
        ]}
        allowDecimals={type !== "bloodPressure"}
        tick={{ fontSize: 12, fontFamily: FONT }}
        label={{
          value: unitLabel(series[0].field, unit),
          angle: -90,
          position: "insideLeft",
          fontFamily: FONT,
        }}
      />
      {series.map(({ field, color }) => (
        <Line
          key={field}
          dataKey={field}
          type="monotone"
          stroke={color}
          strokeWidth={2}
          dot={{ r: 3 }}
          isAnimationActive={false}
        />
      ))}
      <Customized component={legend} />
    </LineChart>
  );
};
