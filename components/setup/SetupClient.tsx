"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { IconChevronRight, IconDeviceMobile, IconHistory, IconLogout, IconMailCog } from "@tabler/icons-react";
import { updateEmailSettings } from "@/lib/actions/install";
import { EmailSettingsForm } from "@/components/install/EmailSettingsForm";
import { AppCard, forgetThisDevice } from "./AppCard";
import { DangerCard } from "./DangerCard";
import { PrivacyCard } from "./PrivacyCard";
import {
  deleteExtraIncome,
  deleteFixedCost,
  deletePlan,
  saveExtraIncome,
  saveFixedCost,
  savePlan,
  saveProfile,
  saveRent,
  setReminders,
  signOutAction,
} from "@/lib/actions/setup";
import { koboToInput } from "@/lib/money";
import { monthLabel } from "@/lib/months";
import { EXTRA_KIND_LABEL, FIXED_KIND_COLOR, FIXED_KIND_LABEL } from "@/lib/labels";
import type { FixedKind } from "@/lib/plan";
import { FormBody, type Field } from "@/components/ui/Form";
import { ListSection } from "@/components/ui/ListSection";
import { getLast4, setLast4 } from "@/lib/client/last4";

export interface SetupProps {
  profile: {
    salaryKobo: number;
    saveRatePct: number;
    openingSavingsKobo: number;
    payDayFrom: number;
    payDayTo: number;
    emailReminders: boolean;
    rentMode: "none" | "yearly" | "monthly";
    rentAmountKobo: number;
    rentNextDue: string | null;
    openingRentKobo: number;
  };
  email: string;
  currentMonth: string;
  fixed: { id: string; name: string; amountKobo: number; kind: FixedKind }[];
  plans: { id: string; name: string; amountKobo: number; month: string }[];
  extra: { id: string; name: string; amountKobo: number; month: string; kind: keyof typeof EXTRA_KIND_LABEL }[];
  mail: { fromEnv: boolean; user: string; provider: string; host: string; port: string; senderName: string } | null;
  /** How many plans and extra pay entries are in past months (shown on the History page). */
  pastCount: { plans: number; extra: number };
  /** Hide amounts: whether it's on, and whether you just signed in with an email code (so a forgotten PIN can be turned off). */
  amountLock: { on: boolean; canResetWithoutPin: boolean };
}

function HistoryLink({ count, what }: { count: number; what: string }) {
  if (!count) return null;
  return (
    <Link href="/history" className="mt-2 flex min-h-11 items-center gap-2 rounded-ctl bg-soft px-3 text-sm font-semibold text-muted">
      <IconHistory size={18} stroke={1.75} />
      <span className="flex-1">
        {count} {what} from past months
      </span>
      <span className="text-accent">History</span>
      <IconChevronRight size={18} stroke={1.75} className="text-accent" />
    </Link>
  );
}

const profileFields: Field[] = [
  { name: "salary", label: "Monthly salary, after tax (₦)", type: "money", required: true },
  { name: "saveRate", label: "Suggest saving up to this % of what's left after debts and work", type: "number", required: true, min: 0, max: 100 },
  { name: "openingSavings", label: "Savings you already had before using this app (₦)", type: "money", required: true },
  { name: "payDayFrom", label: "Salary usually comes from day", type: "number", required: true, min: 1, max: 31 },
  { name: "payDayTo", label: "…up to day", type: "number", required: true, min: 1, max: 31, hint: "If a day falls on a weekend we expect it on the nearest weekday. We'll ask if you've been paid." },
];

const rentFields: Field[] = [
  {
    name: "rentMode",
    label: "How do you pay rent?",
    type: "select",
    options: [
      { value: "none", label: "I don't pay rent" },
      { value: "yearly", label: "Once a year" },
      { value: "monthly", label: "Every month" },
    ],
  },
  { name: "rentAmount", label: "Rent amount (₦)", type: "money", required: true, showIf: (v) => v.rentMode !== "none", hint: "The full amount you pay each time." },
  { name: "rentNextDue", label: "Next rent date", type: "date", required: true, showIf: (v) => v.rentMode === "yearly" },
  { name: "openingRent", label: "Rent money already saved (₦)", type: "money", required: true, showIf: (v) => v.rentMode !== "none" },
];

