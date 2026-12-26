"use client";

import { Trash2 } from "lucide-react";
import { BloodPressure } from "@/interfaces/BloodPressure";
import { useReadingPanel } from "@/components/reading/ReadingPanelProvider";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { useLocale } from "@/contexts/LocaleContext";
import { categoryColors } from "@/utils/categoryColors";
import { formatDate } from "@/utils/formatDate";
import { bloodPressureCategory } from "@/utils/measurementTypes";

interface Props {
  reading: BloodPressure;
  dateFormat: string;
  onDelete: (id: string) => void;
}

export const ReadingTableRow = ({ reading, dateFormat, onDelete }: Props) => {
  const { open } = useReadingPanel();
  const { locale, t } = useLocale();

  const category = bloodPressureCategory(reading.systolic_pressure, reading.diastolic_pressure);

  return (
      <TableRow className="cursor-pointer" onClick={() => open("bloodPressure", reading)}>
        <TableCell className="font-medium">{reading.systolic_pressure}</TableCell>
        <TableCell className="font-medium">{reading.diastolic_pressure}</TableCell>
        <TableCell>
          <span className={`text-sm ${categoryColors[category]}`}>{t.history.categories[category]}</span>
        </TableCell>
        <TableCell className="text-sm">
          {formatDate(reading.recorded_at, dateFormat, locale)}
        </TableCell>
        <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
          {reading.notes || "-"}
        </TableCell>
        <TableCell>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => { e.stopPropagation(); onDelete(reading.id); }}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </TableCell>
      </TableRow>
  );
};
