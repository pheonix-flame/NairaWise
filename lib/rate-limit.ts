import { and, count, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export const SIGN_IN_LIMIT = 5;

export async function signInRequestsLastHour(email: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const [row] = await getDb()
    .select({ n: count() })
    .from(schema.signInRequests)
    .where(and(eq(schema.signInRequests.email, email), gt(schema.signInRequests.createdAt, since)));
  return row?.n ?? 0;
}

export async function recordSignInRequest(email: string) {
  const n = await signInRequestsLastHour(email);
  if (n >= SIGN_IN_LIMIT) return false;
  await getDb().insert(schema.signInRequests).values({ email });
  return true;
}
