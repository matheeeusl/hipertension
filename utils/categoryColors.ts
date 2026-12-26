import type { BloodPressureCategory, TemperatureCategory } from "./measurementTypes";

/** The text colour of each category. Several share one: always show its name too. */
export const categoryColors: Record<BloodPressureCategory | TemperatureCategory, string> = {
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
