// Phone notifications: pure rules, kept apart from the database so they can be tested.

/**
 * Browsers hand us a URL on their push service. We only ever send to the real
 * push services, so a made-up URL can't make the server call anywhere else.
 */
const PUSH_HOSTS = ["fcm.googleapis.com", "android.googleapis.com", "web.push.apple.com", "push.services.mozilla.com", "notify.windows.com"];

export function isAllowedEndpoint(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return false;
  const host = u.hostname.toLowerCase();
  return PUSH_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export function parseSubscription(raw: unknown): PushSubscriptionInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = typeof r.endpoint === "string" ? r.endpoint : "";
  const p256dh = typeof r.keys?.p256dh === "string" ? r.keys.p256dh : "";
  const auth = typeof r.keys?.auth === "string" ? r.keys.auth : "";
  if (endpoint.length > 1024 || !isAllowedEndpoint(endpoint)) return null;
  if (p256dh.length < 80 || p256dh.length > 100 || !B64URL.test(p256dh)) return null;
  if (auth.length < 16 || auth.length > 32 || !B64URL.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export const MAX_DEVICES = 10;

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export function pushFromDigest(lines: { text: string }[], checkId: string | null): PushMessage | null {
  if (!lines.length) return null;
  const first = lines[0].text;
  const body = lines.length === 1 ? first : `${first} (+${lines.length - 1} more)`;
  return {
    title: lines.length === 1 ? "NairaWise" : `NairaWise: ${lines.length} things for today`,
    body: body.length > 180 ? `${body.slice(0, 177)}…` : body,
    url: checkId ? `/savings/check/${checkId}` : "/",
    tag: "daily",
  };
}
