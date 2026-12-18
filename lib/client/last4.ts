const KEY = "nairawise:last4";

export function getLast4(): string | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v && /^\d{4}$/.test(v) ? v : null;
}

export function setLast4(v: string) {
  if (/^\d{4}$/.test(v)) window.localStorage.setItem(KEY, v);
}
