export interface FilterOption<K extends string> {
  key: K;
  label: string;
  count: number;
}

/**
 * A row of toggle buttons that narrows a list to one group. Each pill says
 * how many items it holds, so a person can see the split before choosing.
 */
export function FilterPills<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: FilterOption<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div className="filter-pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          className="filter-pill"
          aria-pressed={option.key === value}
          onClick={() => onChange(option.key)}
        >
          {option.label}
          <span className="filter-pill-count">{option.count}</span>
        </button>
      ))}
    </div>
  );
}