const kindOptions = (Object.keys(FIXED_KIND_LABEL) as FixedKind[]).map((k) => ({ value: k, label: FIXED_KIND_LABEL[k] }));
const extraOptions = (Object.keys(EXTRA_KIND_LABEL) as (keyof typeof EXTRA_KIND_LABEL)[]).map((k) => ({ value: k, label: EXTRA_KIND_LABEL[k] }));

export function SetupClient({ profile, email, currentMonth, fixed, plans, extra, mail, pastCount, amountLock }: SetupProps) {
  const [reminders, setRem] = useState(profile.emailReminders);
  const [remPending, startRem] = useTransition();
  const [saved, setSaved] = useState<string | null>(null);
  const flash = (msg: string) => {
    setSaved(msg);
    setTimeout(() => setSaved(null), 2500);
  };

  return (
    <div className="grid grid-cols-1 gap-4 wide:grid-cols-2 wide:items-start">
      <div className="space-y-4">
        <section className="card">
          <h2 className="mb-3 text-xl font-bold">Salary &amp; savings</h2>
          <FormBody
            fields={profileFields}
            initial={{
              salary: koboToInput(profile.salaryKobo),
              saveRate: String(profile.saveRatePct),
              openingSavings: koboToInput(profile.openingSavingsKobo),
              payDayFrom: String(profile.payDayFrom),
              payDayTo: String(profile.payDayTo),
            }}
            onSubmit={saveProfile}
            onDone={() => flash("Salary & savings saved")}
          />
        </section>

        <section className="card">
          <h2 className="mb-1 text-xl font-bold">Rent</h2>
          <p className="mb-3 text-sm text-muted">
            We set rent money aside every month, before savings, so it&apos;s ready when it&apos;s due.
          </p>
          <FormBody
            fields={rentFields}
            initial={{
              rentMode: profile.rentMode,
              rentAmount: koboToInput(profile.rentAmountKobo || null),
              rentNextDue: profile.rentNextDue ?? "",
              openingRent: koboToInput(profile.openingRentKobo),
            }}
            onSubmit={saveRent}
            onDone={() => flash("Rent saved")}
          />
        </section>

        <Last4Card />

        <section className="card">
          <h2 className="mb-1 text-xl font-bold">Email reminders</h2>
          <p className="mb-3 text-sm text-muted">One short email a day at most, sent to {email}.</p>
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
            <span className="font-semibold">Send me reminders</span>
            <input
              type="checkbox"
              role="switch"
              aria-checked={reminders}
              checked={reminders}
              disabled={remPending}
              onChange={(e) => {
                const on = e.target.checked;
                setRem(on);
                startRem(async () => {
                  const res = await setReminders(on);
                  if (!res.ok) setRem(!on);
                });
              }}
              className="size-6 accent-accent"
            />
          </label>
        </section>

        <AppCard />
        <PrivacyCard {...amountLock} />
      </div>

      <div className="space-y-4">
        <ListSection
          title="Fixed monthly costs"
          intro="“Going to work” costs come out straight after debts. Home costs come out after. A change starts this month; months that have passed keep the old amount."
          noun="fixed cost"
          rows={fixed.map((f) => ({
            id: f.id,
            title: f.name,
            subtitle: `${FIXED_KIND_LABEL[f.kind]} · every month`,
            amountKobo: f.amountKobo,
            dot: FIXED_KIND_COLOR[f.kind],
            values: { name: f.name, amount: koboToInput(f.amountKobo), kind: f.kind },
          }))}
          fields={[
            { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Transport" },
            { name: "amount", label: "Amount each month (₦)", type: "money", required: true },
            { name: "kind", label: "Type", type: "select", options: kindOptions },
          ]}
          blank={{ name: "", amount: "", kind: "work" }}
          empty="No fixed costs yet. Tap Add for transport, food, light bill…"
          onSave={saveFixedCost}
          onDelete={deleteFixedCost}
        />

        <ListSection
          title="Spending plans"
          intro="One-off things you plan to spend on, including fun: dates, trips, treats."
          noun="spending plan"
          rows={plans.map((p) => ({
            id: p.id,
            title: p.name,
            subtitle: monthLabel(p.month),
            amountKobo: p.amountKobo,
            dot: "var(--seg-plans)",
            values: { name: p.name, amount: koboToInput(p.amountKobo), month: p.month },
          }))}
          fields={[
            { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Date night" },
            { name: "amount", label: "Amount (₦)", type: "money", required: true },
            { name: "month", label: "Month", type: "month", required: true },
          ]}
          blank={{ name: "", amount: "", month: currentMonth }}
          empty="No plans yet. Tap Add when you plan to spend on something."
          onSave={savePlan}
          onDelete={deletePlan}
          footer={<HistoryLink count={pastCount.plans} what={pastCount.plans === 1 ? "plan" : "plans"} />}
        />

        <ListSection
          title="Extra income"
          intro="Bonus, medical allowance, leave allowance and other extra pay. We'll suggest how to use it."
          noun="extra income"
          rows={extra.map((e) => ({
            id: e.id,
            title: e.name,
            subtitle: `${EXTRA_KIND_LABEL[e.kind]} · ${monthLabel(e.month)}`,
            amountKobo: e.amountKobo,
            dot: "var(--green)",
            values: { name: e.name, amount: koboToInput(e.amountKobo), month: e.month, kind: e.kind },
          }))}
          fields={[
            { name: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Leave allowance" },
            { name: "kind", label: "Type", type: "select", options: extraOptions },
            { name: "amount", label: "Amount (₦)", type: "money", required: true },
            { name: "month", label: "Month it arrives", type: "month", required: true },
          ]}
          blank={{ name: "", kind: "bonus", amount: "", month: currentMonth }}
          empty="No extra income yet. Tap Add when a bonus or allowance comes in."
          onSave={saveExtraIncome}
          onDelete={deleteExtraIncome}
          footer={<HistoryLink count={pastCount.extra} what="extra pay" />}
        />

        {mail && (
          <section className="card">
            <h2 className="mb-1 flex items-center gap-2 text-xl font-bold">
              <IconMailCog size={22} stroke={1.75} /> App email (owner only)
            </h2>
            {mail.fromEnv ? (
              <p className="text-sm text-muted">Email is set with environment variables in Vercel ({mail.user}). Change it there.</p>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">
                  Sends everyone&apos;s sign-in codes and reminders. Now: {mail.user || "not set"}. We send you a test email before saving.
                </p>
                <EmailSettingsForm
                  smtpFromEnv={false}
                  initial={{ provider: mail.provider, smtpUser: mail.user, smtpPass: "", senderName: mail.senderName, smtpHost: mail.host, smtpPort: mail.port }}
                  submitLabel="Test and save"
                  onSubmit={updateEmailSettings}
                  onDone={() => flash("Email settings saved")}
                />
              </>
            )}
          </section>
        )}

        <DangerCard onCleared={() => window.location.reload()} />

        <form
          action={async () => {
            await forgetThisDevice();
            await signOutAction();
          }}
          className="card"
        >
          <button type="submit" className="btn-soft w-full">
            <IconLogout size={20} stroke={1.75} /> Sign out
          </button>
        </form>
      </div>

      {saved && (
        <p
          role="status"
          className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm rounded-ctl bg-hero p-3 text-center font-semibold text-hero-text wide:bottom-8"
        >
          {saved}
        </p>
      )}
    </div>
  );
}

function Last4Card() {
  const [value, setValue] = useState("");
  const [stored, setStored] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const v = getLast4();
    setStored(v);
    setValue(v ?? "");
  }, []);

  return (
    <section className="card">
      <h2 className="mb-1 flex items-center gap-2 text-xl font-bold">
        <IconDeviceMobile size={22} stroke={1.75} /> Savings account last 4 digits
      </h2>
      <p className="mb-3 text-sm text-muted">
        Stays on this device only. Never sent to our server. Used to check your bank screenshots are from your savings account.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{4}$/.test(value)) return setError("Enter exactly 4 digits");
          setError(null);
          setLast4(value);
          setStored(value);
        }}
      >
        <label htmlFor="last4" className="sr-only">
          Last 4 digits
        </label>
        <input
          id="last4"
          className="input"
          inputMode="numeric"
          maxLength={4}
          autoComplete="off"
          placeholder="1234"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <button type="submit" className="btn-primary">
          Save
        </button>
      </form>
      {error && <p className="mt-2 text-sm font-semibold text-red">{error}</p>}
      {stored && !error && <p className="mt-2 text-sm text-muted">Saved on this device: ••••{stored}</p>}
      {!stored && <p className="mt-2 text-sm text-muted">Not set yet.</p>}
    </section>
  );
}
