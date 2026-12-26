import type { MeasurementType, ValuesOf } from "@/utils/measurementTypes";
import type { BloodPressure } from "./BloodPressure";
import type { Temperature } from "./Temperature";
import type { Weight } from "./Weight";

interface ReadingTypes {
  bloodPressure: BloodPressure;
  weight: Weight;
  temperature: Temperature;
}

/** A saved reading of one measurement type. */
export type Reading<T extends MeasurementType = MeasurementType> = ReadingTypes[T];

/** What a person enters for a new reading. */
export type ReadingInput<T extends MeasurementType> = ValuesOf<T> & {
  /** Empty text means no notes. */
  notes?: string | null;
  /** An ISO time. */
  recorded_at?: string;
};
