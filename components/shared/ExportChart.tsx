import { ChartDrawing, LineSample, SAMPLE_WIDTH, type ChartColors } from "@/components/chart/ChartDrawing";
import type { Reading } from "@/interfaces/Reading";
import { translations, type Locale } from "@/locales";
import { chartLayout } from "@/utils/chartLayout";
import { chartDates, chartSeries, hasGap } from "@/utils/chartSeries";
import type { MeasurementType, TemperatureUnit } from "@/utils/measurementTypes";
import type { Period } from "@/utils/readingHistory";

/** The light theme's lines, on white. The same whatever the theme, and written out: page styles don't reach a picture. */
const paperColors: ChartColors = {
  lines: {
    systolic_pressure: "hsl(214, 72%, 43.1%)",
    diastolic_pressure: "hsl(17, 76%, 42.7%)",
    weight: "hsl(167, 100%, 24.5%)",
    temperature: "hsl(40, 100%, 28%)",
  },
  surface: "#fff",
  text: "#333",
  grid: "#ccc",
};

/** On an A4 page, one pixel here comes out as about one CSS pixel. */
const WIDTH = 680;
const CHART_HEIGHT = 280;
const LEGEND_HEIGHT = 28;
const NOTE_HEIGHT = 24;
const LEGEND_ITEM_WIDTH = 130;

interface Props<T extends MeasurementType> {
  type: T;
  readings: Reading<T>[];
  period: Period;
  unit?: TemperatureUnit;
  locale: Locale;
}

/** The type page's chart for an exported PDF. It is one SVG at a fixed size: see `captureChart`. */
export const ExportChart = <T extends MeasurementType>({ type, readings, period, unit, locale }: Props<T>) => {
  const t = translations[locale];
  const series = [chartSeries(type, readings, { t, unit })];
  const layout = chartLayout(series, {
    ...chartDates(period, series, Date.now()),
    width: WIDTH,
    height: CHART_HEIGHT,
    locale,
    unit,
  });
  const showsNote = hasGap(series);

  return (
    <svg
      width={WIDTH}
      height={LEGEND_HEIGHT + CHART_HEIGHT + (showsNote ? NOTE_HEIGHT : 0)}
      fontFamily="Helvetica, Arial, sans-serif"
      fontSize={12}
      fill={paperColors.text}
    >
      {series[0].lines.map(({ field, name }, i) => (
        <g key={field} transform={`translate(${i * LEGEND_ITEM_WIDTH}, 2)`}>
          <LineSample field={field} colors={paperColors} />
          <text x={SAMPLE_WIDTH + 6} y={6} dy="0.35em">
            {name}
          </text>
        </g>
      ))}
      <g transform={`translate(0, ${LEGEND_HEIGHT})`}>
        <ChartDrawing layout={layout} colors={paperColors} />
      </g>
      {showsNote && <text y={LEGEND_HEIGHT + CHART_HEIGHT + 16}>{t.chart.gapNote}</text>}
    </svg>
  );
};
