import { useLocale } from "@/contexts/LocaleContext";
import type { MeasurementType } from "@/utils/measurementTypes";

interface Props {
  options: { type: MeasurementType; isChosen: boolean; isEmpty: boolean }[];
  onToggle: (type: MeasurementType) => void;
}

/** Any number of measurement types. One without readings can't be chosen, and says why. */
export const TypeChoice = ({ options, onToggle }: Props) => {
  const { t } = useLocale();
  return (
    <fieldset className="flex flex-wrap gap-x-5">
      <legend className="sr-only">{t.compare.types}</legend>
      {options.map(({ type, isChosen, isEmpty }) => (
        <label
          key={type}
          className="flex min-h-11 cursor-pointer items-center gap-2 text-sm has-[:disabled]:cursor-default has-[:disabled]:text-muted-foreground"
        >
          <input
            type="checkbox"
            checked={isChosen && !isEmpty}
            disabled={isEmpty}
            onChange={() => onToggle(type)}
            className="size-5 accent-primary"
          />
          <span>
            {t.measurementTypes[type]}
            {isEmpty && ` (${t.compare.noReadingsYet})`}
          </span>
        </label>
      ))}
    </fieldset>
  );
};
