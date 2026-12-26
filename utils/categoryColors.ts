import type { BloodPressureCategory, TemperatureCategory } from "./measurementTypes";

/** The text colour of each category. */
export const categoryColors: Record<BloodPressureCategory | TemperatureCategory, string> = {
  crisis: "text-red-900",
  stage2: "text-red-600",
  stage1: "text-orange-600",
  elevated: "text-yellow-600",
  normal: "text-green-600",
  low: "text-blue-600",
  lowSevere: "text-purple-700",
  hyperthermia: "text-red-900",
  highFever: "text-red-600",
  fever: "text-orange-600",
  lowGradeFever: "text-yellow-600",
  belowNormal: "text-blue-600",
  hypothermia: "text-purple-700",
};
