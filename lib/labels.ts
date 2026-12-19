import type { FixedKind } from "./plan";

export const FIXED_KIND_LABEL: Record<FixedKind, string> = {
  work: "Going to work",
  food: "Food",
  light: "Light bill",
  utilities: "Other utilities",
};

export const FIXED_KIND_COLOR: Record<FixedKind, string> = {
  work: "var(--seg-work)",
  food: "var(--seg-food)",
  light: "var(--seg-light)",
  utilities: "var(--seg-utilities)",
};

export const EXTRA_KIND_LABEL = {
  bonus: "Bonus",
  medical: "Medical allowance",
  leave: "Leave allowance",
  other: "Other",
} as const;

export const SEGMENT_COLOR = {
  debts: "var(--seg-debts)",
  work: "var(--seg-work)",
  food: "var(--seg-food)",
  light: "var(--seg-light)",
  utilities: "var(--seg-utilities)",
  rent: "var(--seg-rent)",
  ahead: "var(--seg-ahead)",
  lent: "var(--seg-lent)",
  plans: "var(--seg-plans)",
  savings: "var(--seg-savings)",
} as const;
