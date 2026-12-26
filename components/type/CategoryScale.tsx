"use client";

import { categoryName } from "@/components/shared/CategoryLabel";
import { useLocale } from "@/contexts/LocaleContext";
import { useTemperatureUnit } from "@/contexts/TemperatureUnitContext";
import { cn } from "@/lib/utils";
import { categoryColors } from "@/utils/categoryColors";
import { categoryScale, toFieldText, type ScaleField } from "@/utils/measurementTypes";

interface Props {
  field: ScaleField;
  /** What the scale measures, such as "Systolic". */
  name: string;
  /** The stored value to point at. */
  value: number;
}

/** Where one value falls between the categories. In words: where the next category starts. */
export const CategoryScale = ({ field, name, value }: Props) => {
  const { t } = useLocale();
  const { unit } = useTemperatureUnit();
  const { min, max, steps } = categoryScale(field, unit);
  // The number people see, so that the pointer agrees with it.
  const shown = Number(toFieldText(field, value, unit));
  const position = (at: number) =>
    `${(Math.min(Math.max((at - min) / (max - min), 0), 1) * 100).toFixed(2)}%`;
  const next = steps.find(({ from }) => from > shown) ?? steps[steps.length - 1];

  return (
    <div>
      <p className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span>{name}</span>{" "}
        <span className="text-muted-foreground">
          {t.latest.startsAt(categoryName(next.category, t), String(next.from))}
        </span>
      </p>
      <div aria-hidden>
        <div className="relative h-3">
          <span
            className="absolute bottom-0.5 -translate-x-1/2 border-x-[7px] border-t-[9px] border-x-transparent border-t-foreground forced-colors:hidden"
            style={{ left: position(shown) }}
          />
          <span
            className="absolute bottom-0 hidden -translate-x-1/2 text-xs leading-none forced-colors:inline"
            style={{ left: position(shown) }}
          >
            ▼
          </span>
        </div>
        <div className="relative h-3 overflow-hidden rounded-full">
          {steps.map(({ category, from }, index) => (
            <div
              key={category}
              className={cn(
                "absolute inset-y-0 border-l-2 border-background bg-current first:border-l-0",
                categoryColors[category],
              )}
              style={{
                left: position(from),
                right: `calc(100% - ${position(steps[index + 1]?.from ?? max)})`,
              }}
            />
          ))}
        </div>
        <div className="relative mt-0.5 h-4 text-[min(0.6875rem,3.2vw)] tabular-nums text-muted-foreground">
          {steps.slice(1).map(({ from }) => (
            <span key={from} className="absolute -translate-x-1/2" style={{ left: position(from) }}>
              {from}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
