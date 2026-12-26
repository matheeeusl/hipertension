interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  selected: T;
  onSelect: (value: T) => void;
}

export const FilterButtonGroup = <T extends string>({ options, selected, onSelect }: Props<T>) => (
  <div className="flex flex-wrap gap-2">
    {options.map((option) => (
      <button
        key={option.value}
        onClick={() => onSelect(option.value)}
        className={`px-3 py-1 text-xs rounded-md transition-colors ${
          selected === option.value
            ? "bg-primary text-primary-foreground"
            : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);
