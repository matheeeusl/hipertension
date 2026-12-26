"use client";

import { useAccountReadings } from "@/api/accountReadings";
import { SignInGate } from "@/components/auth/SignInGate";
import { Graph } from "@/components/graph/Graph";
import { PageState, Skeleton } from "@/components/shared/PageState";
import { useLocale } from "@/contexts/LocaleContext";

const ChartPlaceholder = () => <Skeleton className="h-80" />;

const Compare = () => {
  const { t } = useLocale();
  const types = [
    useAccountReadings("bloodPressure"),
    useAccountReadings("weight"),
    useAccountReadings("temperature"),
  ];
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.nav.compare}</h1>
      <PageState
        loading={types.some((type) => type.isLoading)}
        failed={types.some((type) => type.failed)}
        retry={() => types.filter((type) => type.failed).forEach((type) => type.retry())}
        placeholder={<ChartPlaceholder />}
      >
        <Graph />
      </PageState>
    </div>
  );
};

export default function ComparePage() {
  return (
    <SignInGate
      placeholder={
        <div className="space-y-5">
          <Skeleton className="h-8 w-40" />
          <ChartPlaceholder />
        </div>
      }
    >
      <Compare />
    </SignInGate>
  );
}
