import "server-only";
import { and, count, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { loadAll } from "@/lib/data";
import { buildDigest } from "@/lib/digest";
import { checkDueBy, needsReminder, shouldOpenCheck } from "@/lib/checks";
import { sendEmail } from "@/lib/mail";
import { addDays, todayIn } from "@/lib/months";
import { savingsBalance } from "@/lib/plan";
import { getSettings } from "@/lib/settings";
import { sendPush } from "@/lib/push";
import { pushFromDigest } from "@/lib/push-rules";

const s = schema;
const DAILY_EMAIL_CAP = 450;

function random() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

async function appUrl(path = "/") {
  const base = ((await getSettings()).appUrl ?? "").replace(/\/$/, "");
  return `${base}${path}`;
}

export async function runDaily(now: Date) {
  const db = getDb();
  const users = await db.select({ id: s.users.id, email: s.users.email }).from(s.users);
  const stats = { users: users.length, emailsSent: 0, pushesSent: 0, checksOpened: 0, remindersMarked: 0, errors: 0 };

  for (const user of users) {
    try {
      const d = await loadAll(user.id);
      const { profile, today } = d;

      let checkOpened: { id: string } | null = null;
      let checkReminder: { id: string } | null = null;
      const open = d.checks.find((c) => c.status === "open" || c.status === "overdue") ?? null;
      const savings = savingsBalance(d.input);

      if (shouldOpenCheck({ savingsKobo: savings, hasOpenCheck: Boolean(open), lastCheckAt: profile.lastRandomCheckAt, now, random: random() })) {
        const [row] = await db
          .insert(s.savingsChecks)
          .values({ userId: user.id, createdAt: now, dueBy: checkDueBy(now), expectedKobo: savings })
          .returning({ id: s.savingsChecks.id });
        await db.update(s.profiles).set({ lastRandomCheckAt: now }).where(eq(s.profiles.userId, user.id));
        checkOpened = row;
        stats.checksOpened++;
      } else if (open && needsReminder(open, now)) {
        await db.update(s.savingsChecks).set({ reminded: true, status: "overdue" }).where(eq(s.savingsChecks.id, open.id));
        checkReminder = { id: open.id };
        stats.remindersMarked++;
      }

      const wantEmail = Boolean(profile.emailReminders && user.email && stats.emailsSent < DAILY_EMAIL_CAP);
      const [{ devices }] = await db
        .select({ devices: count() })
        .from(s.pushSubscriptions)
        .where(eq(s.pushSubscriptions.userId, user.id));
      const wantPush = devices > 0;
      if (!wantEmail && !wantPush) continue;

      const logs = await db
        .select()
        .from(s.emailLog)
        .where(and(eq(s.emailLog.userId, user.id), gte(s.emailLog.sentOn, addDays(today, -40))));
      const last = new Map<string, string>();
      for (const l of logs) {
        const key = `${l.kind}|${l.refId}`;
        if (!last.has(key) || last.get(key)! < l.sentOn) last.set(key, l.sentOn);
      }

      const lines = buildDigest({
        input: d.input,
        today,
        payDayFrom: profile.payDayFrom,
        payDayTo: profile.payDayTo,
        salaryReceivedThisMonth: d.salary.some((r) => r.month === d.currentMonth),
        accepted: d.deposits
          .filter((x) => x.status === "accepted")
          .map((x) => ({ id: x.id, month: x.month, amountKobo: x.amountKobo, pot: x.pot, acceptedOn: todayIn(profile.timezone, x.createdAt) })),
        checkOpened,
        checkReminder,
        lastSent: (kind, ref) => last.get(`${kind}|${ref}`) ?? null,
      });
      if (!lines.length) continue;

      const claimed = await db
        .insert(s.emailLog)
        .values({ userId: user.id, kind: "digest", refId: "", sentOn: today })
        .onConflictDoNothing()
        .returning({ id: s.emailLog.id });
      if (!claimed.length) continue;

      const checkId = checkOpened?.id ?? checkReminder?.id ?? null;
      let delivered = false;
      let emailError: unknown = null;
      if (wantEmail && user.email) {
        try {
          await sendEmail(user.email, {
            subject: lines.length === 1 ? `NairaWise: ${lines[0].text}` : `NairaWise: ${lines.length} things for today`,
            heading: "Your money today",
            lines: lines.map((l) => l.text),
            buttonText: checkId ? "Do the savings check" : "Open NairaWise",
            url: await appUrl(checkId ? `/savings/check/${checkId}` : "/"),
          });
          stats.emailsSent++;
          delivered = true;
        } catch (e) {
          emailError = e;
        }
      }
      const message = wantPush ? pushFromDigest(lines, checkId) : null;
      if (message) {
        try {
          if ((await sendPush(user.id, message)) > 0) {
            stats.pushesSent++;
            delivered = true;
          }
        } catch {
          // Email (if on) still counts; push failures don't stop the run.
        }
      }
      if (!delivered) {
        // Nothing went out, so let tomorrow's run (or a manual re-run) try again.
        await db.delete(s.emailLog).where(eq(s.emailLog.id, claimed[0].id));
        if (emailError) throw emailError;
        continue;
      }
      await db
        .insert(s.emailLog)
        .values(lines.map((l) => ({ userId: user.id, kind: l.kind, refId: l.ref, sentOn: today })))
        .onConflictDoNothing();
    } catch {
      stats.errors++;
    }
  }
  return stats;
}
