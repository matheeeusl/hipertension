"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader } from "../ui/card";
import { useAccountReadings } from "@/api/accountReadings";
import { transformBloodPressureData } from "@/utils/chart";
import { transformWeightData, transformTemperatureData } from "@/utils/measurementsChart";
import { BloodPressure, BloodPressureChartData } from "@/interfaces/BloodPressure";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorAlert } from "@/components/shared/ErrorAlert";
import { FilterButtonGroup } from "@/components/shared/FilterButtonGroup";
import { MultiSeriesLineChart, MergedChartData } from "./MultiSeriesLineChart";
import { ChartToggleButtons } from "./ChartToggleButtons";
import { DEFAULT_PERIOD, periodStart, type Period } from "@/utils/readingHistory";

const filterDataByPeriod = (data: MergedChartData[], period: Period) => {
  const start = periodStart(period, Date.now());
  return start ? data.filter((item) => new Date(item.datetime) >= start) : data;
};

const mergeChartData = (
  bpData: BloodPressureChartData[],
  weightPoints: { date: string; datetime: string; weight: number }[],
  tempPoints: { date: string; datetime: string; temperature: number }[],
): MergedChartData[] => {
  const map = new Map<string, MergedChartData>();

  for (const bp of bpData) {
    map.set(bp.datetime, { date: bp.date, datetime: bp.datetime, systolic: bp.systolic, diastolic: bp.diastolic });
  }
  for (const w of weightPoints) {
    const existing = map.get(w.datetime);
    if (existing) existing.weight = w.weight;
    else map.set(w.datetime, { date: w.date, datetime: w.datetime, weight: w.weight });
  }
  for (const temp of tempPoints) {
    const existing = map.get(temp.datetime);
    if (existing) existing.temperature = temp.temperature;
    else map.set(temp.datetime, { date: temp.date, datetime: temp.datetime, temperature: temp.temperature });
  }

  return [...map.values()].sort(
    (a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime(),
  );
};

interface GraphProps {
  /** Guest readings, shown instead of the account's. */
  readings?: BloodPressure[];
  /** The period to show. Without it, the chart has its own choice of periods. */
  period?: Period;
}

export const Graph = ({ readings: propReadings, period }: GraphProps) => {
  const { t, locale } = useLocale();
  const { unit } = useTemperatureUnit();
  const bloodPressure = useAccountReadings("bloodPressure");
  const weight = useAccountReadings("weight");
  const temperature = useAccountReadings("temperature");
  const weightData = weight.readings;
  const temperatureData = temperature.readings;

  const bpData = propReadings ?? bloodPressure.readings;
  const isAuthenticated = !propReadings;
  const hasBpData = bpData.length > 0;
  const hasWeight = isAuthenticated && weightData.length > 0;
  const hasTemperature = isAuthenticated && temperatureData.length > 0;

  const [ownPeriod, setOwnPeriod] = useState<Period>(DEFAULT_PERIOD);
  const selectedPeriod = period ?? ownPeriod;
  const [showBp, setShowBp] = useState(true);
  const [showWeight, setShowWeight] = useState(true);
  const [showTemperature, setShowTemperature] = useState(true);

  const activeBp = hasBpData && showBp;
  const activeWeight = hasWeight && showWeight;
  const activeTemp = hasTemperature && showTemperature;

  const filterOptions = useMemo(
    () => (Object.entries(t.graph.filters) as [Period, string][]).map(([value, label]) => ({ value, label })),
    [t.graph.filters],
  );

  const chartData = useMemo(() => {
    const bpPoints = transformBloodPressureData(bpData, locale);
    const wPoints = isAuthenticated ? transformWeightData(weightData, locale) : [];
    const tPoints = isAuthenticated ? transformTemperatureData(temperatureData, unit, locale) : [];
    return filterDataByPeriod(mergeChartData(bpPoints, wPoints, tPoints), selectedPeriod);
  }, [bpData, weightData, temperatureData, isAuthenticated, selectedPeriod, locale, unit]);

  const xAxisInterval = useMemo(() => {
    if (chartData.length <= 7) return 0;
    if (chartData.length <= 14) return 1;
    if (chartData.length <= 30) return Math.floor(chartData.length / 7);
    return Math.floor(chartData.length / 10);
  }, [chartData.length]);

  const showBpChart = activeBp && chartData.some((d) => d.systolic !== undefined);
  const showWeightChart = activeWeight && chartData.some((d) => d.weight !== undefined);
  const showTempChart = activeTemp && chartData.some((d) => d.temperature !== undefined);

  const tempOrientation: "left" | "right" = showBpChart ? "right" : "left";
  const weightOrientation: "left" | "right" = showBpChart || showTempChart ? "right" : "left";
  const weightOnRight = showWeightChart && weightOrientation === "right";
  const tempOnRight = showTempChart && tempOrientation === "right";
  const numRightAxes = (weightOnRight ? 1 : 0) + (tempOnRight ? 1 : 0);
  const rightMargin = numRightAxes >= 2 ? 80 : numRightAxes === 1 ? 50 : 20;

  const hasVisibleSeries = activeBp || activeWeight || activeTemp;
  const hasAnyData = hasBpData || hasWeight || hasTemperature;

  const account = [bloodPressure, weight, temperature];
  const isLoading = isAuthenticated && account.some((type) => type.isLoading);
  const failed = isAuthenticated && account.some((type) => type.failed);

  if (isLoading) return <LoadingSpinner text={t.graph.loadingText} size="sm" />;
  if (failed && !hasAnyData) return <ErrorAlert message={t.graph.loadError} />;
  if (!hasAnyData) return <p className="text-sm text-muted-foreground">{t.graph.noMeasurements}</p>;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="text-lg font-semibold">{t.graph.title}</h3>
          {!period && (
            <FilterButtonGroup options={filterOptions} selected={ownPeriod} onSelect={setOwnPeriod} />
          )}
        </div>
        {hasVisibleSeries && chartData.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {t.graph.showing} {chartData.length}{" "}
            {chartData.length !== 1 ? t.graph.measurements : t.graph.measurement}
          </p>
        )}
      </CardHeader>
      <CardContent>
        {failed && <ErrorAlert message={t.graph.loadError} />}
        {hasVisibleSeries && chartData.length === 0 && (
          <p className="text-center text-muted-foreground py-8">{t.graph.noData}</p>
        )}
        {hasVisibleSeries && chartData.length > 0 && (
          <MultiSeriesLineChart
            chartData={chartData}
            xAxisInterval={xAxisInterval}
            showBpChart={showBpChart}
            showWeightChart={showWeightChart}
            showTempChart={showTempChart}
            weightOrientation={weightOrientation}
            tempOrientation={tempOrientation}
            weightOnRight={weightOnRight}
            rightMargin={rightMargin}
          />
        )}
        <ChartToggleButtons
          hasBpData={hasBpData}
          hasWeight={hasWeight}
          hasTemperature={hasTemperature}
          showBp={showBp}
          showWeight={showWeight}
          showTemperature={showTemperature}
          onToggleBp={() => setShowBp((v) => !v)}
          onToggleWeight={() => setShowWeight((v) => !v)}
          onToggleTemperature={() => setShowTemperature((v) => !v)}
        />
      </CardContent>
    </Card>
  );
};
