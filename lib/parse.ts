export interface FoundAmount {
  kobo: number;
  start: number;
  end: number;
  negative: boolean;
}

const AMOUNT =
  /(-|−)?\s?(₦|NGN|N|#)?\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{2}|\d+)(?!\d)/gi;

export function normalise(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/[‚，]/g, ",")
    .replace(/(\d)\s*,\s*(\d{3})(?!\d)/g, "$1,$2")
    .replace(/(\d)\s+\.\s*(\d{2})\b/g, "$1.$2")
    .replace(/(\d),(\d{2})(?!\d)/g, "$1.$2");
}

export function extractAmounts(raw: string): FoundAmount[] {
  const text = normalise(raw);
  const out: FoundAmount[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const [whole, minus, cur, num] = m;
    const start = m.index! + (whole.length - whole.trimStart().length);
    const prev = cur ? (text[m.index! + whole.indexOf(cur) - 1] ?? "") : "";
    const currency = cur && /^[N#]$/i.test(cur) && /[A-Za-z0-9]/.test(prev) ? undefined : cur;
    if (!currency && !minus && /[\w*•#]/.test(text[m.index! + whole.indexOf(num) - 1] ?? "")) continue;
    const hasSeparator = num.includes(",") || /\.\d{2}$/.test(num);
    if (!hasSeparator && (!currency || num.length >= 10)) continue;
    const kobo = Math.round(Number(num.replace(/,/g, "")) * 100);
    if (!Number.isFinite(kobo)) continue;
    out.push({ kobo, start, end: m.index! + whole.length, negative: Boolean(minus) });
  }
  return out;
}

const BALANCE_WORDS: { re: RegExp; preferLast: boolean }[] = [
  { re: /closing\s+balance/gi, preferLast: true },
  { re: /available\s+balance|avail(?:able)?\.?\s*bal/gi, preferLast: false },
  { re: /ledger\s+balance/gi, preferLast: false },
  { re: /total\s+(?:savings\s+)?balance|savings\s+balance|account\s+balance|book\s+balance/gi, preferLast: false },
  { re: /\bbal(?:ance)?\b/gi, preferLast: false },
];

function nearestTo(amounts: FoundAmount[], text: string, from: number, to: number): FoundAmount | null {
  let best: FoundAmount | null = null;
  let bestScore = Infinity;
  for (const a of amounts) {
    let score: number;
    if (a.start >= to) {
      score = a.start - to;
    } else if (a.end <= from) {
      const between = text.slice(a.end, from);
      if (between.includes("\n\n")) continue;
      score = (from - a.end) * 3 + 40;
    } else continue;
    if (score < bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return bestScore <= 160 ? best : null;
}

export function findBalance(raw: string): number | null {
  const text = normalise(raw);
  const amounts = extractAmounts(raw);
  if (!amounts.length) return null;
  for (const { re, preferLast } of BALANCE_WORDS) {
    const hits = [...text.matchAll(re)];
    if (!hits.length) continue;
    const ordered = preferLast ? [...hits].reverse() : hits;
    for (const h of ordered) {
      const a = nearestTo(amounts, text, h.index!, h.index! + h[0].length);
      if (a) return a.kobo;
    }
  }
  return null;
}

const OUT_WORDS = /\b(debit(?:ed)?|dr|withdraw(?:al|n)?|transfer(?:red)?|sent|paid|amount|money out|you sent)\b/gi;

export function findAmountOut(raw: string, balanceKobo: number | null): number | null {
  const text = normalise(raw);
  const amounts = extractAmounts(raw).filter((a) => a.kobo !== balanceKobo);
  const negative = amounts.filter((a) => a.negative);
  if (negative.length) return Math.max(...negative.map((a) => a.kobo));
  let best: FoundAmount | null = null;
  for (const h of text.matchAll(OUT_WORDS)) {
    const a = nearestTo(amounts, text, h.index!, h.index! + h[0].length);
    if (a && (!best || a.kobo > best.kobo)) best = a;
  }
  return best?.kobo ?? null;
}

const MASK_BEFORE = /[*xX•·#.]{2,}\s?$/;
const DIGITS_BEFORE = /(?:^|\D)\d{6}$/;
const LABEL_BEFORE = /(?:account|acct|a\/c|ending|no\.?|number)\D{0,20}$/i;

export function hasLast4(raw: string, last4: string): boolean {
  if (!/^\d{4}$/.test(last4)) return false;
  const text = raw.replace(/\s+/g, " ");
  for (let i = text.indexOf(last4); i !== -1; i = text.indexOf(last4, i + 1)) {
    const after = text[i + 4] ?? "";
    if (/\d/.test(after)) continue;
    const before = text.slice(Math.max(0, i - 30), i);
    if (/\d$/.test(before) && !DIGITS_BEFORE.test(before)) continue;
    if (MASK_BEFORE.test(before) || DIGITS_BEFORE.test(before) || LABEL_BEFORE.test(before)) return true;
  }
  return false;
}

export interface ReadResult {
  amountsKobo: number[];
  balanceKobo: number | null;
  amountOutKobo: number | null;
  last4Found: boolean;
}

export function analyse(text: string, last4: string): ReadResult {
  const balanceKobo = findBalance(text);
  return {
    amountsKobo: extractAmounts(text).map((a) => a.kobo),
    balanceKobo,
    amountOutKobo: findAmountOut(text, balanceKobo),
    last4Found: hasLast4(text, last4),
  };
}
