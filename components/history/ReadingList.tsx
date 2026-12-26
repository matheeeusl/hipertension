"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { CategoryLabel } from "@/components/shared/CategoryLabel";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import type { Reading } from "@/interfaces/Reading";
import { formatDayHeading, formatTime } from "@/utils/formatDate";
import {
  categoryOf,
  unitLabel,
  valueFields,
  valueText,
  type MeasurementType,
} from "@/utils/measurementTypes";
import { byDay } from "@/utils/readingHistory";

/** How many readings to list at first, and to add with each "Show more". */
const STEP = 14;

interface RowProps {
  type: MeasurementType;
  reading: Reading;
  onOpen: () => void;
}

const Row = ({ type, reading, onOpen }: RowProps) => {
  const { unit } = useTemperatureUnit();
  const category = categoryOf(type, reading);
  return (
    <button
      type="button"
      data-reading={reading.id}
      onClick={onOpen}
      className="grid w-full grid-cols-[3.25rem_minmax(0,1fr)] items-baseline gap-x-2 py-3 text-left -outline-offset-2 hover:bg-card"
    >
      <span className="text-sm tabular-nums text-muted-foreground">
        {formatTime(reading.recorded_at)}
      </span>{" "}
      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span>
          <span className="text-xl font-bold tabular-nums">{valueText(type, reading, unit)}</span>{" "}
          <span className="text-sm text-muted-foreground">
            {unitLabel(valueFields[type][0], unit)}
          </span>
        </span>{" "}
        {category && <CategoryLabel category={category} />}
      </span>{" "}
      {reading.notes && (
        <span className="col-start-2 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
          {reading.notes}
        </span>
      )}
    </button>
  );
};

interface Props {
  type: MeasurementType;
  /** What to list, newest first. */
  readings: Reading[];
  onOpen: (reading: Reading) => void;
  ref?: Ref<ReadingListHandle>;
}

export interface ReadingListHandle {
  /** The button of a reading, if it is on screen. */
  find: (id: string) => HTMLElement | null | undefined;
}

/** Readings under the day they were taken, with the gaps between days. */
export const ReadingList = ({ type, readings, onOpen, ref }: Props) => {
  const { t, locale } = useLocale();
  const today = useToday();
  const [limit, setLimit] = useState(STEP);
  const list = useRef<HTMLDivElement>(null);
  const firstAdded = useRef<number>(undefined);

  useImperativeHandle(ref, () => ({
    find: (id) => list.current?.querySelector<HTMLElement>(`[data-reading="${CSS.escape(id)}"]`),
  }));

  // Continue at the first added reading: the button moves down, or goes away.
  useEffect(() => {
    if (firstAdded.current === undefined) return;
    list.current?.querySelectorAll<HTMLElement>("li > button")[firstAdded.current]?.focus();
    firstAdded.current = undefined;
  }, [limit]);

  const showMore = () => {
    firstAdded.current = limit;
    setLimit(limit + STEP);
  };

  return (
    <div ref={list} className="space-y-5">
      {byDay(type, readings.slice(0, limit)).map(({ day, at, readings: onThatDay, gapAfter }) => (
        <div key={day} className="space-y-5">
          {gapAfter > 0 && <p className="text-sm text-muted-foreground">{t.list.gap(gapAfter)}</p>}
          <div>
            <h3 className="border-b-2 border-foreground pb-1 font-bold">
              {formatDayHeading(at, today, locale)}
            </h3>
            <ul className="divide-y">
              {onThatDay.map((reading) => (
                <li key={reading.id}>
                  <Row type={type} reading={reading} onOpen={() => onOpen(reading)} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
      {readings.length > limit && (
        <Button variant="outline" size="lg" className="w-full" onClick={showMore}>
          {t.list.showMore}
        </Button>
      )}
    </div>
  );
};
