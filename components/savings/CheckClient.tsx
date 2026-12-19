"use client";

import Link from "next/link";
import { useState } from "react";
import { IconShieldCheck, IconShieldX } from "@tabler/icons-react";
import { addCheckNote, completeCheck } from "@/lib/actions/checks";
import { naira } from "@/lib/money";
import { dayLabel } from "@/lib/months";
import { checkBalance } from "@/lib/verify-rules";
import { FormBody } from "@/components/ui/Form";
import { VerifyPanel } from "./VerifyPanel";

export function CheckClient({
  id,
  status,
  dueBy,
  expectedKobo,
  seenKobo,
  completedOn,
  note,
}: {
  id: string;
  status: "open" | "passed" | "flagged" | "overdue";
  dueBy: string;
  expectedKobo: number;
  seenKobo: number | null;
  completedOn: string | null;
  note: string;
}) {
  const [noteSaved, setNoteSaved] = useState(false);

  if (status === "passed" || status === "flagged") {
    const gap = seenKobo !== null ? expectedKobo - seenKobo : null;
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <section className="card text-center">
          {status === "passed" ? (
            <>
              <IconShieldCheck size={48} stroke={1.5} className="mx-auto text-green" />
              <h2 className="mt-2 text-2xl font-extrabold">Verified on {completedOn ? dayLabel(completedOn) : ""}</h2>
              <p className="mt-1 text-muted">
                Your bank shows {seenKobo !== null ? naira(seenKobo) : "your balance"}. The app expected at least {naira(expectedKobo)}. All good.
              </p>
            </>
          ) : (
            <>
              <IconShieldX size={48} stroke={1.5} className="mx-auto text-red" />
              <h2 className="mt-2 text-2xl font-extrabold">Check flagged on {completedOn ? dayLabel(completedOn) : ""}</h2>
              <p className="mt-1 font-semibold text-red">
                {gap !== null && gap > 0 ? `Your bank shows ${naira(gap)} less than the app.` : "We couldn't match your balance."}
              </p>
              <p className="mt-1 text-sm text-muted">
                App balance {naira(expectedKobo)}
                {seenKobo !== null ? ` · bank ${naira(seenKobo)}` : ""}
              </p>
            </>
          )}
        </section>
        {status === "flagged" && (
          <section className="card space-y-3">
            <h3 className="font-bold">Fix the gap</h3>
            <p className="text-sm text-muted">If you took money out and didn&apos;t log it, log it now. Or add a note explaining the difference.</p>
            <Link href="/savings?takeOut=1" className="btn-primary w-full">
              Log a withdrawal
            </Link>
            {noteSaved ? (
              <p className="text-sm font-semibold text-green">Note saved.</p>
            ) : (
              <FormBody
                fields={[{ name: "note", label: "Add a note", type: "textarea", required: true }]}
                initial={{ note }}
                submitLabel="Save note"
                onSubmit={(v) => addCheckNote({ id, note: v.note })}
                onDone={() => setNoteSaved(true)}
              />
            )}
          </section>
        )}
        <Link href="/savings" className="btn-soft w-full">
          Back to Savings
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <section className="card">
        <h2 className="text-xl font-bold">Show us your balance</h2>
        <p className="mt-1 text-muted">
          Every so often we ask for a quick check, so your savings in the app stay true. Upload a balance screenshot or a bank statement PDF.
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-muted">App savings balance</dt>
          <dd className="text-right font-bold">{naira(expectedKobo)}</dd>
          <dt className="text-muted">Passes if your bank shows</dt>
          <dd className="text-right font-bold">{naira(expectedKobo)} or more</dd>
          <dt className="text-muted">{status === "overdue" ? "Was due" : "Due by"}</dt>
          <dd className={`text-right font-bold ${status === "overdue" ? "text-red" : ""}`}>{dayLabel(dueBy)}</dd>
        </dl>
      </section>
      <section className="card">
        <VerifyPanel
          allowPdf
          evaluate={(r) => ({
            ...checkBalance({ expectedBalanceKobo: expectedKobo, balanceSeenKobo: r.balanceKobo, last4Found: r.last4Found }),
            amountSeenKobo: null,
            balanceSeenKobo: r.balanceKobo,
          })}
          onSave={(p) => completeCheck({ id, result: p.result, balanceSeenKobo: p.balanceSeenKobo, method: p.method })}
          onDone={() => window.location.reload()}
        />
      </section>
    </div>
  );
}
