/**
 * The rules of each measurement type: limits, decimals, units, conversions,
 * categories and colours.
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

/**
 * A difference between two stored values as shown to a person, without a sign.
 * Not `toFieldText`: 1 °C more is 1.8 °F more, not 33.8.
 */
export const toDifferenceText = (
  field: ValueField,
  difference: number,
  unit: TemperatureUnit = "C",
): string => {
  const { decimals } = rules[field];
  const size = Math.abs(isFahrenheit(field, unit) ? (difference * 9) / 5 : difference);
  // Cuts off what is left over from calculating with binary fractions.
  return round(Number(size.toFixed(6)), decimals).toFixed(decimals);
};

/** The values of each type in the order they are shown. The first one stands for the type in comparisons. */
export const valueFields: Record<MeasurementType, readonly [ValueField, ...ValueField[]]> = {
  bloodPressure: ["systolic_pressure", "diastolic_pressure"],
  weight: ["weight"],
  temperature: ["temperature"],
};

/** The values of a reading of some type. */
export type ReadingValues = { [T in MeasurementType]: ValuesOf<T> }[MeasurementType];

/** One value of a reading of the type that `field` belongs to. */
export const valueOf = (reading: ReadingValues, field: ValueField): number =>
  (reading as Record<ValueField, number>)[field];

/** All values of a reading as shown, without the unit, such as "118/76". */
export const valueText = (
  type: MeasurementType,
  reading: ReadingValues,
  unit: TemperatureUnit = "C",
): string =>
  valueFields[type].map((field) => toFieldText(field, valueOf(reading, field), unit)).join("/");

/** The unit that goes with `valueText`. */
export const typeUnit = (type: MeasurementType, unit: TemperatureUnit = "C"): string =>
  unitLabel(valueFields[type][0], unit);

/** The fewest whole days without a reading, between two readings, that are pointed out. */
export const gapLength: Record<MeasurementType, number> = {
  bloodPressure: 2,
  weight: 7,
  temperature: 7,
};

/** Names a category in no particular language: the words are in the locales. */
export type BloodPressureCategory =
  | "crisis"
  | "stage2"
  | "stage1"
  | "elevated"
  | "lowSevere"
  | "low"
  | "normal";

export type TemperatureCategory =
  | "hyperthermia"
  | "highFever"
  | "fever"
  | "lowGradeFever"
  | "normal"
  | "belowNormal"
  | "hypothermia";

export type Category = BloodPressureCategory | TemperatureCategory;

/** Where each category starts, lowest first: the first value, as shown in °C, that has it. */
type Limits<C extends Category> = readonly (readonly [category: C, from: number])[];

/** Follows the ACC/AHA guideline, except the two low categories, which are the app's own. */
const systolicLimits: Limits<BloodPressureCategory> = [
  ["lowSevere", -Infinity],
  ["low", 80],
  ["normal", 90],
  ["elevated", 120],
  ["stage1", 130],
  ["stage2", 140],
  ["crisis", 181],
];

const diastolicLimits: Limits<BloodPressureCategory> = [
  ["lowSevere", -Infinity],
  ["low", 50],
  ["normal", 60],
  ["stage1", 80],
  ["stage2", 90],
  ["crisis", 121],
];

const temperatureLimits: Limits<TemperatureCategory> = [
  ["hypothermia", -Infinity],
  ["belowNormal", 35],
  ["normal", 36.1],
  ["lowGradeFever", 37.3],
  ["fever", 38.1],
  ["highFever", 39.1],
  ["hyperthermia", 40.1],
];

const categoryAt = <C extends Category>(limits: Limits<C>, value: number): C =>
  [...limits].reverse().find(([, from]) => value >= from)![0];

/** Which category a blood pressure has if its two values have different ones. High wins over low. */
const bloodPressurePriority: readonly BloodPressureCategory[] = [
  "crisis",
  "stage2",
  "stage1",
  "elevated",
  "lowSevere",
  "low",
  "normal",
];

export const bloodPressureCategory = (
  systolic: number,
  diastolic: number,
): BloodPressureCategory => {
  const found = [categoryAt(systolicLimits, systolic), categoryAt(diastolicLimits, diastolic)];
  return bloodPressurePriority.find((category) => found.includes(category))!;
};

