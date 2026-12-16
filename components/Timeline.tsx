"use client";

import { monthLong, monthRange, plural } from "@/lib/format";

type Props = {
  perMonth: { month: string; count: number }[];
  firstMonth: string;
  lastMonth: string;
  selected: string | null;
  onSelect: (month: string | null) => void;
};

/**
 * The memory map: one column per month, from the maker's first failure to the
 * newest month in the data. A taller column means more failed batches that
 * month. Click a column to see that month's records.
 */
export default function Timeline({ perMonth, firstMonth, lastMonth, selected, onSelect }: Props) {
  const counts = new Map(perMonth.map((entry) => [entry.month, entry.count]));
  const months = monthRange(firstMonth, lastMonth);
  const highest = Math.max(1, ...perMonth.map((entry) => entry.count));

  return (
    <div>
      <div className="flex h-28 items-end gap-[2px] border-b border-line" role="group" aria-label="Failed batches per month">
        {months.map((month) => {
          const count = counts.get(month) ?? 0;
          const isSelected = selected === month;
          const height = count ? Math.max(10, Math.round((count / highest) * 100)) : 0;
          return (
            <button
              key={month}
              type="button"
              disabled={!count}
              title={count ? `${monthLong(month)}: ${plural(count, "failed batch", "failed batches")}` : monthLong(month)}
              aria-label={count ? `${monthLong(month)}, ${plural(count, "failed batch", "failed batches")}` : `${monthLong(month)}, none`}
              aria-pressed={isSelected}
              onClick={() => onSelect(isSelected ? null : month)}
              className="group relative flex h-full flex-1 items-end disabled:cursor-default"
            >
              <span
                className={`block w-full rounded-t-sm transition-colors ${
                  isSelected ? "bg-warn-800" : count ? "bg-teal-600 group-hover:bg-teal-800" : ""
                }`}
                style={{ height: `${height}%` }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{monthLong(firstMonth)}</span>
        <span>{monthLong(lastMonth)}</span>
      </div>
    </div>
  );
}
