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
  const color = colors.lines[series.lines[line].field];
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
  // Without room, still the latest one and those that no solid line reaches.
  const dots = points.filter(
    (point, i) =>
      hasRoom ||
      i === points.length - 1 ||
      ((i === 0 || point.afterGap) && points[i + 1].afterGap),
  );
  return (
    <g fill="none" stroke={color} strokeWidth={hasRoom ? 2 : 1.25} strokeLinejoin="round" strokeLinecap="round">
      <path d={measured} />
      <path d={gaps} strokeDasharray="0.1 6" />
      {dots.map((point) => (
        <Dot
          key={point.id}
          x={layout.x(point.time)}
          y={layout.y(series, point.values[line])}
          hollow={line > 0}
          color={color}
          surface={colors.surface}
        />
      ))}
    </g>
  );
};

interface DotProps {
  x: number;
  y: number;
  /** The second line of a series has hollow dots, so that colour isn't all that tells them apart. */
  hollow: boolean;
  color: string;
  surface: string;
  size?: number;
}

export const Dot = ({ x, y, hollow, color, surface, size = 3.5 }: DotProps) => (
  <>
    <circle cx={x} cy={y} r={size + 1.5} fill={surface} stroke="none" />
    <circle
      cx={x}
      cy={y}
      r={hollow ? size - 1 : size}
      fill={hollow ? surface : color}
      stroke={hollow ? color : "none"}
      strokeWidth={2}
    />
  </>
);
