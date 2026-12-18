export const CHECK_CHANCE = 1 / 12;
export const CHECK_GAP_DAYS = 10;
export const CHECK_DUE_DAYS = 3;
const DAY_MS = 86_400_000;

export function shouldOpenCheck(o: {
  savingsKobo: number;
  hasOpenCheck: boolean;
  lastCheckAt: Date | null;
  now: Date;
  random: number;
}): boolean {
  if (o.savingsKobo <= 0 || o.hasOpenCheck) return false;
  if (o.lastCheckAt && o.now.getTime() - o.lastCheckAt.getTime() < CHECK_GAP_DAYS * DAY_MS) return false;
  return o.random < CHECK_CHANCE;
}

export function checkDueBy(createdAt: Date): Date {
  return new Date(createdAt.getTime() + CHECK_DUE_DAYS * DAY_MS);
}

export function needsReminder(check: { status: string; reminded: boolean; dueBy: Date }, now: Date): boolean {
  return check.status === "open" && !check.reminded && now.getTime() >= check.dueBy.getTime();
}
