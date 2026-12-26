"use client";

import { CategoryLabel } from "@/components/shared/CategoryLabel";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { useToday } from "@/hooks/useToday";
import type { Reading } from "@/interfaces/Reading";
import { formatAge, formatTime } from "@/utils/formatDate";
import {
  categoryOf,
  toDifferenceText,
  unitLabel,
  valueFields,
  valueOf,
  valueText,
  type MeasurementType,
} from "@/utils/measurementTypes";
import { differenceFromAverage } from "@/utils/readingHistory";
import { CategoryScale } from "./CategoryScale";

interface Props {
  type: MeasurementType;
  /** All readings of the type, newest first. */
  readings: Reading[];
}

const Scales = ({ type, reading }: { type: MeasurementType; reading: Reading }) => {
  const { t } = useLocale();
  if (type === "weight") return null;
  if (type === "temperature") {
    return (
      <CategoryScale
        field="temperature"
        name={t.measurementTypes.temperature}
        value={valueOf(reading, "temperature")}
      />
    );
  }
  return (
    <>
      <CategoryScale
        field="systolic_pressure"
        name={t.history.columns.systolic}
        value={valueOf(reading, "systolic_pressure")}
      />
      <CategoryScale
        field="diastolic_pressure"
        name={t.history.columns.diastolic}
        value={valueOf(reading, "diastolic_pressure")}
      />
    </>
  );
};

const Comparison = ({ type, readings }: Props) => {
  const { t } = useLocale();
  const { unit } = useTemperatureUnit();
  const difference = differenceFromAverage(type, readings);
  if (difference === undefined) return null;

  const [field] = valueFields[type];
  const size = toDifferenceText(field, difference, unit);
  const shown = `${size} ${unitLabel(field, unit)}`;
  const text =
    Number(size) === 0 ? t.latest.same : difference > 0 ? t.latest.above(shown) : t.latest.below(shown);
  return (
    <p>
      {text}
      {type === "bloodPressure" && ` ${t.latest.systolic}`}
    </p>
  );
};

/** The latest reading as a huge number, how old it is and how it compares. Without readings, says so. */
export const LatestReading = ({ type, readings }: Props) => {
  const { t, locale } = useLocale();
  const { unit } = useTemperatureUnit();
  const today = useToday();
  const latest: Reading | undefined = readings[0];

  if (!latest) {
    return (
      <div className="py-6">
        <p className="text-xl font-semibold">{t.latest.none[type]}</p>
        <p className="text-muted-foreground">{t.latest.addFirst}</p>
      </div>
    );
  }

  const category = categoryOf(type, latest);
  return (
    <section
      aria-label={t.latest.title}
      className="space-y-5 md:grid md:grid-cols-2 md:items-center md:gap-10 md:space-y-0"
    >
      <div>
        <p className="text-muted-foreground">
          {formatAge(latest.recorded_at, today, locale)}, {formatTime(latest.recorded_at)}
        </p>
        <p className="whitespace-nowrap text-[min(23vw,7rem)] font-bold leading-[1.05] tracking-tight tabular-nums md:text-[min(11vw,7rem)]">
          {valueText(type, latest, unit)}
        </p>{" "}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-lg">
          <span className="text-muted-foreground">{unitLabel(valueFields[type][0], unit)}</span>{" "}
          {category && <CategoryLabel category={category} className="text-lg" />}
        </p>
      </div>{" "}
      <div className="space-y-3">
        <Scales type={type} reading={latest} />{" "}
        <Comparison type={type} readings={readings} />
      </div>
    </section>
  );
};
