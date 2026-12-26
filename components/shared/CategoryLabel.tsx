"use client";

import { ArrowDownCircle, CircleAlert, CircleCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";
import { cn } from "@/lib/utils";
import type { Translations } from "@/locales/en";
import { categoryColors } from "@/utils/categoryColors";
import type { Category } from "@/utils/measurementTypes";

const icons: Record<Category, LucideIcon> = {
  crisis: TriangleAlert,
  stage2: TriangleAlert,
  stage1: CircleAlert,
  elevated: CircleAlert,
  normal: CircleCheck,
  low: ArrowDownCircle,
  lowSevere: ArrowDownCircle,
  hyperthermia: TriangleAlert,
  highFever: TriangleAlert,
  fever: TriangleAlert,
  lowGradeFever: CircleAlert,
  belowNormal: ArrowDownCircle,
  hypothermia: ArrowDownCircle,
};

/** "Normal" is the only category that both types have, and it is the same word. */
export const categoryName = (category: Category, t: Translations): string =>
  ({ ...t.temperature.categories, ...t.history.categories })[category];

/** A category in its colour, with its name and an icon so that colour is never the only sign. */
export const CategoryLabel = ({ category, className }: { category: Category; className?: string }) => {
  const { t } = useLocale();
  const Icon = icons[category];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium [overflow-wrap:anywhere]",
        categoryColors[category],
        className,
      )}
    >
      <Icon className="size-[1.1em] shrink-0" aria-hidden />
      {categoryName(category, t)}
    </span>
  );
};
