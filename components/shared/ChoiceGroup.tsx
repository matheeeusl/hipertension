"use client";

import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

interface Props<T extends string> {
  /** The question, for screen readers. Show it beside the group too if it isn't obvious. */
  label: string;
  /** `lang` is for a label in another language than the page. */
  options: { value: T; label: string; lang?: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

const never = () => () => {};

/**
 * One answer out of a few, side by side. Real radio buttons: Tab reaches the
 * group and the arrow keys change the answer. The published page shows no answer
 * as chosen, because it can't know what is remembered on the device. Goes on in
 * another row where large text leaves too little room.
 */
export const ChoiceGroup = <T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: Props<T>) => {
  const name = useId();
  const isKnown = useSyncExternalStore(never, () => true, () => false);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("inline-flex max-w-full flex-wrap rounded-lg border border-input p-0.5", className)}
    >
      {options.map((option) => (
        <label
          key={option.value}
          lang={option.lang}
          className="relative flex min-h-11 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium outline-2 outline-offset-2 outline-ring hover:bg-secondary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline forced-colors:has-[:checked]:bg-[Highlight] forced-colors:has-[:checked]:text-[HighlightText] forced-colors:has-[:checked]:[forced-color-adjust:none]"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={isKnown && value === option.value}
            onChange={() => onChange(option.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {option.label}
        </label>
      ))}
    </div>
  );
};
