// Sign-in codes: pure rules, kept apart from the database so they can be tested.

export const CODE_LENGTH = 6;
export const CODE_MINUTES = 15;
/** Wrong codes allowed per email in 15 minutes. After that the code is thrown away. */
export const MAX_WRONG_PER_15_MIN = 5;
/** Wrong codes allowed per email in 24 hours. */
export const MAX_WRONG_PER_DAY = 10;

/** A 6-digit code from a uniform random integer in [0, 1_000_000). */
export function formatCode(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 10 ** CODE_LENGTH) throw new RangeError("code out of range");
  return String(n).padStart(CODE_LENGTH, "0");
}

/** Accepts "123456", "123 456" or "123-456"; returns the 6 digits or null. */
export function cleanCode(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  return digits.length === CODE_LENGTH && /^\d+$/.test(digits) ? digits : null;
}

export type AttemptDecision = "ok" | "wait" | "tomorrow";

export function attemptDecision(wrongLast15Min: number, wrongLastDay: number): AttemptDecision {
  if (wrongLastDay >= MAX_WRONG_PER_DAY) return "tomorrow";
  if (wrongLast15Min >= MAX_WRONG_PER_15_MIN) return "wait";
  return "ok";
}

export const ATTEMPT_MESSAGE: Record<Exclude<AttemptDecision, "ok">, string> = {
  wait: "Too many wrong codes. Ask for a new code in 15 minutes.",
  tomorrow: "Too many wrong codes today. Try again tomorrow.",
};

export const EMAIL_PATTERN = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
