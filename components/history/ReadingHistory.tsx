"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ChartLegend, GapNote, ReadingChart } from "@/components/chart/ReadingChart";
import { useReadingPanel } from "@/components/reading/ReadingPanelProvider";
import { ChoiceGroup } from "@/components/shared/ChoiceGroup";
import { ExportMenu } from "@/components/shared/ExportMenu";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import type { Reading } from "@/interfaces/Reading";
import { chartDates, chartSeries } from "@/utils/chartSeries";
import type { MeasurementType } from "@/utils/measurementTypes";
import { DEFAULT_PERIOD, inPeriod, PERIODS, type Period } from "@/utils/readingHistory";
import { ReadingList, type ReadingListHandle } from "./ReadingList";

interface Props {
  type: MeasurementType;
  /** All readings of the type, newest first, from an account or from this tab. */
  readings: Reading[];
}

/** The readings of a chosen period. The chart, the list and the export all follow that period. */
export const ReadingHistory = ({ type, readings }: Props) => {
  const { t } = useLocale();
  const { unit } = useTemperatureUnit();
  const title = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<ReadingListHandle>(null);
  const panel = useReadingPanel();
  const today = useToday();
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);

  const listed = useMemo(() => inPeriod(readings, period, today), [readings, period, today]);
  const series = useMemo(() => [chartSeries(type, listed, { t, unit })], [type, listed, t, unit]);

  // A changed time can move a reading to another day, or out of the list.
  const open = (reading: Reading) =>
    panel.open(type, reading, () => list.current?.find(reading.id) ?? heading.current);

  return (
    <section aria-labelledby={title} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 ref={heading} id={title} tabIndex={-1} className="text-xl font-bold">
          {t.list.title}
        </h2>
        <ExportMenu type={type} readings={listed} period={period} />
      </div>
      <ChoiceGroup
        label={t.period.label}
        options={PERIODS.map((value) => ({ value, label: t.period.options[value] }))}
        value={period}
        onChange={setPeriod}
      />

      {listed.length === 0 ? (
        <div className="flex flex-col items-start gap-3 py-6">
          <p>{t.period.none[period]}</p>
          <Button variant="outline" size="lg" onClick={() => setPeriod("all")}>
            {t.period.showAll}
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-3 rounded-lg bg-card p-4">
            <ChartLegend series={series} />
            {/* A new period starts with nothing pointed at. */}
            <ReadingChart
              key={`chart ${period}`}
              label={`${t.measurementTypes[type]}, ${t.graph.filters[period]}`}
              series={series}
              dates={chartDates(period, series, today)}
            />
            <GapNote series={series} />
          </div>
          {/* A new period starts at the top of its list. */}
          <ReadingList
            key={period}
            ref={list}
            type={type}
            readings={listed}
            onOpen={open}
          />
        </>
      )}
    </section>
  );
};
