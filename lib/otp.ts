import "server-only";
import { createHash, randomInt } from "node:crypto";
import { and, count, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatCode, MAX_WRONG_PER_15_MIN } from "@/lib/otp-rules";
import { makeProof, proofIsValid } from "@/lib/otp-proof";

export { makeProof };

/** Cookie that proves the code was checked by our rate-limited form before Auth.js signs you in. */
export const PROOF_COOKIE = "nw-code-ok";
export const PROOF_PATH = "/api/auth/callback/nodemailer";

export function newCode() {
  return formatCode(randomInt(0, 1_000_000));
}

/** The same hash Auth.js stores in verification_tokens.token. */
function tokenHash(code: string, secret: string) {
  return createHash("sha256").update(`${code}${secret}`).digest("hex");
}

export async function checkProof(proof: string | undefined, email: string | null, code: string | null) {
  const { authSecret } = await getSettings();
  return Boolean(authSecret) && proofIsValid(authSecret!, proof, email, code);
}

async function wrongSince(email: string, ms: number) {
  const [row] = await getDb()
    .select({ n: count() })
    .from(schema.signInAttempts)
    .where(and(eq(schema.signInAttempts.email, email), gt(schema.signInAttempts.createdAt, new Date(Date.now() - ms))));
  return row?.n ?? 0;
}

export async function wrongCounts(email: string) {
  const [last15, lastDay] = await Promise.all([wrongSince(email, 15 * 60_000), wrongSince(email, 24 * 3_600_000)]);
  return { last15, lastDay };
}

/** Removes any code still waiting for this email, so only the newest one works. */
export async function clearCodes(email: string) {
  await getDb().delete(schema.verificationTokens).where(eq(schema.verificationTokens.identifier, email));
}

export type CodeCheck = "ok" | "wrong" | "expired";

/** Looks the code up without using it up; Auth.js uses it up when it signs you in. */
export async function checkCode(email: string, code: string): Promise<CodeCheck> {
  const { authSecret } = await getSettings();
  if (!authSecret) return "wrong";
  const [row] = await getDb()
    .select({ expires: schema.verificationTokens.expires })
    .from(schema.verificationTokens)
    .where(and(eq(schema.verificationTokens.identifier, email), eq(schema.verificationTokens.token, tokenHash(code, authSecret))));
  if (!row) return "wrong";
  return row.expires.getTime() < Date.now() ? "expired" : "ok";
}

/** Records a wrong code. After too many, the waiting code is thrown away. */
export async function recordWrongCode(email: string) {
  await getDb().insert(schema.signInAttempts).values({ email });
  if ((await wrongSince(email, 15 * 60_000)) >= MAX_WRONG_PER_15_MIN) await clearCodes(email);
}
