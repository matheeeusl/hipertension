/**
 * The rules of each measurement type: limits, decimals, units and conversions.
 * Values are named after their database columns and stored in °C, kg and mmHg.
 * "Text" is what a person types or sees in a field, in the unit they chose.
 */

export type TemperatureUnit = "C" | "F";

interface ValueFields {
  bloodPressure: "systolic_pressure" | "diastolic_pressure";
  weight: "weight";
  temperature: "temperature";
}

export type MeasurementType = keyof ValueFields;

export type ValueField = ValueFields[MeasurementType];

/** The values that a reading of one measurement type has. */
export type ValuesOf<T extends MeasurementType> = { [Field in ValueFields[T]]: number };

interface ValueRule {
  min: number;
  max: number;
  /** The most decimals that can be typed, and how many are shown. */
  decimals: number;
}

const rules: Record<ValueField, ValueRule> = {
  systolic_pressure: { min: 70, max: 300, decimals: 0 },
  diastolic_pressure: { min: 40, max: 200, decimals: 0 },
  weight: { min: 20, max: 300, decimals: 2 },
  temperature: { min: 34, max: 42, decimals: 1 },
};

export const NOTES_MAX_LENGTH = 240;

/** The database keeps temperatures with two decimals, enough to show any °F entry again. */
const STORED_CELSIUS_DECIMALS = 2;

/** Rounds the decimal number a person sees, so 38.05 becomes 38.1 even though it is held as 38.0499…. */
const round = (value: number, decimals: number): number =>
  Number(`${Math.round(Number(`${value}e${decimals}`))}e-${decimals}`);

export const celsiusToFahrenheit = (celsius: number): number =>
  round((celsius * 9) / 5 + 32, rules.temperature.decimals);

const fahrenheitToCelsius = (fahrenheit: number): number =>
  round(((fahrenheit - 32) * 5) / 9, STORED_CELSIUS_DECIMALS);

const isFahrenheit = (field: ValueField, unit: TemperatureUnit) =>
  field === "temperature" && unit === "F";

const parse = (text: string): number => Number(text.trim().replace(",", "."));

/** The lowest and highest accepted values in the unit being typed, and the most decimals. */
export const valueLimits = (field: ValueField, unit: TemperatureUnit = "C") => {
  const { min, max, decimals } = rules[field];
  return isFahrenheit(field, unit)
    ? { min: celsiusToFahrenheit(min), max: celsiusToFahrenheit(max), decimals }
    : { min, max, decimals };
};

export const unitLabel = (field: ValueField, unit: TemperatureUnit = "C"): string => {
  if (field === "temperature") return unit === "F" ? "°F" : "°C";
  return field === "weight" ? "kg" : "mmHg";
};

/** A stored value as shown to a person and put in a field. */
export const toFieldText = (
  field: ValueField,
  stored: number,
  unit: TemperatureUnit = "C",
): string => {
  const { decimals } = rules[field];
  const shown = isFahrenheit(field, unit) ? celsiusToFahrenheit(stored) : round(stored, decimals);
  return shown.toFixed(decimals);
};

/** The value to store for a text that has no `valueProblem`. */
export const toStoredValue = (
  field: ValueField,
  text: string,
  unit: TemperatureUnit = "C",
): number => (isFahrenheit(field, unit) ? fahrenheitToCelsius(parse(text)) : parse(text));

const isUnchanged = (field: ValueField, text: string, stored: number, unit: TemperatureUnit) =>
  text.trim() !== "" && parse(text) === Number(toFieldText(field, stored, unit));

/**
 * Why a text can't be saved, if it can't. When editing, pass the stored value:
 * leaving it as it was is always accepted, even if today's rules wouldn't allow it.
 */
export const valueProblem = (
  field: ValueField,
  text: string,
  unit: TemperatureUnit = "C",
  stored?: number,
): "number" | "range" | undefined => {
  if (stored !== undefined && isUnchanged(field, text, stored, unit)) return undefined;

  const { min, max, decimals } = valueLimits(field, unit);
  const format = decimals ? new RegExp(`^\\d+([.,]\\d{1,${decimals}})?$`) : /^\d+$/;
  if (!format.test(text.trim())) return "number";

  const value = parse(text);
  return value < min || value > max ? "range" : undefined;
};

/**
 * What to save after an edit: the new value, or nothing if the person left it
 * alone. Fields show rounded values, so saving an untouched one would change it.
 */
export const changedValue = <F extends ValueField>(
  field: F,
  text: string,
  stored: number,
  unit: TemperatureUnit = "C",
): Partial<Record<F, number>> =>
  isUnchanged(field, text, stored, unit)
    ? {}
    : ({ [field]: toStoredValue(field, text, unit) } as Partial<Record<F, number>>);

/** Names a category in no particular language: the words are in the locales. */
export type BloodPressureCategory =
  | "crisis"
  | "stage2"
  | "stage1"
  | "elevated"
  | "lowSevere"
  | "low"
  | "normal";

/** Follows the ACC/AHA guideline, except the two low categories, which are the app's own. High wins over low. */
export const bloodPressureCategory = (
  systolic: number,
  diastolic: number,
): BloodPressureCategory => {
  if (systolic > 180 || diastolic > 120) return "crisis";
  if (systolic >= 140 || diastolic >= 90) return "stage2";
  if (systolic >= 130 || diastolic >= 80) return "stage1";
  if (systolic >= 120) return "elevated";
  if (systolic < 80 || diastolic < 50) return "lowSevere";
  if (systolic < 90 || diastolic < 60) return "low";
  return "normal";
};

export type TemperatureCategory =
  | "hyperthermia"
  | "highFever"
  | "fever"
  | "lowGradeFever"
  | "normal"
  | "belowNormal"
  | "hypothermia";

/** Uses the °C value as shown, with one decimal, so the category never disagrees with the number. */
export const temperatureCategory = (celsius: number): TemperatureCategory => {
  const shown = round(celsius, rules.temperature.decimals);
  if (shown > 40) return "hyperthermia";
  if (shown >= 39.1) return "highFever";
  if (shown >= 38.1) return "fever";
  if (shown >= 37.3) return "lowGradeFever";
  if (shown >= 36.1) return "normal";
  if (shown >= 35) return "belowNormal";
  return "hypothermia";
};
