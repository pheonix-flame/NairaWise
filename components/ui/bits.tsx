"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions/result";

export function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "red" | "green" | "amber" }) {
  const color = tone === "red" ? "text-red" : tone === "green" ? "text-green" : tone === "amber" ? "text-amber" : "";
  return (
    <div className="card">
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tabular-nums ${color}`}>{value}</p>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}

export type ChipTone = "red" | "amber" | "green" | "grey" | "accent";

const CHIP: Record<ChipTone, string> = {
  red: "bg-red-soft text-red",
  amber: "bg-amber-soft text-amber",
  green: "bg-green-soft text-green",
  grey: "bg-soft text-muted",
  accent: "bg-soft text-accent",
};

export function Chip({ tone, children }: { tone: ChipTone; children: React.ReactNode }) {
  return <span className={`chip ${CHIP[tone]}`}>{children}</span>;
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-soft font-bold text-accent" aria-hidden>
      {initials || "?"}
    </span>
  );
}

export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const go = (fn: () => Promise<ActionResult>, onOk?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setError(null);
        onOk?.();
      } else setError(res.error);
    });
  return { pending, error, go, setError };
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 grid grid-flow-col gap-1 rounded-card bg-card p-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-ctl font-semibold ${value === o.value ? "bg-soft text-text" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, max, color = "var(--accent)" }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-soft"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
