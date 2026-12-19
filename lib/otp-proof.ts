import { createHmac, timingSafeEqual } from "node:crypto";

const PROOF_SECONDS = 120;

function sign(secret: string, msg: string) {
  return createHmac("sha256", secret).update(`nairawise-code-proof|${msg}`).digest("hex");
}

export function makeProof(secret: string, email: string, code: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + PROOF_SECONDS;
  return `${exp}.${sign(secret, `${email}|${code}|${exp}`)}`;
}

export function proofIsValid(secret: string, proof: string | undefined, email: string | null, code: string | null, now = Date.now()) {
  if (!proof || !email || !code) return false;
  const [expRaw, mac] = proof.split(".");
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp < Math.floor(now / 1000) || !mac) return false;
  const want = Buffer.from(sign(secret, `${email}|${code}|${exp}`), "hex");
  const got = Buffer.from(mac, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

