"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { IconArrowLeft, IconMail, IconMailCheck, IconRefresh } from "@tabler/icons-react";
import { requestCode, verifyCode, type CodeCheckState, type CodeRequestState } from "./actions";

// Remembers which email is waiting for a code, so switching to your email app and
// back (which can reload an installed app) doesn't lose your place. Never the code.
const PENDING_KEY = "nairawise:pending-sign-in";
const PENDING_MS = 15 * 60_000;

function readPending(): string | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const { email, at } = JSON.parse(raw) as { email: string; at: number };
    if (typeof email !== "string" || Date.now() - at > PENDING_MS) return null;
    return email;
  } catch {
    return null;
  }
}

function writePending(email: string | null, at = Date.now()) {
  try {
    if (email) localStorage.setItem(PENDING_KEY, JSON.stringify({ email, at }));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // Private mode: the form still works, it just won't survive a reload.
  }
}

export function LoginForm() {
  const [sent, send, sending] = useActionState<CodeRequestState, FormData>(requestCode, {});
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    // localStorage only exists in the browser, so this runs after the first render.
    setPending(readPending());
  }, []);

  useEffect(() => {
    if (sent.sentTo) {
      writePending(sent.sentTo, sent.sentAt);
      setPending(sent.sentTo);
    }
  }, [sent]);

  if (pending) {
    return (
      <CodeStep
        email={pending}
        onBack={() => {
          writePending(null);
          setPending(null);
        }}
        resend={send}
        resending={sending}
        resendError={sent.error}
      />
    );
  }

  return (
    <form action={send} className="space-y-3" noValidate>
      <label htmlFor="email" className="label">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        className="input"
        aria-invalid={sent.error ? true : undefined}
        aria-describedby={sent.error ? "email-error" : undefined}
      />
      {sent.error && (
        <p id="email-error" className="text-sm font-semibold text-red">
          {sent.error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={sending}>
        <IconMail size={20} stroke={1.75} />
        {sending ? "Sending…" : "Email me a sign-in code"}
      </button>
    </form>
  );
}

function CodeStep({
  email,
  onBack,
  resend,
  resending,
  resendError,
}: {
  email: string;
  onBack: () => void;
  resend: (fd: FormData) => void;
  resending: boolean;
  resendError?: string;
}) {
  const [state, check, checking] = useActionState<CodeCheckState, FormData>(verifyCode, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [code, setCode] = useState("");

  useEffect(() => {
    if (state.url) {
      writePending(null);
      window.location.assign(state.url);
    }
  }, [state.url]);

  const busy = checking || Boolean(state.url);
  const error = state.error ?? resendError;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <IconMailCheck size={28} stroke={1.5} className="mt-0.5 shrink-0 text-green" />
        <div>
          <h2 className="text-lg font-bold">Check your email</h2>
          <p className="text-sm text-muted">
            We sent a 6-digit code to <span className="font-semibold text-text">{email}</span>. It works for 15 minutes.
          </p>
        </div>
      </div>

      <form ref={formRef} action={check} className="space-y-3" noValidate>
        <input type="hidden" name="email" value={email} />
        <label htmlFor="code" className="label">
          Sign-in code
        </label>
        <input
          id="code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={7}
          placeholder="123456"
          className="input text-center text-2xl font-extrabold tracking-[0.4em]"
          value={code}
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d]/g, "").slice(0, 6);
            setCode(v);
            if (v.length === 6) queueMicrotask(() => formRef.current?.requestSubmit());
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "code-error" : undefined}
          autoFocus
        />
        {error && (
          <p id="code-error" className="text-sm font-semibold text-red">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <form action={resend}>
          <input type="hidden" name="email" value={email} />
          <button type="submit" className="btn-soft" disabled={resending}>
            <IconRefresh size={18} stroke={1.75} />
            {resending ? "Sending…" : "Send a new code"}
          </button>
        </form>
        <button type="button" className="btn-soft" onClick={onBack}>
          <IconArrowLeft size={18} stroke={1.75} /> Different email
        </button>
      </div>
    </div>
  );
}
