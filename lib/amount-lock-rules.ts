// Rules for "Hide amounts" that both the browser and the server use.

/** How long amounts stay visible after the PIN is typed. */
export const UNLOCK_MINUTES = 15;
/** After signing in with an email code, a forgotten PIN can be turned off for this long. */
export const PIN_RESET_MINUTES = 15;
export const MAX_WRONG_PINS = 5;
export const WRONG_PIN_WINDOW_MINUTES = 15;
export const PIN_MIN = 4;
export const PIN_MAX = 32;

/** Returns why a new PIN can't be used, or null if it's fine. */
export function pinProblem(pin: string): string | null {
  if (pin.length < PIN_MIN) return `Use at least ${PIN_MIN} characters`;
  if (pin.length > PIN_MAX) return `Use at most ${PIN_MAX} characters`;
  if (/^(.)\1+$/.test(pin)) return "Don't use the same character over and over";
  if ("0123456789".includes(pin) || "9876543210".includes(pin)) return "Don't use numbers in a row like 1234";
  return null;
}

/** Finds money amounts like ₦25,000 or −₦1,500 in text. */
export const AMOUNT_PATTERN = /(?:[−-]\s?)?₦\s?\d[\d,]*(?:\.\d+)?/g;
