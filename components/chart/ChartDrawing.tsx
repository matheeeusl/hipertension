import type { ReactNode } from "react";
import type { ChartLayout } from "@/utils/chartLayout";
import type { ChartPoint, ChartSeries } from "@/utils/chartSeries";
import type { ValueField } from "@/utils/measurementTypes";

export interface ChartColors {
  lines: Record<ValueField, string>;
  /** What the chart is drawn on. */
  surface: string;
  text: string;
  grid: string;
}

/** Text takes the colour around it, which also works with forced colours. */
export const screenColors: ChartColors = {
  lines: {
    systolic_pressure: "hsl(var(--chart-1))",
    diastolic_pressure: "hsl(var(--chart-2))",
    weight: "hsl(var(--chart-3))",
    temperature: "hsl(var(--chart-4))",
  },
  surface: "hsl(var(--card))",
  text: "currentColor",
  grid: "hsl(var(--border))",
};

/** The space a dot needs to be told apart from the next one. */
const DOT_SPACE = 9;
/** Without that room, the space between the marks that tell overlaid lines apart. */
const MARK_SPACE = 48;

interface Props {
  layout: ChartLayout;
  colors?: ChartColors;
  /** More SVG on top, such as what is pointed at. */
  children?: ReactNode;
}

/** The chart itself: one SVG that needs nothing from the page except the colours it is given. */
export const ChartDrawing = ({ layout, colors = screenColors, children }: Props) => {
  const { width, height, plot, series } = layout;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} aria-hidden>
      <g fontSize={12} fill={colors.text}>
        {layout.unit && (
          <text x={0} y={10}>
            {layout.unit}
          </text>
        )}
        {layout.values.map(({ y, label }) => (
          <g key={label}>
            <line x1={plot.left} x2={plot.right} y1={y} y2={y} stroke={colors.grid} />
            <text x={plot.left - 6} y={y} dy="0.35em" textAnchor="end">
              {label}
            </text>
          </g>
        ))}
        {layout.dates.map(({ x, label }) => (
          <text key={label} x={x} y={height - 6} textAnchor="middle">
            {label}
          </text>
        ))}
      </g>
      {series.map((one) =>
        one.lines.map(({ field }, line) => (
          <Line key={field} layout={layout} series={one} line={line} colors={colors} />
        )),
      )}
      {children}
    </svg>
  );
};

interface LineProps {
  layout: ChartLayout;
  series: ChartSeries;
  /** Which of the series' lines. */
  line: number;
  colors: ChartColors;
}

const Line = ({ layout, series, line, colors }: LineProps) => {
  const { points } = series;
  const { field } = series.lines[line];
  const at = (point: ChartPoint) =>
    `${layout.x(point.time).toFixed(1)} ${layout.y(series, point.values[line]).toFixed(1)}`;

  let measured = "";
  let gaps = "";
  points.forEach((point, i) => {
    if (i === 0 || point.afterGap) measured += `M${at(point)}`;
    else measured += `L${at(point)}`;
    if (point.afterGap) gaps += `M${at(points[i - 1])}L${at(point)}`;
  });

  const hasRoom = points.length * DOT_SPACE <= layout.plot.right - layout.plot.left;
  const isOverlaid = layout.series.length > 1;
  let lastMark = -Infinity;
  // Without room, still the latest one and those that no solid line reaches.
  const marked = points.filter((point, i) => {
    const isNeeded =
      hasRoom ||
      i === points.length - 1 ||
      ((i === 0 || point.afterGap) && points[i + 1].afterGap) ||
      (isOverlaid && layout.x(point.time) - lastMark >= MARK_SPACE);
    if (isNeeded) lastMark = layout.x(point.time);
    return isNeeded;
  });
  return (
    <g fill="none" stroke={colors.lines[field]} strokeWidth={hasRoom ? 2 : 1.25} strokeLinejoin="round" strokeLinecap="round">
      <path d={measured} />
      <path d={gaps} strokeDasharray="0.1 6" />
      {marked.map((point) => (
        <Mark
          key={point.id}
          x={layout.x(point.time)}
          y={layout.y(series, point.values[line])}
          field={field}
          colors={colors}
        />
      ))}
    </g>
  );
};

/** Each line has its own shape, so that colour isn't all that tells them apart. */
const shapes: Record<ValueField, "dot" | "ring" | "square" | "triangle"> = {
  systolic_pressure: "dot",
  diastolic_pressure: "ring",
  weight: "square",
  temperature: "triangle",
};

interface MarkProps {
  x: number;
  y: number;
  field: ValueField;
  colors: ChartColors;
  size?: number;
}

export const SAMPLE_WIDTH = 22;
export const SAMPLE_HEIGHT = 12;

/** A piece of a line with its mark, for a legend. */
export const LineSample = ({ field, colors }: { field: ValueField; colors: ChartColors }) => (
  <>
    <line x1={1} x2={SAMPLE_WIDTH - 1} y1={6} y2={6} stroke={colors.lines[field]} strokeWidth={2} />
    <Mark x={SAMPLE_WIDTH / 2} y={6} field={field} colors={colors} />
  </>
);

/** A reading on a line, with a little space around it. */
export const Mark = ({ x, y, field, colors, size = 3.5 }: MarkProps) => {
  const color = colors.lines[field];
  const space = { stroke: colors.surface, strokeWidth: 3, paintOrder: "stroke" };
  switch (shapes[field]) {
    case "square":
      return (
        <rect x={x - size} y={y - size} width={2 * size} height={2 * size} fill={color} {...space} />
      );
    case "triangle": {
      const half = size * 1.3;
      return (
        <path
          d={`M${x} ${y - half * 1.1}L${x + half} ${y + half * 0.8}L${x - half} ${y + half * 0.8}Z`}
          fill={color}
          {...space}
        />
      );
    }
    case "ring":
      return (
        <>
          <circle cx={x} cy={y} r={size + 1.5} fill={colors.surface} stroke="none" />
          <circle cx={x} cy={y} r={size - 1} fill={colors.surface} stroke={color} strokeWidth={2} />
        </>
      );
    case "dot":
      return <circle cx={x} cy={y} r={size} fill={color} {...space} />;
  }
};
