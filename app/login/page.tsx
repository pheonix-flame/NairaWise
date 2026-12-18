import { redirect } from "next/navigation";
import { IconBell, IconCalendarDue, IconCash, IconPigMoney, IconUsers, IconMailCheck } from "@tabler/icons-react";
import { auth } from "@/auth";
import { getSettings } from "@/lib/settings";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

const reminders = [
  { Icon: IconCalendarDue, text: "Loan payments due in 3 days" },
  { Icon: IconUsers, text: "Money you owe, and people to ask for yours" },
  { Icon: IconCash, text: "\u201cHave you been paid?\u201d on payday, then your suggested savings" },
  { Icon: IconPigMoney, text: "Savings you accepted but haven't moved, and random savings checks" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  if (!(await getSettings()).configured) redirect("/install");
  const session = await auth();
  if (session?.user) redirect("/");
  const { sent, error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-10">
      <div className="hero">
        <p className="text-sm font-semibold text-hero-muted">Free money planner</p>
        <h1 className="mt-1 text-3xl font-extrabold">NairaWise</h1>
        <p className="mt-2 text-hero-muted">
          Debts paid first, home costs covered, savings suggested, and money owed followed up.
        </p>
      </div>

      <div className="card">
        {sent ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <IconMailCheck size={40} stroke={1.5} className="text-green" />
            <h2 className="text-lg font-bold">Check your email</h2>
            <p className="text-muted">We sent you a sign-in link. It works once and expires in 1 hour.</p>
          </div>
        ) : (
          <>
            {error && (
              <p className="mb-3 rounded-ctl bg-red-soft p-3 text-sm font-semibold text-red">
                {error === "Verification"
                  ? "That link has expired or was already used. Ask for a new one."
                  : "Sign-in didn't work. Try again."}
              </p>
            )}
            <LoginForm />
          </>
        )}
      </div>

      <div className="card">
        <h2 className="mb-3 flex items-center gap-2 font-bold">
          <IconBell size={20} stroke={1.75} /> Reminders you&apos;ll get
        </h2>
        <ul className="space-y-3">
          {reminders.map(({ Icon, text }) => (
            <li key={text} className="flex items-start gap-3 text-sm text-muted">
              <Icon size={20} stroke={1.75} className="mt-0.5 shrink-0 text-accent" />
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">At most one email a day. Turn them off any time in Setup.</p>
      </div>
    </main>
  );
}
