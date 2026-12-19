import { NextResponse, type NextRequest } from "next/server";
import { handlers } from "@/auth";
import { checkProof, PROOF_COOKIE, PROOF_PATH } from "@/lib/otp";

// Codes are only 6 digits, so the sign-in callback is only reachable after the
// rate-limited code form has checked the code and set a short-lived proof cookie.
async function blocked(req: NextRequest) {
  if (!req.nextUrl.pathname.startsWith(PROOF_PATH)) return null;
  const q = req.nextUrl.searchParams;
  if (await checkProof(req.cookies.get(PROOF_COOKIE)?.value, q.get("email"), q.get("token"))) return null;
  return NextResponse.redirect(new URL("/login?error=Verification", req.url));
}

function clearProof(res: Response) {
  try {
    res.headers.append("Set-Cookie", `${PROOF_COOKIE}=; Path=${PROOF_PATH}; Max-Age=0; HttpOnly; SameSite=Lax`);
  } catch {
    // Immutable headers: the cookie expires on its own within two minutes.
  }
  return res;
}

export async function GET(req: NextRequest) {
  const stop = await blocked(req);
  if (stop) return stop;
  const res = await handlers.GET(req);
  return req.nextUrl.pathname.startsWith(PROOF_PATH) ? clearProof(res) : res;
}

export async function POST(req: NextRequest) {
  return (await blocked(req)) ?? handlers.POST(req);
}
