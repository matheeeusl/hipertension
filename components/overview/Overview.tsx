"use client";

import { useMemo } from "react";
import { useAccountReadings } from "@/api/accountReadings";
import { GapNote } from "@/components/chart/ReadingChart";
import { PageState } from "@/components/shared/PageState";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import type { Reading } from "@/interfaces/Reading";
import { chartDates, chartSeries } from "@/utils/chartSeries";
import type { MeasurementType } from "@/utils/measurementTypes";
import { inPeriod } from "@/utils/readingHistory";
import { CardPlaceholder, EmptyCard, FailedCard, OverviewCard } from "./OverviewCard";

const TREND_PERIOD = "30days";

/** The place of every card, also in the published page. */
export const OverviewPlaceholder = () => (
  <div className="space-y-3">
    <CardPlaceholder type="bloodPressure" />
    <CardPlaceholder type="weight" />
    <CardPlaceholder type="temperature" />
  </div>
);

const useTrend = (type: MeasurementType, readings: Reading[]) => {
  const { t } = useLocale();
  const { unit } = useTemperatureUnit();
  const today = useToday();
  return useMemo(
    () => chartSeries(type, inPeriod(readings, TREND_PERIOD, today), { t, unit }),
    [type, readings, today, t, unit],
  );
};

const useCard = <T extends MeasurementType>(type: T) => {
  const account = useAccountReadings(type);
  return { type, ...account, trend: useTrend(type, account.readings) };
};

/** The latest reading and the 30-day trend of every measurement type, on one screen. */
export const Overview = () => {
  const { t } = useLocale();
  const today = useToday();
  const cards = [useCard("bloodPressure"), useCard("weight"), useCard("temperature")];
  const trends = cards.map(({ trend }) => trend);
  const dates = chartDates(TREND_PERIOD, trends, today);

  return (
    <>
      {/* The tab already says so to those who see it, and the cards need the room. */}
      <h1 className="sr-only">{t.nav.overview}</h1>
      <PageState
        loading={false}
        failed={cards.every(({ failed }) => failed)}
        retry={() => cards.forEach(({ retry }) => retry())}
        placeholder={null}
      >
        <div className="space-y-3">
          {cards.map(({ type, readings, isLoading, failed, retry, trend }) =>
            failed ? (
              <FailedCard key={type} type={type} retry={retry} />
            ) : (
              <PageState
                key={type}
                loading={isLoading}
                failed={false}
                retry={retry}
                placeholder={<CardPlaceholder type={type} />}
              >
                {readings.length > 0 ? (
                  <OverviewCard type={type} latest={readings[0]} trend={trend} dates={dates} />
                ) : (
                  <EmptyCard type={type} />
                )}
              </PageState>
            ),
          )}
        </div>
        <div className="mt-2 space-y-1">
          {trends.some(({ points }) => points.length > 0) && (
            <p className="text-sm leading-4 text-muted-foreground">{t.overview.trendNote}</p>
          )}
          <GapNote series={trends} />
        </div>
      </PageState>
    </>
  );
};
