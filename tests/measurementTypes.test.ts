import { describe, expect, it } from "vitest";
import {
  bloodPressureCategory,
  categoryScale,
  changedValue,
  celsiusToFahrenheit,
  gapLength,
  temperatureCategory,
  toDifferenceText,
  toFieldText,
  toStoredValue,
  unitLabel,
  valueLimits,
  valueProblem,
  type BloodPressureCategory,
  type TemperatureUnit,
  type ValueField,
} from "@/utils/measurementTypes";

describe("accepted values", () => {
  it.each<[ValueField, TemperatureUnit, string[]]>([
    ["systolic_pressure", "C", ["70", "120", "300"]],
    ["diastolic_pressure", "C", ["40", "80", "200"]],
    ["weight", "C", ["20", "20.00", "70.5", "70,5", "70.55", "70,55", "300"]],
    ["temperature", "C", ["34", "34.0", "37.3", "37,3", "42"]],
    ["temperature", "F", ["93.2", "98.6", "98,6", "100", "107.6"]],
  ])("%s (%s)", (field, unit, texts) => {
    for (const text of texts) {
      expect([text, valueProblem(field, text, unit)]).toEqual([text, undefined]);
    }
  });

  it.each<[ValueField, TemperatureUnit, string[]]>([
    ["systolic_pressure", "C", ["69", "301", "0", "1200"]],
    ["diastolic_pressure", "C", ["39", "201"]],
    ["weight", "C", ["19.99", "300.01", "300,01"]],
    ["temperature", "C", ["33.9", "42.1", "42,5", "98.6"]],
    ["temperature", "F", ["93.1", "107.7", "37"]],
  ])("%s (%s) out of range", (field, unit, texts) => {
    for (const text of texts) {
      expect([text, valueProblem(field, text, unit)]).toEqual([text, "range"]);
    }
  });

  it.each<[ValueField, TemperatureUnit, string[]]>([
    ["systolic_pressure", "C", ["", "abc", "120.5", "120,0", "-120", "1e2"]],
    ["diastolic_pressure", "C", ["", "80.5"]],
    ["weight", "C", ["", "70.555", "70.", "1.070,5", "70 5"]],
    ["temperature", "C", ["", "37.28", "37,28", "37.3.1"]],
    ["temperature", "F", ["", "98.65"]],
  ])("%s (%s) not a number with the right decimals", (field, unit, texts) => {
    for (const text of texts) {
      expect([text, valueProblem(field, text, unit)]).toEqual([text, "number"]);
    }
  });

  it("gives the limits in the unit being typed", () => {
    expect(valueLimits("systolic_pressure")).toEqual({ min: 70, max: 300, decimals: 0 });
    expect(valueLimits("temperature", "C")).toEqual({ min: 34, max: 42, decimals: 1 });
    expect(valueLimits("temperature", "F")).toEqual({ min: 93.2, max: 107.6, decimals: 1 });
  });
});

describe("stored values", () => {
  it("reads a comma like a dot", () => {
    expect(toStoredValue("weight", "70,55")).toBe(70.55);
    expect(toStoredValue("temperature", "37,3")).toBe(37.3);
  });

  it("stores temperatures in °C", () => {
    expect(toStoredValue("temperature", "98.6", "F")).toBe(37);
    expect(toStoredValue("temperature", "93.2", "F")).toBe(34);
    expect(toStoredValue("temperature", "107.6", "F")).toBe(42);
    expect(celsiusToFahrenheit(37)).toBe(98.6);
  });

  it("shows every accepted °F entry again after storing it with two decimals", () => {
    for (let tenths = 932; tenths <= 1076; tenths++) {
      const typed = `${Math.floor(tenths / 10)}.${tenths % 10}`;
      const column = Number(toStoredValue("temperature", typed, "F").toFixed(2));
      expect(toFieldText("temperature", column, "F")).toBe(typed);
    }
  });
});

describe("shown values", () => {
  it("names the unit", () => {
    expect(unitLabel("systolic_pressure")).toBe("mmHg");
    expect(unitLabel("weight")).toBe("kg");
    expect(unitLabel("temperature")).toBe("°C");
    expect(unitLabel("temperature", "F")).toBe("°F");
  });

  it("shows each type with its own decimals", () => {
    expect(toFieldText("systolic_pressure", 120)).toBe("120");
    expect(toFieldText("weight", 70.5)).toBe("70.50");
    expect(toFieldText("temperature", 37)).toBe("37.0");
    expect(toFieldText("temperature", 37.28)).toBe("37.3");
    expect(toFieldText("temperature", 37.28, "F")).toBe("99.1");
  });

  it("rounds a half up, however the number is held in memory", () => {
    expect(toFieldText("temperature", 37.25)).toBe("37.3");
    expect(toFieldText("temperature", 38.05)).toBe("38.1");
    expect(toFieldText("temperature", 37.15)).toBe("37.2");
  });
});

describe("edited values", () => {
  it("saves nothing when the value is as the form showed it", () => {
    expect(changedValue("temperature", "37.3", 37.28)).toEqual({});
    expect(changedValue("temperature", "37,3", 37.28)).toEqual({});
    expect(changedValue("temperature", "99.1", 37.28, "F")).toEqual({});
    expect(changedValue("weight", "70.5", 70.5)).toEqual({});
  });

  it("saves a value that was changed", () => {
    expect(changedValue("temperature", "37.2", 37.28)).toEqual({ temperature: 37.2 });
    expect(changedValue("temperature", "98.6", 37.28, "F")).toEqual({ temperature: 37 });
    expect(changedValue("systolic_pressure", "121", 120)).toEqual({ systolic_pressure: 121 });
  });

  it("accepts an old out-of-range value only while it is left alone", () => {
    expect(valueProblem("temperature", "42.4", "C", 42.4)).toBeUndefined();
    expect(valueProblem("temperature", "42.3", "C", 42.4)).toBe("range");
    expect(valueProblem("temperature", "", "C", 42.4)).toBe("number");
  });
});

