import { InvalidInput } from "@/lib/validate";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export async function run(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const id = await fn();
    return id ? { ok: true, id } : { ok: true };
  } catch (e) {
    if (e instanceof InvalidInput) return { ok: false, error: e.message };
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
    return { ok: false, error: "Something went wrong. Try again." };
  }
}
