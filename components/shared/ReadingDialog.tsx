"use client";

import { useState, useMemo, useCallback } from "react";
import { useForm, SubmitHandler, Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Pencil, Trash2 } from "lucide-react";
import { BloodPressure } from "@/interfaces/BloodPressure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useLocale } from "@/contexts/LocaleContext";
import { useAccountReadings } from "@/api/accountReadings";
import { categoryColors } from "@/utils/categoryColors";
import { formatDate } from "@/utils/formatDate";
import {
  NOTES_MAX_LENGTH,
  bloodPressureCategory,
  changedValue,
  toFieldText,
} from "@/utils/measurementTypes";
import { notesSchema, valueSchema } from "@/utils/readingSchema";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type EditFormData = {
  systolic_pressure: string;
  diastolic_pressure: string;
  notes?: string;
};

interface Props {
  reading: BloodPressure;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether it is an account reading, which can be edited. */
  editable?: boolean;
  /** Asks to delete the reading. Without it there is no Delete button. */
  onDelete?: () => void;
}

export const ReadingDialog = ({ reading, open, onOpenChange, editable = false, onDelete }: Props) => {
  const [isEditing, setIsEditing] = useState(false);
  const { locale, t } = useLocale();
  const { edit, isSaving } = useAccountReadings("bloodPressure");

  const category = bloodPressureCategory(reading.systolic_pressure, reading.diastolic_pressure);

  const EditSchema = useMemo(
    () =>
      z.object({
        systolic_pressure: valueSchema(t, "systolic_pressure", { stored: reading.systolic_pressure }),
        diastolic_pressure: valueSchema(t, "diastolic_pressure", { stored: reading.diastolic_pressure }),
        notes: notesSchema(t),
      }),
    [t, reading.systolic_pressure, reading.diastolic_pressure],
  );

  const resolver: Resolver<EditFormData> = useCallback(
    (values, context, options) => zodResolver(EditSchema)(values, context, options),
    [EditSchema],
  );

  const { register, handleSubmit, reset, formState: { errors } } = useForm<EditFormData>({ resolver });

  const handleOpenChange = (next: boolean) => {
    if (!next) setIsEditing(false);
    onOpenChange(next);
  };

  const startEditing = () => {
    reset({
      systolic_pressure: toFieldText("systolic_pressure", reading.systolic_pressure),
      diastolic_pressure: toFieldText("diastolic_pressure", reading.diastolic_pressure),
      notes: reading.notes ?? "",
    });
    setIsEditing(true);
  };

  const onSubmit: SubmitHandler<EditFormData> = async (data) => {
    try {
      await edit(reading.id, {
        ...changedValue("systolic_pressure", data.systolic_pressure, reading.systolic_pressure),
        ...changedValue("diastolic_pressure", data.diastolic_pressure, reading.diastolic_pressure),
        notes: data.notes,
      });
      toast.success(t.history.editSuccess);
      setIsEditing(false);
    } catch {
      toast.error(t.history.editError);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        {isEditing ? (
          <>
            <DialogHeader>
              <DialogTitle>{t.history.editTitle}</DialogTitle>
              <DialogDescription asChild>
                <span className="text-sm text-muted-foreground">
                  {formatDate(reading.recorded_at, "MMM dd, yyyy HH:mm", locale)}
                </span>
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
              <div className="flex gap-4">
                <div className="flex-1">
                  <Label htmlFor="edit-systolic">{t.measure.systolicLabel}</Label>
                  <Input
                    id="edit-systolic"
                    type="text"
                    inputMode="numeric"
                    className={cn(errors.systolic_pressure && "border-destructive")}
                    {...register("systolic_pressure")}
                  />
                  {errors.systolic_pressure && (
                    <p className="text-destructive text-xs mt-1">{errors.systolic_pressure.message}</p>
                  )}
                </div>
                <div className="flex-1">
                  <Label htmlFor="edit-diastolic">{t.measure.diastolicLabel}</Label>
                  <Input
                    id="edit-diastolic"
                    type="text"
                    inputMode="numeric"
                    className={cn(errors.diastolic_pressure && "border-destructive")}
                    {...register("diastolic_pressure")}
                  />
                  {errors.diastolic_pressure && (
                    <p className="text-destructive text-xs mt-1">{errors.diastolic_pressure.message}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="edit-notes">{t.measure.notesLabel}</Label>
                <Input
                  id="edit-notes"
                  type="text"
                  maxLength={NOTES_MAX_LENGTH}
                  placeholder={t.measure.notesPlaceholder}
                  className={cn(errors.notes && "border-destructive")}
                  {...register("notes")}
                />
                {errors.notes && (
                  <p className="text-destructive text-xs mt-1">{errors.notes.message}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsEditing(false)} disabled={isSaving}>
                  {t.history.deleteCancel}
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? t.measure.savingButton : t.measure.saveButton}
                </Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between pr-6">
                <span>{reading.systolic_pressure} / {reading.diastolic_pressure} mmHg</span>
                {editable && (
                  <Button variant="outline" size="sm" onClick={startEditing} className="gap-1.5">
                    <Pencil className="h-3.5 w-3.5" />
                    {t.history.editButton}
                  </Button>
                )}
              </DialogTitle>
              <DialogDescription asChild>
                <span className={`text-sm font-medium ${categoryColors[category]}`}>
                  {t.history.categories[category]}
                </span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">{t.history.columns.dateTime}</span>
                <span>{formatDate(reading.recorded_at, "MMM dd, yyyy HH:mm", locale)}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">{t.history.columns.systolic}</span>
                <span className="font-medium">{reading.systolic_pressure} mmHg</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">{t.history.columns.diastolic}</span>
                <span className="font-medium">{reading.diastolic_pressure} mmHg</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">{t.history.columns.notes}</span>
                <p className="text-foreground whitespace-pre-wrap break-words rounded-md bg-muted p-3 min-h-[60px]">
                  {reading.notes || "—"}
                </p>
              </div>
            </div>
            {onDelete && (
              <Button variant="outline" onClick={onDelete} className="text-destructive">
                <Trash2 aria-hidden />
                {t.history.deleteButton}
              </Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
