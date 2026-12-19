"use client";

import { useEffect, useRef, useState } from "react";
import { IconCircleCheck, IconCircleX, IconFileUpload, IconLock } from "@tabler/icons-react";
import { analyse, type ReadResult } from "@/lib/parse";
import { readFileText } from "@/lib/client/read-file";
import { getLast4, setLast4 } from "@/lib/client/last4";
import { naira } from "@/lib/money";
import type { ActionResult } from "@/lib/actions/result";
import type { CheckResult } from "@/lib/verify-rules";

export interface Evaluation {
  result: CheckResult;
  problems: string[];
  amountSeenKobo: number | null;
  balanceSeenKobo: number | null;
}

export interface VerifyPayload {
  result: CheckResult;
  amountSeenKobo: number | null;
  balanceSeenKobo: number | null;
  method: "screenshot" | "statement";
}

type Phase = { step: "pick" } | { step: "reading"; fraction: number; label: string } | { step: "result"; ev: Evaluation; method: VerifyPayload["method"] };

export function VerifyPanel({
  allowPdf,
  evaluate,
  onSave,
  onSkip,
  skipLabel,
  onDone,
}: {
  allowPdf: boolean;
  evaluate: (r: ReadResult) => Evaluation;
  onSave: (p: VerifyPayload) => Promise<ActionResult>;
  onSkip?: () => Promise<ActionResult>;
  skipLabel?: string;
  onDone: () => void;
}) {
  const [last4, setL4] = useState<string | null>(null);
  const [l4Input, setL4Input] = useState("");
  const [phase, setPhase] = useState<Phase>({ step: "pick" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setL4(getLast4()), []);

  const onFile = async (file: File | undefined) => {
    if (!file || !last4) return;
    setError(null);
    setPhase({ step: "reading", fraction: 0, label: "Starting" });
    try {
      const text = await readFileText(file, (fraction, label) => setPhase({ step: "reading", fraction, label }));
      const ev = evaluate(analyse(text, last4));
      setPhase({ step: "result", ev, method: file.type === "application/pdf" || /\.pdf$/i.test(file.name) ? "statement" : "screenshot" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't read that file.");
      setPhase({ step: "pick" });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const finish = async (fn: () => Promise<ActionResult>) => {
    setSaving(true);
    const res = await fn();
    setSaving(false);
    if (res.ok) onDone();
    else setError(res.error);
  };

  if (!last4) {
    return (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{4}$/.test(l4Input)) return setError("Enter exactly 4 digits");
          setLast4(l4Input);
          setL4(l4Input);
          setError(null);
        }}
      >
        <p className="text-sm text-muted">
          First, the last 4 digits of your savings account. They stay on this device and are only used to check the screenshot is from that account.
        </p>
        <label htmlFor="vp-last4" className="label">
          Last 4 digits
        </label>
        <input id="vp-last4" className="input" inputMode="numeric" maxLength={4} value={l4Input} onChange={(e) => setL4Input(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        {error && <p className="text-sm font-semibold text-red">{error}</p>}
        <button type="submit" className="btn-primary w-full">
          Continue
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-ctl bg-soft p-3 text-sm text-muted">
        <IconLock size={18} stroke={1.75} className="mt-0.5 shrink-0" />
        Read on this device only. Your {allowPdf ? "screenshot or statement" : "screenshot"} is never uploaded. We only save the result and the numbers we compared.
      </p>

      {phase.step === "pick" && (
        <>
          <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line p-6 text-center hover:border-accent">
            <IconFileUpload size={32} stroke={1.5} className="text-accent" />
            <span className="font-bold">{allowPdf ? "Choose a balance screenshot or statement PDF" : "Choose your bank screenshot"}</span>
            <span className="text-sm text-muted">It must show the balance and the account&apos;s last 4 digits (••••{last4}).</span>
            <input
              ref={fileRef}
              type="file"
              accept={allowPdf ? "image/*,application/pdf" : "image/*"}
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {error && <p className="text-sm font-semibold text-red">{error}</p>}
          {onSkip && (
            <button type="button" className="btn-soft w-full" disabled={saving} onClick={() => finish(onSkip)}>
              {skipLabel ?? "Skip for now"}
            </button>
          )}
        </>
      )}

      {phase.step === "reading" && (
        <div className="space-y-2 py-4" role="status" aria-live="polite">
          <p className="font-semibold">{phase.label}…</p>
          <div className="h-2 overflow-hidden rounded-full bg-soft">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.round(phase.fraction * 100)}%` }} />
          </div>
          <p className="text-sm text-muted">This can take a few seconds on a phone.</p>
        </div>
      )}

      {phase.step === "result" && (
        <div className="space-y-4">
          {phase.ev.result === "passed" ? (
            <div className="rounded-card bg-green-soft p-4 text-green">
              <p className="flex items-center gap-2 text-lg font-extrabold">
                <IconCircleCheck size={24} stroke={1.75} /> Everything matches
              </p>
            </div>
          ) : (
            <div className="rounded-card bg-red-soft p-4 text-red">
              <p className="flex items-center gap-2 text-lg font-extrabold">
                <IconCircleX size={24} stroke={1.75} /> Something doesn&apos;t match
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm font-semibold">
                {phase.ev.problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted">Balance we read</dt>
            <dd className="text-right font-bold">{phase.ev.balanceSeenKobo !== null ? naira(phase.ev.balanceSeenKobo) : "—"}</dd>
            {phase.ev.amountSeenKobo !== null && (
              <>
                <dt className="text-muted">Amount we read</dt>
                <dd className="text-right font-bold">{naira(phase.ev.amountSeenKobo)}</dd>
              </>
            )}
          </dl>
          {error && <p className="text-sm font-semibold text-red">{error}</p>}
          <button
            type="button"
            className="btn-primary w-full"
            disabled={saving}
            onClick={() =>
              finish(() =>
                onSave({ result: phase.ev.result, amountSeenKobo: phase.ev.amountSeenKobo, balanceSeenKobo: phase.ev.balanceSeenKobo, method: phase.method }),
              )
            }
          >
            {phase.ev.result === "passed" ? "Save as verified" : "Save as flagged"}
          </button>
          <button type="button" className="btn-soft w-full" onClick={() => setPhase({ step: "pick" })}>
            Try another file
          </button>
          {phase.ev.result === "flagged" && onSkip && (
            <button type="button" className="btn w-full text-muted" disabled={saving} onClick={() => finish(onSkip)}>
              {skipLabel ?? "Save as unverified"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
