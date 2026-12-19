"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { SIGN_IN_LIMIT, signInRequestsLastHour } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

export type LoginState = { error?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function requestLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!(await getSettings()).configured) return { error: "This app isn't set up yet. Open /install first." };
  if (!email) return { error: "Fill in Email first" };
  if (!EMAIL.test(email) || email.length > 254) return { error: "That email doesn't look right" };
  if ((await signInRequestsLastHour(email)) >= SIGN_IN_LIMIT) {
    return { error: "Too many sign-in emails. Try again in an hour." };
  }
  try {
    await signIn("nodemailer", { email, redirectTo: "/" });
  } catch (e) {
    if (e instanceof AuthError) return { error: "We couldn't send the email. Try again in a moment." };
    throw e;
  }
  return {};
}
