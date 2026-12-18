import { timingSafeEqual } from "node:crypto";
import { runDaily } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!authorised(req.headers.get("authorization"))) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await runDaily(new Date()));
}
