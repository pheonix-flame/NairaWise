"use client";

import { useRouter } from "next/navigation";
import { IconChevronDown } from "@tabler/icons-react";
import { addMonths, monthLabel } from "@/lib/months";

export function MonthPicker({ value, currentMonth }: { value: string; currentMonth: string }) {
  const router = useRouter();
  const months = Array.from({ length: 24 }, (_, i) => addMonths(currentMonth, i - 12));
  if (!months.includes(value)) months.push(value);
  return (
    <label className="relative">
      <span className="sr-only">Month</span>
      <select
        value={value}
        onChange={(e) => router.push(e.target.value === currentMonth ? "/" : `/?m=${e.target.value}`)}
        className="min-h-11 appearance-none rounded-full bg-card py-2 pr-9 pl-4 font-bold text-text outline-none focus:ring-2 focus:ring-accent"
      >
        {months.sort().map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </select>
      <IconChevronDown size={16} stroke={2} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2" aria-hidden />
    </label>
  );
}
