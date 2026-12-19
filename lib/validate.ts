import { isDay, isMonth } from "./months";
import { toKobo } from "./money";

export class InvalidInput extends Error {}

export type Raw = Record<string, unknown>;

export function text(raw: Raw, key: string, label: string, max = 80): string {
  const v = typeof raw[key] === "string" ? (raw[key] as string).trim() : "";
  if (!v) throw new InvalidInput(`Fill in ${label} first`);
  if (v.length > max) throw new InvalidInput(`${label} is too long`);
  return v;
}

export function optText(raw: Raw, key: string, max = 200): string | null {
  const v = typeof raw[key] === "string" ? (raw[key] as string).trim() : "";
  if (v.length > max) throw new InvalidInput("That note is too long");
  return v || null;
}

export function money(raw: Raw, key: string, label: string, { allowZero = false } = {}): number {
  const v = raw[key];
  if (v === undefined || v === null || v === "") throw new InvalidInput(`Fill in ${label} first`);
  const k = toKobo(v as string);
  if (k === null) throw new InvalidInput(`${label} should be a number like 25000`);
  if (k > 100_000_000_000_00) throw new InvalidInput(`${label} is too big`);
  if (!allowZero && k <= 0) throw new InvalidInput(`${label} should be more than ₦0`);
  return k;
}

export function optMoney(raw: Raw, key: string, label: string): number | null {
  const v = raw[key];
  if (v === undefined || v === null || v === "") return null;
  return money(raw, key, label, { allowZero: true });
}

export function month(raw: Raw, key: string, label: string): string {
  const v = raw[key];
  if (!v) throw new InvalidInput(`Fill in ${label} first`);
  if (!isMonth(v)) throw new InvalidInput(`${label} should be a month`);
  return v;
}

export function optMonth(raw: Raw, key: string, label: string): string | null {
  return raw[key] ? month(raw, key, label) : null;
}

export function day(raw: Raw, key: string, label: string): string {
  const v = raw[key];
  if (!v) throw new InvalidInput(`Fill in ${label} first`);
  if (!isDay(v)) throw new InvalidInput(`${label} should be a date`);
  return v;
}

export function optDay(raw: Raw, key: string, label: string): string | null {
  return raw[key] ? day(raw, key, label) : null;
}

export function int(raw: Raw, key: string, label: string, min: number, max: number): number {
  const v = raw[key];
  if (v === undefined || v === null || v === "") throw new InvalidInput(`Fill in ${label} first`);
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new InvalidInput(`${label} should be between ${min} and ${max}`);
  return n;
}

export function optInt(raw: Raw, key: string, label: string, min: number, max: number): number | null {
  const v = raw[key];
  if (v === undefined || v === null || v === "") return null;
  return int(raw, key, label, min, max);
}

export function bool(raw: Raw, key: string): boolean {
  const v = raw[key];
  return v === true || v === "true" || v === "on" || v === "1";
}

export function oneOf<T extends string>(raw: Raw, key: string, label: string, options: readonly T[]): T {
  const v = raw[key];
  if (typeof v !== "string" || !options.includes(v as T)) throw new InvalidInput(`Choose ${label}`);
  return v as T;
}

export function uuid(raw: Raw, key = "id"): string {
  const v = raw[key];
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/i.test(v)) throw new InvalidInput("Something went wrong. Refresh and try again.");
  return v;
}
