"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IconEyeOff, IconKey, IconLockOpen } from "@tabler/icons-react";
import { Sheet } from "@/components/ui/Sheet";
import { setAmountPin, turnOffAmountLock } from "@/lib/actions/amounts";
import { PIN_MAX, PIN_MIN, UNLOCK_MINUTES } from "@/lib/amount-lock-rules";

type Mode = "on" | "change" | "off";

function PinInput({ id, label, value, onChange, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} type="password" className="input" autoComplete="off" maxLength={PIN_MAX} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Setup card for "Hide amounts": blur money in the app until you type a PIN. */
export function PrivacyCard({ on, canResetWithoutPin }: { on: boolean; canResetWithoutPin: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode | null>(null);
  const [current, setCurrent] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const needCurrent = on && !canResetWithoutPin;

  const close = () => {
    setMode(null);
    setCurrent("");
    setPin("");
    setConfirm("");
    setError(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const res = mode === "off" ? await turnOffAmountLock({ current }) : await setAmountPin({ pin, confirm, current });
      if (!res.ok) return setError(res.error);
      setMessage(mode === "off" ? "Amounts are no longer hidden" : mode === "on" ? "Amounts are hidden. Tap the eye to show them." : "PIN changed");
      close();
      router.refresh();
    });
  };

  const title = mode === "on" ? "Hide amounts" : mode === "change" ? "Change PIN" : "Stop hiding amounts";

  return (
    <section className="card">
      <h2 className="mb-1 text-xl font-bold">Hide amounts</h2>
      <p className="mb-3 text-sm text-muted">
        {on
          ? `Amounts are blurred until you type your PIN. They show for ${UNLOCK_MINUTES} minutes, then blur again.`
          : "Blur your salary and every amount in the app, so people looking at your screen can't see them. Type a PIN to show them."}
      </p>
      {message && (
        <p className="mb-3 text-sm font-semibold text-green" role="status">
          {message}
        </p>
      )}
      {on ? (
        <div className="flex flex-col gap-2">
          <button type="button" className="btn-soft w-full" onClick={() => setMode("change")}>
            <IconKey size={20} stroke={1.75} /> Change PIN
          </button>
          <button type="button" className="btn-soft w-full" onClick={() => setMode("off")}>
            <IconLockOpen size={20} stroke={1.75} /> Stop hiding amounts
          </button>
        </div>
      ) : (
        <button type="button" className="btn-primary w-full" onClick={() => setMode("on")}>
          <IconEyeOff size={20} stroke={1.75} /> Hide amounts
        </button>
      )}
      <p className="mt-3 text-xs text-muted">
        This is a screen for privacy, not a lock on your data. Emails and notifications still show amounts.
      </p>

      <Sheet open={mode !== null} onClose={close} title={title}>
        <form onSubmit={submit} className="space-y-3">
          {needCurrent && mode !== "on" && (
            <PinInput
              id="pin-current"
              label="Your PIN now"
              value={current}
              onChange={setCurrent}
              hint="Forgot it? Sign out, sign in again with an email code, then come back here within 15 minutes."
            />
          )}
          {canResetWithoutPin && on && mode !== "on" && (
            <p className="text-sm text-muted">You just signed in with an email code, so you don&apos;t need your old PIN.</p>
          )}
          {mode !== "off" && (
            <>
              <PinInput id="pin-new" label="New PIN" value={pin} onChange={setPin} hint={`At least ${PIN_MIN} characters. Numbers or letters.`} />
              <PinInput id="pin-confirm" label="Type it again" value={confirm} onChange={setConfirm} />
            </>
          )}
          {error && (
            <p className="text-sm font-semibold text-red" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className={mode === "off" ? "btn-danger w-full" : "btn-primary w-full"}
            disabled={pending || (mode !== "off" && (!pin || !confirm)) || (needCurrent && mode !== "on" && !current)}
          >
            {pending ? "Saving…" : mode === "off" ? "Stop hiding amounts" : mode === "on" ? "Hide amounts" : "Change PIN"}
          </button>
        </form>
      </Sheet>
    </section>
  );
}
