"use client";

import { useMemo, useEffect, useCallback } from "react";
import { useForm, SubmitHandler, Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAccountReadings } from "@/api/accountReadings";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLocale } from "@/contexts/LocaleContext";
import { NOTES_MAX_LENGTH, toStoredValue } from "@/utils/measurementTypes";
import { notesSchema, valueSchema } from "@/utils/readingSchema";

type WeightFormData = {
  weight: string;
  recordedAt?: string;
  notes?: string;
};

const toLocalDatetimeValue = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const WeightForm = () => {
  const { t } = useLocale();
  const { add, isSaving } = useAccountReadings("weight");

  const WeightSchema = useMemo(
    () =>
      z.object({
        weight: valueSchema(t, "weight"),
        recordedAt: z.string().optional(),
        notes: notesSchema(t),
      }),
    [t]
  );

  const resolver: Resolver<WeightFormData> = useCallback(
    (values, context, options) => zodResolver(WeightSchema)(values, context, options),
    [WeightSchema]
  );

  const {
    register,
    handleSubmit,
    reset,
    trigger,
    formState: { errors },
  } = useForm<WeightFormData>({ resolver });

  useEffect(() => {
    const fieldsWithErrors = Object.keys(errors) as Array<keyof WeightFormData>;
    if (fieldsWithErrors.length) trigger(fieldsWithErrors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  const onSubmit: SubmitHandler<WeightFormData> = async (data) => {
    try {
      const recorded_at = data.recordedAt ? new Date(data.recordedAt).toISOString() : undefined;
      await add({ weight: toStoredValue("weight", data.weight), notes: data.notes, recorded_at });
      toast.success(t.weight.successMessage);
      reset();
    } catch {
      toast.error(t.weight.errorMessage);
    }
  };

  return (
    <Card>
      <CardHeader>
        <h3 className="text-lg font-semibold">{t.weight.title}</h3>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
              <div className="w-32">
                <Label htmlFor="weight">{t.weight.weightLabel}</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  id="weight"
                  placeholder="70.5"
                  className={cn("w-full", errors.weight && "border-destructive")}
                  {...register("weight")}
                />
                {errors.weight && (
                  <p className="text-destructive text-xs mt-1">{errors.weight.message}</p>
                )}
              </div>
              <div className="flex-1 min-w-48">
                <Label htmlFor="recordedAt">{t.weight.recordedAtLabel}</Label>
                <Input
                  type="datetime-local"
                  id="recordedAt"
                  max={toLocalDatetimeValue(new Date())}
                  className="w-full"
                  {...register("recordedAt")}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="notes">{t.weight.notesLabel}</Label>
              <Input
                type="text"
                id="notes"
                maxLength={NOTES_MAX_LENGTH}
                placeholder={t.weight.notesPlaceholder}
                className={cn(errors.notes && "border-destructive")}
                {...register("notes")}
              />
              {errors.notes && (
                <p className="text-destructive text-xs mt-1">{errors.notes.message}</p>
              )}
            </div>
          </div>
          <CardFooter className="mt-4 p-0">
            <Button type="submit" disabled={isSaving}>
              {isSaving ? t.weight.savingButton : t.weight.saveButton}
            </Button>
          </CardFooter>
        </form>
      </CardContent>
    </Card>
  );
};
