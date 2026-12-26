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

/** What to set in a reading of some type, by column. Only what is given changes. */
export type ReadingChanges = Partial<ReadingInput<MeasurementType>>;

/**
 * Where readings are kept: an account, or this browser tab for a guest. Every
 * change rejects unless it is known to be saved, and is safe to repeat.
 */
export interface ReadingDestination {
  place: "account" | "tab";
  /** The measurement types it takes. */
  types: readonly MeasurementType[];
  /** The caller makes the id. If an earlier attempt with it was saved after all, this replaces what that saved. */
  add: (type: MeasurementType, id: string, input: ReadingChanges) => Promise<void>;
  /** Empty notes clear them. */
  edit: (type: MeasurementType, id: string, changes: ReadingChanges) => Promise<void>;
  remove: (type: MeasurementType, id: string) => Promise<void>;
}
