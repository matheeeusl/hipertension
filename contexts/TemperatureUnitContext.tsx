"use client";

import { createContext, useContext, ReactNode } from "react";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import type { TemperatureUnit } from "@/utils/measurementTypes";

interface TemperatureUnitContextType {
  unit: TemperatureUnit;
  setUnit: (unit: TemperatureUnit) => void;
}

const TemperatureUnitContext = createContext<TemperatureUnitContextType>({
  unit: "C",
  setUnit: () => {},
});

const KEY = "temperatureUnit";

const rememberedUnit = (): TemperatureUnit => {
  try {
    return localStorage.getItem(KEY) === "F" ? "F" : "C";
  } catch {
    return "C";
  }
};

export const TemperatureUnitProvider = ({ children }: { children: ReactNode }) => {
  const [unit = "C", setUnit] = useRememberedChoice(KEY, rememberedUnit);
  return (
    <TemperatureUnitContext.Provider value={{ unit, setUnit }}>
      {children}
    </TemperatureUnitContext.Provider>
  );
};

/** The unit every temperature is shown and typed in, whatever the language. */
export const useTemperatureUnit = () => useContext(TemperatureUnitContext);
