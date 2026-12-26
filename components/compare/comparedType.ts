import type { ChartDates, ChartSeries } from "@/utils/chartSeries";
import type { MeasurementType } from "@/utils/measurementTypes";
import type { Period } from "@/utils/readingHistory";

export interface ComparedType {
  type: MeasurementType;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
  /** Known to have no readings at all. */
  isEmpty: boolean;
  /** Whether it has readings in the chosen period. */
  hasPoints: boolean;
  /** Always one. A list that stays the same between renders, as charts take it. */
  series: ChartSeries[];
}

/** What both views take. */
export interface ViewProps {
  /** The chosen types, of which at least one has something to show. */
  types: ComparedType[];
  period: Period;
  dates: ChartDates;
}
