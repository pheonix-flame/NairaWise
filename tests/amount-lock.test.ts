import { describe, expect, it } from "vitest";
import { AMOUNT_PATTERN, pinProblem, UNLOCK_MINUTES } from "@/lib/amount-lock-rules";
import { hashPin, makeUnlock, unlockExpiry, verifyPin } from "@/lib/amount-pin";
import { naira } from "@/lib/money";

const SECRET = "test-secret";

describe("hide amounts PIN", () => {
  it("rejects weak PINs", () => {
    expect(pinProblem("12")).toMatch(/at least/);
    expect(pinProblem("1111")).toMatch(/same character/);
    expect(pinProblem("1234")).toMatch(/in a row/);
    expect(pinProblem("4321")).toMatch(/in a row/);
    expect(pinProblem("x".repeat(40))).toMatch(/at most/);
    expect(pinProblem("2580")).toBeNull();
    expect(pinProblem("mango tree")).toBeNull();
  });

  it("stores a salted hash, not the PIN", () => {
    const a = hashPin("2580");
    const b = hashPin("2580");
    expect(a).not.toContain("2580");
    expect(a).not.toBe(b);
    expect(verifyPin("2580", a)).toBe(true);
    expect(verifyPin("2581", a)).toBe(false);
    expect(verifyPin("2580", null)).toBe(false);
    expect(verifyPin("2580", "plain")).toBe(false);
  });
});

describe("unlock cookie", () => {
  const now = Date.UTC(2026, 11, 19, 12);

  it("works for the same user until it runs out", () => {
    const { value, exp } = makeUnlock(SECRET, "u1", now);
    expect(exp).toBe(now / 1000 + UNLOCK_MINUTES * 60);
    expect(unlockExpiry(SECRET, value, "u1", now)).toBe(exp);
    expect(unlockExpiry(SECRET, value, "u1", exp * 1000)).toBe(0);
  });

  it("can't be moved to another user, forged or stretched", () => {
    const { value, exp } = makeUnlock(SECRET, "u1", now);
    expect(unlockExpiry(SECRET, value, "u2", now)).toBe(0);
    expect(unlockExpiry("other-secret", value, "u1", now)).toBe(0);
    const mac = value.split(".")[1];
    expect(unlockExpiry(SECRET, `${exp + 3600}.${mac}`, "u1", now)).toBe(0);
    expect(unlockExpiry(SECRET, undefined, "u1", now)).toBe(0);
    expect(unlockExpiry(SECRET, "garbage", "u1", now)).toBe(0);
  });
});

describe("finding amounts in text", () => {
  it("matches amounts the app writes", () => {
    const text = `Safe to spend ${naira(0)} of ${naira(20_102_300)}. January is ${naira(-79_182_700)} short.`;
    expect(text.match(AMOUNT_PATTERN)).toEqual(["₦0", "₦201,023", "−₦791,827"]);
    expect("No money words here, 50%".match(AMOUNT_PATTERN)).toBeNull();
  });
});
