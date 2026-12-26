"use client";

import { useId, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, WifiOff } from "lucide-react";
import { useReadingPanel } from "@/components/reading/ReadingPanelProvider";
import { CategoryLabel, categoryName } from "@/components/shared/CategoryLabel";
import { Skeleton } from "@/components/shared/PageState";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import type { Reading } from "@/interfaces/Reading";
import type { ChartDates, ChartSeries } from "@/utils/chartSeries";
import { formatAge } from "@/utils/formatDate";
import {
  categoryOf,
  unitLabel,
  valueFields,
  valueText,
  type MeasurementType,
} from "@/utils/measurementTypes";
import { Trend } from "./Trend";

const pages: Record<MeasurementType, string> = {
  bloodPressure: "/pressure",
  weight: "/weight",
  temperature: "/temperature",
};

/** Every state of a card has the same size, so nothing moves when readings arrive. Three fit on a phone. */
const CARD =
  "flex min-h-[10.25rem] flex-col justify-between rounded-2xl border border-transparent bg-card px-4 py-3 md:grid md:min-h-36 md:grid-cols-[25rem_1fr] md:items-center md:gap-8 md:px-6";
const NUMBER_ROW = "flex min-h-[3.6rem] flex-wrap items-center justify-between gap-x-2 md:min-h-20";

/** Finds the card of a type once it has a reading. */
const cardId = (type: MeasurementType) => `latest-${type}`;

const CardTitle = ({ type, children }: { type: MeasurementType; children?: ReactNode }) => {
  const { t } = useLocale();
  return (
    <div className="flex min-h-6 flex-wrap items-center gap-1">
      <h2 className="mr-auto font-bold">{t.measurementTypes[type]}</h2>
      {children}
    </div>
  );
};

interface Props {
  type: MeasurementType;
  latest: Reading;
  trend: ChartSeries;
  dates: ChartDates;
}

/** The latest reading of one type and its trend. The whole card leads to the type's page. */
export const OverviewCard = ({ type, latest, trend, dates }: Props) => {
  const { t, locale } = useLocale();
  const { unit } = useTemperatureUnit();
  const today = useToday();
  const trendId = useId();

  const category = categoryOf(type, latest);
  const value = valueText(type, latest, unit);
  const label = unitLabel(valueFields[type][0], unit);
  const age = formatAge(latest.recorded_at, today, locale);
  const facts = [`${value} ${label}`, category && categoryName(category, t), age];
  return (
    <Link
      id={cardId(type)}
      href={pages[type]}
      aria-label={`${t.measurementTypes[type]}: ${facts.filter(Boolean).join(", ")}`}
      aria-describedby={trendId}
      className={`${CARD} hover:border-input`}
    >
      <div>
        <CardTitle type={type}>
          <span className="flex items-center gap-1 text-right text-sm leading-4 text-muted-foreground">
            {age}
            <ChevronRight size={16} aria-hidden className="-mr-1 shrink-0" />
          </span>
        </CardTitle>
        <div className={NUMBER_ROW}>
          <span className="whitespace-nowrap text-[min(2.5rem,18vw)] font-bold leading-[1.1] tracking-tight tabular-nums min-[360px]:text-[min(3.25rem,18vw)] md:text-[min(4.5rem,9vw)]">
            {value}
          </span>
          <span className="ml-auto flex flex-col items-end">
            <span className="leading-5 text-muted-foreground">{label}</span>
            {category && <CategoryLabel category={category} />}
          </span>
        </div>
      </div>
      <Trend id={trendId} series={trend} dates={dates} />
    </Link>
  );
};

/** For a type that has no readings at all. */
export const EmptyCard = ({ type }: { type: MeasurementType }) => {
  const { t } = useLocale();
  const { add } = useReadingPanel();
  return (
    <div className={CARD}>
      <div>
        <CardTitle type={type} />
        <p className="mt-2 text-muted-foreground">{t.latest.none[type]}</p>
      </div>
      <Button
        variant="outline"
        className="min-h-11 self-start justify-self-start md:self-center"
        onClick={() => add?.(type, () => document.getElementById(cardId(type)))}
      >
        {t.overview.addFirst}
        <span className="sr-only">: {t.measurementTypes[type]}</span>
      </Button>
    </div>
  );
};

/** For a type whose readings can't be loaded while others can. */
export const FailedCard = ({ type, retry }: { type: MeasurementType; retry: () => void }) => {
  const { t } = useLocale();
  return (
    <div role="alert" className={CARD}>
      <div>
        <CardTitle type={type} />
        <p className="mt-2 flex items-center gap-2">
          <WifiOff size={18} aria-hidden />
          {t.pageState.connectionError}
        </p>
      </div>
      <Button className="min-h-11 self-start justify-self-start md:self-center" onClick={retry}>
        {t.pageState.tryAgain}
        <span className="sr-only">: {t.measurementTypes[type]}</span>
      </Button>
    </div>
  );
};

export const CardPlaceholder = ({ type }: { type: MeasurementType }) => (
  <div className={CARD}>
    <div>
      <CardTitle type={type}>
        <Skeleton className="h-4 w-20" />
      </CardTitle>
      <div className={NUMBER_ROW}>
        <Skeleton className="h-11 w-40 md:h-14 md:w-56" />
        <Skeleton className="h-9 w-16" />
      </div>
    </div>
    <Skeleton className="h-10" />
  </div>
);
