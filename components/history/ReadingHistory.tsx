"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Graph } from "@/components/graph/Graph";
import { ChoiceGroup } from "@/components/shared/ChoiceGroup";
import { ExportMenu } from "@/components/shared/ExportMenu";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useToday } from "@/hooks/useToday";
import type { Reading } from "@/interfaces/Reading";
import type { MeasurementType } from "@/utils/measurementTypes";
import { DEFAULT_PERIOD, inPeriod, PERIODS, type Period } from "@/utils/readingHistory";
import { ReadingDetails } from "./ReadingDetails";
import { ReadingList } from "./ReadingList";

interface Props {
  type: MeasurementType;
  /** All readings of the type, newest first, from an account or from this tab. */
  readings: Reading[];
  /** Rejects if the reading may still be there. */
  onDelete: (id: string) => Promise<void> | void;
  /** Whether these are account readings, which can be edited. */
  editable?: boolean;
}

/** The readings of a chosen period. The chart, the list and the export all follow that period. */
export const ReadingHistory = ({ type, readings, onDelete, editable = false }: Props) => {
  const { t } = useLocale();
  const title = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const today = useToday();
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [details, setDetails] = useState<{ id: string; open: boolean }>();

  const listed = useMemo(() => inPeriod(readings, period, today), [readings, period, today]);
  const opened = details && readings.find(({ id }) => id === details.id);

  return (
    <section aria-labelledby={title} className="space-y-5">
      <div className="flex items-center justify-between gap-3">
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
          <Graph period={period} />
          {/* A new period starts at the top of its list. */}
          <ReadingList
            key={period}
            type={type}
            readings={listed}
            onOpen={(id) => setDetails({ id, open: true })}
          />
        </>
      )}

      {details && opened && (
        <ReadingDetails
          key={details.id}
          type={type}
          reading={opened}
          open={details.open}
          onOpenChange={(open) => setDetails({ ...details, open })}
          editable={editable}
          onDelete={onDelete}
          afterDelete={heading}
        />
      )}
    </section>
  );
};
