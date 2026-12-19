import { describe, expect, it } from "vitest";
import { attemptDecision, cleanCode, EMAIL_PATTERN, formatCode, MAX_WRONG_PER_15_MIN, MAX_WRONG_PER_DAY } from "@/lib/otp-rules";
import { makeProof, proofIsValid } from "@/lib/otp-proof";
import { isAllowedEndpoint, parseSubscription, pushFromDigest } from "@/lib/push-rules";
import { renderEmail } from "@/lib/mail";

describe("sign-in codes", () => {
  it("formats codes as 6 digits", () => {
    expect(formatCode(0)).toBe("000000");
    expect(formatCode(42)).toBe("000042");
    expect(formatCode(999_999)).toBe("999999");
    expect(() => formatCode(1_000_000)).toThrow();
    expect(() => formatCode(1.5)).toThrow();
  });

  it("accepts codes typed with spaces or a dash", () => {
    expect(cleanCode("123456")).toBe("123456");
    expect(cleanCode(" 123 456 ")).toBe("123456");
    expect(cleanCode("123-456")).toBe("123456");
    expect(cleanCode("12345")).toBeNull();
    expect(cleanCode("1234567")).toBeNull();
    expect(cleanCode("12a456")).toBeNull();
  });

  it("limits wrong codes per 15 minutes and per day", () => {
    expect(attemptDecision(0, 0)).toBe("ok");
    expect(attemptDecision(MAX_WRONG_PER_15_MIN - 1, 4)).toBe("ok");
    expect(attemptDecision(MAX_WRONG_PER_15_MIN, 5)).toBe("wait");
    expect(attemptDecision(0, MAX_WRONG_PER_DAY)).toBe("tomorrow");
    expect(attemptDecision(MAX_WRONG_PER_15_MIN, MAX_WRONG_PER_DAY)).toBe("tomorrow");
  });

  it("rejects emails with commas (Auth.js would cut them)", () => {
    expect(EMAIL_PATTERN.test("ada@example.com")).toBe(true);
    expect(EMAIL_PATTERN.test("ada@example.com,eve@evil.com")).toBe(false);
  });

  it("only accepts a proof cookie for the same email and code, before it expires", () => {
    const now = Date.UTC(2026, 11, 19, 8, 0, 0);
    const proof = makeProof("secret", "ada@example.com", "123456", now);
    expect(proofIsValid("secret", proof, "ada@example.com", "123456", now + 60_000)).toBe(true);
    expect(proofIsValid("secret", proof, "ada@example.com", "123457", now)).toBe(false);
    expect(proofIsValid("secret", proof, "eve@example.com", "123456", now)).toBe(false);
    expect(proofIsValid("other", proof, "ada@example.com", "123456", now)).toBe(false);
    expect(proofIsValid("secret", proof, "ada@example.com", "123456", now + 121_000)).toBe(false);
    expect(proofIsValid("secret", undefined, "ada@example.com", "123456", now)).toBe(false);
    expect(proofIsValid("secret", "9999999999.abc", "ada@example.com", "123456", now)).toBe(false);
  });

  it("puts the code in the email, with no sign-in link", () => {
    const { html, text } = renderEmail({ subject: "s", heading: "Your sign-in code", lines: ["Type this code"], code: "042917" });
    expect(html).toContain("042917");
    expect(text).toContain("Your code: 042917");
    expect(html).not.toContain("<a ");
    expect(text).not.toContain("http");
  });
});

describe("phone notifications", () => {
  it("only sends to real push services", () => {
    expect(isAllowedEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isAllowedEndpoint("https://web.push.apple.com/QH8x")).toBe(true);
    expect(isAllowedEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isAllowedEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isAllowedEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isAllowedEndpoint("https://fcm.googleapis.com:8443/x")).toBe(false);
    expect(isAllowedEndpoint("https://user:pw@fcm.googleapis.com/x")).toBe(false);
    expect(isAllowedEndpoint("https://evilfcm.googleapis.com.attacker.net/x")).toBe(false);
    expect(isAllowedEndpoint("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isAllowedEndpoint("https://localhost/x")).toBe(false);
    expect(isAllowedEndpoint("not a url")).toBe(false);
  });

  it("checks the subscription keys", () => {
    const good = {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) },
    };
    expect(parseSubscription(good)).toEqual(good);
    expect(parseSubscription({ ...good, endpoint: "https://example.com/x" })).toBeNull();
    expect(parseSubscription({ ...good, keys: { ...good.keys, auth: "short" } })).toBeNull();
    expect(parseSubscription({ ...good, keys: { ...good.keys, p256dh: "<script>".repeat(11) } })).toBeNull();
    expect(parseSubscription(null)).toBeNull();
    expect(parseSubscription("x")).toBeNull();
  });

  it("turns the daily digest into a short notification", () => {
    expect(pushFromDigest([], null)).toBeNull();
    expect(pushFromDigest([{ text: "Have you been paid this month?" }], null)).toEqual({
      title: "NairaWise",
      body: "Have you been paid this month?",
      url: "/",
      tag: "daily",
    });
    const many = pushFromDigest([{ text: "Loan due in 3 days" }, { text: "Ask Tunde" }, { text: "Savings check" }], "c1");
    expect(many?.title).toBe("NairaWise: 3 things for today");
    expect(many?.body).toBe("Loan due in 3 days (+2 more)");
    expect(many?.url).toBe("/savings/check/c1");
    expect(pushFromDigest([{ text: "x".repeat(300) }], null)?.body.length).toBe(178);
  });
});
