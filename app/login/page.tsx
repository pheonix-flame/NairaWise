import { redirect } from "next/navigation";
import Image from "next/image";
import { IconBell, IconCalendarDue, IconCash, IconPigMoney, IconUsers } from "@tabler/icons-react";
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
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await getSettings()).configured) redirect("/install");
  const session = await auth();
  if (session?.user) redirect("/");
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="sr-only">NairaWise</h1>
        <Image
          src="/icons/logo.png"
          alt="NairaWise: smart spending and budgeting"
          width={480}
          height={465}
          priority
          className="w-44 rounded-hero shadow-sm"
        />
        <p className="text-muted">
          Debts paid first, home costs covered, savings suggested, and money owed followed up.
        </p>
      </div>

      <div className="card">
        {error && (
          <p className="mb-3 rounded-ctl bg-red-soft p-3 text-sm font-semibold text-red">
            {error === "Verification"
              ? "That code has expired or was already used. Ask for a new one."
              : "Sign-in didn't work. Try again."}
          </p>
        )}
        <LoginForm />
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
        <p className="mt-3 text-xs text-muted">By email or phone notification, at most once a day. Turn them off any time in Setup.</p>
      </div>
    </main>
  );
}