describe("blood pressure categories", () => {
  type Example = [systolic: number, diastolic: number, category: BloodPressureCategory];

  it.each<[string, Example, Example]>([
    ["crisis starts above 180 systolic", [180, 70, "stage2"], [181, 70, "crisis"]],
    ["crisis starts above 120 diastolic", [110, 120, "stage2"], [110, 121, "crisis"]],
    ["stage 2 starts at 140 systolic", [139, 70, "stage1"], [140, 70, "stage2"]],
    ["stage 2 starts at 90 diastolic", [110, 89, "stage1"], [110, 90, "stage2"]],
    ["stage 1 starts at 130 systolic", [129, 70, "elevated"], [130, 70, "stage1"]],
    ["stage 1 starts at 80 diastolic", [110, 79, "normal"], [110, 80, "stage1"]],
    ["elevated starts at 120 systolic", [119, 70, "normal"], [120, 70, "elevated"]],
    ["elevated needs a diastolic below 80", [125, 79, "elevated"], [125, 80, "stage1"]],
    ["low (severe) is below 80 systolic", [79, 70, "lowSevere"], [80, 70, "low"]],
    ["low (severe) is below 50 diastolic", [110, 49, "lowSevere"], [110, 50, "low"]],
    ["low is below 90 systolic", [89, 70, "low"], [90, 70, "normal"]],
    ["low is below 60 diastolic", [110, 59, "low"], [110, 60, "normal"]],
  ])("%s", (_, ...readings) => {
    for (const [systolic, diastolic, category] of readings) {
      expect([systolic, diastolic, bloodPressureCategory(systolic, diastolic)]).toEqual([
        systolic,
        diastolic,
        category,
      ]);
    }
  });

  it.each([
    [150, 45, "stage2"],
    [180, 120, "stage2"],
    [181, 80, "crisis"],
    [181, 45, "crisis"],
    [75, 121, "crisis"],
    [75, 95, "stage2"],
    [135, 45, "stage1"],
    [75, 85, "stage1"],
    [125, 45, "elevated"],
  ])("a high value wins over a low one: %i/%i is %s", (systolic, diastolic, category) => {
    expect(bloodPressureCategory(systolic, diastolic)).toBe(category);
  });
});

describe("temperature categories", () => {
  it.each([
    [34.9, "hypothermia", 35, "belowNormal"],
    [36, "belowNormal", 36.1, "normal"],
    [37.2, "normal", 37.3, "lowGradeFever"],
    [38, "lowGradeFever", 38.1, "fever"],
    [39, "fever", 39.1, "highFever"],
    [40, "highFever", 40.1, "hyperthermia"],
  ])("%d °C is %s and %d °C is %s", (below, lower, above, higher) => {
    expect(temperatureCategory(below)).toBe(lower);
    expect(temperatureCategory(above)).toBe(higher);
  });

  it.each([
    [37.28, "lowGradeFever"],
    [37.25, "lowGradeFever"],
    [37.24, "normal"],
    [34.95, "belowNormal"],
    [34.94, "hypothermia"],
    [38.05, "fever"],
    [38.04, "lowGradeFever"],
    [40.05, "hyperthermia"],
    [40.04, "highFever"],
  ])("follows the value as shown: %d °C is %s", (celsius, category) => {
    expect(temperatureCategory(celsius)).toBe(category);
  });
});

describe("scales of categories", () => {
  const steps = (...args: Parameters<typeof categoryScale>) =>
    categoryScale(...args).steps.map(({ category, from }) => [category, from]);

  it("start each blood pressure category at its first value", () => {
    expect(steps("systolic_pressure")).toEqual([
      ["lowSevere", 70],
      ["low", 80],
      ["normal", 90],
      ["elevated", 120],
      ["stage1", 130],
      ["stage2", 140],
      ["crisis", 181],
    ]);
    expect(steps("diastolic_pressure")).toEqual([
      ["lowSevere", 40],
      ["low", 50],
      ["normal", 60],
      ["stage1", 80],
      ["stage2", 90],
      ["crisis", 121],
    ]);
  });

  it("start each temperature category at its first value in the chosen unit", () => {
    expect(steps("temperature", "C")).toEqual([
      ["hypothermia", 34],
      ["belowNormal", 35],
      ["normal", 36.1],
      ["lowGradeFever", 37.3],
      ["fever", 38.1],
      ["highFever", 39.1],
      ["hyperthermia", 40.1],
    ]);
    // 100.5 °F is stored as 38.06 °C, which is shown as 38.1 °C: a fever.
    expect(steps("temperature", "F")).toEqual([
      ["hypothermia", 93.2],
      ["belowNormal", 95],
      ["normal", 96.9],
      ["lowGradeFever", 99.1],
      ["fever", 100.5],
      ["highFever", 102.3],
      ["hyperthermia", 104.1],
    ]);
  });
});

describe("differences between values", () => {
  it.each<[ValueField, number, TemperatureUnit, string]>([
    ["systolic_pressure", 5.5, "C", "6"],
    ["weight", 1.255, "C", "1.26"],
    ["temperature", 1, "C", "1.0"],
    // Without the 32 that only applies to a temperature itself.
    ["temperature", 1, "F", "1.8"],
  ])("%s %d (%s) is shown as %s", (field, difference, unit, text) => {
    expect(toDifferenceText(field, difference, unit)).toBe(text);
  });
});

it("a gap is 2 whole days for blood pressure and 7 for the others", () => {
  expect(gapLength).toEqual({ bloodPressure: 2, weight: 7, temperature: 7 });
});
