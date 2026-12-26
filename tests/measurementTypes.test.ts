import { describe, expect, it } from "vitest";
import {
  changedValue,
  celsiusToFahrenheit,
  toFieldText,
  toStoredValue,
  unitLabel,
  valueLimits,
  valueProblem,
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
