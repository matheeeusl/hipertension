import * as z from "zod";
import type { Translations } from "@/locales/en";
import {
  NOTES_MAX_LENGTH,
  unitLabel,
  valueLimits,
  valueProblem,
  type TemperatureUnit,
  type ValueField,
} from "./measurementTypes";

/** Form check for a typed value. Pass the stored value when editing a reading. */
export const valueSchema = (
  t: Translations,
  field: ValueField,
  { unit = "C", stored }: { unit?: TemperatureUnit; stored?: number } = {},
) =>
  z.string().superRefine((text, context) => {
    const problem = valueProblem(field, text, unit, stored);
    if (!problem) return;

    const name = t.validation.names[field];
    const { min, max, decimals } = valueLimits(field, unit);
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        problem === "number"
          ? t.validation.number(name, decimals)
          : t.validation.range(name, min, max, unitLabel(field, unit)),
    });
  });

export const notesSchema = (t: Translations) =>
  z.string().max(NOTES_MAX_LENGTH, t.validation.notesMax(NOTES_MAX_LENGTH)).optional();