/** Uses the °C value as shown, with one decimal, so the category never disagrees with the number. */
export const temperatureCategory = (celsius: number): TemperatureCategory =>
  categoryAt(temperatureLimits, round(celsius, rules.temperature.decimals));

/** The category of a reading of any type. Weight has none. */
export const categoryOf = (type: MeasurementType, reading: ReadingValues): Category | undefined => {
  if (type === "weight") return undefined;
  return type === "temperature"
    ? temperatureCategory(valueOf(reading, "temperature"))
    : bloodPressureCategory(
        valueOf(reading, "systolic_pressure"),
        valueOf(reading, "diastolic_pressure"),
      );
};

/** The lowest °F entry that is shown as at least this many °C. */
const firstFahrenheit = (celsius: number): number => {
  const { decimals } = rules.temperature;
  let first = celsiusToFahrenheit(celsius);
  for (;;) {
    const lower = round(first - 0.1, decimals);
    if (round(fahrenheitToCelsius(lower), decimals) < celsius) return first;
    first = lower;
  }
};

export type ScaleField = Exclude<ValueField, "weight">;

/** The ends of each scale in °C and mmHg. Values beyond them belong at the end. */
const scales: Record<ScaleField, { min: number; max: number; limits: Limits<Category> }> = {
  systolic_pressure: { min: 70, max: 200, limits: systolicLimits },
  diastolic_pressure: { min: 40, max: 130, limits: diastolicLimits },
  temperature: { min: 34, max: 42, limits: temperatureLimits },
};

export interface CategoryScale {
  min: number;
  max: number;
  /** Lowest first. Each category goes up to where the next one starts. */
  steps: { category: Category; from: number }[];
}

/** The categories one value goes through from low to high, with numbers as shown in the chosen unit. */
export const categoryScale = (field: ScaleField, unit: TemperatureUnit = "C"): CategoryScale => {
  const { min, max, limits } = scales[field];
  const inFahrenheit = isFahrenheit(field, unit);
  const start = inFahrenheit ? celsiusToFahrenheit(min) : min;
  return {
    min: start,
    max: inFahrenheit ? celsiusToFahrenheit(max) : max,
    steps: limits.map(([category, from], index) => ({
      category,
      from: index === 0 ? start : inFahrenheit ? firstFahrenheit(from) : from,
    })),
  };
};

/** The text colour of each category. Several share one: always show its name too. */
export const categoryColors: Record<Category, string> = {
  crisis: "text-critical",
  stage2: "text-critical",
  stage1: "text-serious",
  elevated: "text-warning",
  normal: "text-good",
  low: "text-cool",
  lowSevere: "text-cool",
  hyperthermia: "text-critical",
  highFever: "text-critical",
  fever: "text-serious",
  lowGradeFever: "text-warning",
  belowNormal: "text-cool",
  hypothermia: "text-cool",
};

/** The colours of a chart: one for each value's line, and what is around them. */
export interface ChartColors {
  lines: Record<ValueField, string>;
  /** What the chart is drawn on. */
  surface: string;
  text: string;
  grid: string;
}

/** Follows the theme in app/globals.css. Text takes the colour around it, which also works with forced colours. */
export const screenColors: ChartColors = {
  lines: {
    systolic_pressure: "hsl(var(--chart-1))",
    diastolic_pressure: "hsl(var(--chart-2))",
    weight: "hsl(var(--chart-3))",
    temperature: "hsl(var(--chart-4))",
  },
  surface: "hsl(var(--card))",
  text: "currentColor",
  grid: "hsl(var(--border))",
};

/**
 * On white paper, whatever the theme. Written out, because page styles don't reach
 * an exported picture: the lines are the light theme's --chart-1 to 4 in app/globals.css.
 */
export const paperColors: ChartColors = {
  lines: {
    systolic_pressure: "hsl(214, 72%, 43.1%)",
    diastolic_pressure: "hsl(17, 76%, 42.7%)",
    weight: "hsl(167, 100%, 24.5%)",
    temperature: "hsl(40, 100%, 28%)",
  },
  surface: "#fff",
  text: "#333",
  grid: "#ccc",
};
