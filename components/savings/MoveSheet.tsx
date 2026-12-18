"use client";

import { markMoved } from "@/lib/actions/savings";
import { naira } from "@/lib/money";
import { checkDeposit, TOLERANCE_KOBO } from "@/lib/verify-rules";
import { Sheet } from "@/components/ui/Sheet";
import { VerifyPanel } from "./VerifyPanel";

export function MoveSheet({
  open,
  onClose,
  depositId,
  amountKobo,
  expectedBalanceKobo,
  alreadyMoved,
}: {
  open: boolean;
  onClose: () => void;
  depositId: string;
  amountKobo: number;
  expectedBalanceKobo: number;
  alreadyMoved: boolean;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={alreadyMoved ? "Verify your savings" : "I've moved it"}>
      <p className="mb-4 text-muted">
        Show us a bank screenshot with the {naira(amountKobo)} you moved and your new balance. We expect a balance of at least {naira(expectedBalanceKobo)}.
      </p>
      {open && (
        <VerifyPanel
          allowPdf={false}
          evaluate={(r) => {
            const v = checkDeposit({
              acceptedKobo: amountKobo,
              expectedBalanceKobo,
              amountsSeen: r.amountsKobo,
              balanceSeenKobo: r.balanceKobo,
              last4Found: r.last4Found,
            });
            const match = r.amountsKobo.find((a) => Math.abs(a - amountKobo) <= TOLERANCE_KOBO) ?? null;
            return { ...v, amountSeenKobo: match, balanceSeenKobo: r.balanceKobo };
          }}
          onSave={(p) => markMoved({ id: depositId, result: p.result, amountSeenKobo: p.amountSeenKobo, balanceSeenKobo: p.balanceSeenKobo })}
          onSkip={alreadyMoved ? undefined : () => markMoved({ id: depositId })}
          skipLabel="Save without a screenshot (unverified)"
          onDone={onClose}
        />
      )}
    </Sheet>
  );
}
