import type { MeasurementType } from "./measurementTypes";

/** The address of each measurement type's page. */
export const typePages: Record<MeasurementType, string> = {
  bloodPressure: "/pressure",
  weight: "/weight",
  temperature: "/temperature",
};

/** The type whose page is at an address, if it is one of those. */
export const typeOfPage = (path: string): MeasurementType | undefined =>
  (Object.keys(typePages) as MeasurementType[]).find((type) => typePages[type] === path);
