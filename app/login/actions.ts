"use server";

import { cookies } from "next/headers";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { SIGN_IN_LIMIT, signInRequestsLastHour } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { checkCode, clearCodes, makeProof, PROOF_COOKIE, PROOF_PATH, recordWrongCode, wrongCounts } from "@/lib/otp";
import { ATTEMPT_MESSAGE, attemptDecision, cleanCode, EMAIL_PATTERN } from "@/lib/otp-rules";

export type CodeRequestState = { error?: string; sentTo?: string; sentAt?: number };
export type CodeCheckState = { error?: string; url?: string };

function readEmail(formData: FormData) {
  return String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
}

export async function requestCode(_prev: CodeRequestState, formData: FormData): Promise<CodeRequestState> {
  const email = readEmail(formData);
  if (!(await getSettings()).configured) return { error: "This app isn't set up yet. Open /install first." };
  if (!email) return { error: "Fill in Email first" };
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return { error: "That email doesn't look right" };
  if ((await signInRequestsLastHour(email)) >= SIGN_IN_LIMIT) {
    return { error: "Too many sign-in emails. Try again in an hour." };
  }
  const { lastDay } = await wrongCounts(email);
  if (attemptDecision(0, lastDay) === "tomorrow") return { error: ATTEMPT_MESSAGE.tomorrow };
  try {
    await clearCodes(email);
    await signIn("nodemailer", { email, redirect: false, redirectTo: "/" });
  } catch (e) {
    if (e instanceof AuthError) return { error: "We couldn't send the email. Try again in a moment." };
    throw e;
  }
  return { sentTo: email, sentAt: Date.now() };
}

export async function verifyCode(_prev: CodeCheckState, formData: FormData): Promise<CodeCheckState> {
  const email = readEmail(formData);
  const code = cleanCode(String(formData.get("code") ?? ""));
  if (!EMAIL_PATTERN.test(email)) return { error: "Start again with your email." };
  if (!code) return { error: "Type the 6-digit code from the email" };

  const { last15, lastDay } = await wrongCounts(email);
  const decision = attemptDecision(last15, lastDay);
  if (decision !== "ok") return { error: ATTEMPT_MESSAGE[decision] };

  const result = await checkCode(email, code);
  if (result === "expired") return { error: "That code has expired. Ask for a new one." };
  if (result === "wrong") {
    await recordWrongCode(email);
    const after = await wrongCounts(email);
    const next = attemptDecision(after.last15, after.lastDay);
    return { error: next === "ok" ? "That code isn't right. Check the email and try again." : ATTEMPT_MESSAGE[next] };
  }

  const { authSecret } = await getSettings();
  (await cookies()).set(PROOF_COOKIE, makeProof(authSecret!, email, code), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: PROOF_PATH,
    maxAge: 120,
  });
  const params = new URLSearchParams({ callbackUrl: "/", token: code, email });
  return { url: `${PROOF_PATH}?${params}` };
}
