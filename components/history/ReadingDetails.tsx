"use client";

import { useState, type RefObject } from "react";
import { toast } from "sonner";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { ReadingDialog } from "@/components/shared/ReadingDialog";
import { TemperatureDialog } from "@/components/temperature/TemperatureDialog";
import { WeightDialog } from "@/components/weight/WeightDialog";
import { useLocale } from "@/contexts/LocaleContext";
import { useFocusReturn } from "@/hooks/useFocusReturn";
import type { Reading } from "@/interfaces/Reading";
import type { MeasurementType } from "@/utils/measurementTypes";

interface Props {
  type: MeasurementType;
  /** Of the type given. */
  reading: Reading;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editable: boolean;
  /** Rejects if the reading may still be there. */
  onDelete: (id: string) => Promise<void> | void;
  /** Gets the focus when the reading has been deleted. */
  afterDelete: RefObject<HTMLElement | null>;
}

/** One reading, opened from the list: its details, editing, and deleting after a question. */
export const ReadingDetails = ({
  type,
  reading,
  open,
  onOpenChange,
  editable,
  onDelete,
  afterDelete,
}: Props) => {
  const { t } = useLocale();
  const [asking, setAsking] = useState(false);
  useFocusReturn(open, afterDelete);
  useFocusReturn(asking);

  const confirm = async () => {
    try {
      await onDelete(reading.id);
      toast.success(t.history.deleteSuccess);
    } catch {
      toast.error(t.history.deleteError);
    }
  };

  const dialog = { open, onOpenChange, onDelete: () => setAsking(true) };
  return (
    <>
      {type === "bloodPressure" && (
        <ReadingDialog
          reading={reading as Reading<"bloodPressure">}
          editable={editable}
          {...dialog}
        />
      )}
      {/* Only accounts have the other types, so these can always be edited. */}
      {type === "weight" && <WeightDialog reading={reading as Reading<"weight">} {...dialog} />}
      {type === "temperature" && (
        <TemperatureDialog reading={reading as Reading<"temperature">} {...dialog} />
      )}
      <DeleteConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        onConfirm={confirm}
        title={t.history.deleteConfirm}
        description={t.history.deleteConfirmDescription}
        cancelLabel={t.history.deleteCancel}
        confirmLabel={t.history.deleteButton}
      />
    </>
  );
};
