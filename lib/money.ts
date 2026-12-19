const fmt = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

export function naira(kobo: number): string {
  const whole = Math.round(kobo / 100);
  const sign = whole < 0 ? "−" : "";
  return `${sign}₦${fmt.format(Math.abs(whole))}`;
}

export function toKobo(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const s = String(input).replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export function koboToInput(kobo: number | null | undefined): string {
  if (kobo === null || kobo === undefined) return "";
  return (kobo / 100).toFixed(kobo % 100 === 0 ? 0 : 2);
}

export const THOUSAND_NAIRA = 100_000;

export function floorToThousand(kobo: number): number {
  return Math.floor(kobo / THOUSAND_NAIRA) * THOUSAND_NAIRA;
}
