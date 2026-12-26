"use client";

import { useMemo, useState } from "react";
import { useAccountReadings } from "@/api/accountReadings";
import { ChoiceGroup } from "@/components/shared/ChoiceGroup";
import { PageState, Skeleton } from "@/components/shared/PageState";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import { chartDates, chartSeries } from "@/utils/chartSeries";
import type { MeasurementType } from "@/utils/measurementTypes";
import { DEFAULT_PERIOD, inPeriod, PERIODS, type Period } from "@/utils/readingHistory";
import type { ComparedType } from "./comparedType";
import { OverlaidChart } from "./OverlaidChart";
import { StackedCharts } from "./StackedCharts";
import { TypeChoice } from "./TypeChoice";

type View = "stacked" | "overlaid";

const useComparedType = (type: MeasurementType, period: Period): ComparedType => {
  const { t } = useLocale();
  const { unit } = useTemperatureUnit();
  const today = useToday();
  const { readings, isLoading, failed, retry } = useAccountReadings(type);
  const series = useMemo(
    () => [chartSeries(type, inPeriod(readings, period, today), { t, unit })],
    [type, readings, period, today, t, unit],
  );
  return {
    type,
    isLoading,
    failed,
    retry,
    isEmpty: !isLoading && !failed && readings.length === 0,
    hasPoints: series[0].points.length > 0,
    series,
  };
};

/** Measurement types together: each in its own chart on the same dates, or all in one. */
export const Compare = () => {
  const { t } = useLocale();
  const today = useToday();
  const [view, setView] = useState<View>("stacked");
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [hidden, setHidden] = useState<ReadonlySet<MeasurementType>>(new Set());

  const types = [
    useComparedType("bloodPressure", period),
    useComparedType("weight", period),
    useComparedType("temperature", period),
  ];
  // A type without readings appears by itself once it has one.
  const chosen = types.filter(({ type, isEmpty }) => !isEmpty && !hidden.has(type));

  const toggle = (type: MeasurementType) =>
    setHidden((before) => {
      const after = new Set(before);
      if (!after.delete(type)) after.add(type);
      return after;
    });

  const content = () => {
    if (chosen.length === 0) return <p className="py-6">{t.compare.noneChosen}</p>;
    if (chosen.every(({ isLoading }) => isLoading)) {
      return (
        <PageState loading failed={false} retry={() => {}} placeholder={<ChartsPlaceholder />}>
          {null}
        </PageState>
      );
    }
    if (chosen.every(({ isLoading, failed, hasPoints }) => !isLoading && !failed && !hasPoints)) {
      return (
        <div className="flex flex-col items-start gap-3 py-6">
          <p>{t.compare.noneInPeriod}</p>
          <Button variant="outline" size="lg" onClick={() => setPeriod("all")}>
            {t.period.showAll}
          </Button>
        </div>
      );
    }
    const dates = chartDates(period, chosen.flatMap(({ series }) => series), today);
    const Charts = view === "stacked" ? StackedCharts : OverlaidChart;
    // A new period starts with nothing pointed at.
    return <Charts key={period} types={chosen} period={period} dates={dates} />;
  };

  const allFailed = types.every(({ failed }) => failed);
  const allEmpty = types.every(({ isEmpty }) => isEmpty);
  const title = <h1 className="text-2xl font-bold">{t.nav.compare}</h1>;
  if (allFailed || allEmpty) {
    return (
      <div className="space-y-5">
        {title}
        <PageState
          loading={false}
          failed={allFailed}
          retry={() => types.forEach(({ retry }) => retry())}
          placeholder={null}
        >
          <div className="py-6">
            <p className="text-xl font-semibold">{t.compare.empty}</p>
            <p className="text-muted-foreground">{t.compare.emptyHint}</p>
          </div>
        </PageState>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
        {title}
        <ChoiceGroup
          label={t.compare.view}
          options={[
            { value: "stacked", label: t.compare.stacked },
            { value: "overlaid", label: t.compare.overlaid },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <ChoiceGroup
          label={t.period.label}
          options={PERIODS.map((value) => ({ value, label: t.period.options[value] }))}
          value={period}
          onChange={setPeriod}
        />
        <TypeChoice
          options={types.map(({ type, isEmpty }) => ({ type, isEmpty, isChosen: !hidden.has(type) }))}
          onToggle={toggle}
        />
      </div>
      {content()}
    </div>
  );
};

const ChartsPlaceholder = () => (
  <div className="space-y-4">
    <Skeleton className="h-44" />
    <Skeleton className="h-44" />
    <Skeleton className="h-44" />
  </div>
);

/** The place of everything, before it is known who is there. */
export const ComparePlaceholder = () => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <Skeleton className="h-8 w-28" />
      <Skeleton className="h-12 w-44" />
    </div>
    <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
      <Skeleton className="h-12 w-72" />
      <Skeleton className="h-11 w-72" />
    </div>
    <ChartsPlaceholder />
  </div>
);
