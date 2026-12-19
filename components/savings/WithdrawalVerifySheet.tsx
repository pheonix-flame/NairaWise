"use client";

import { verifyWithdrawal } from "@/lib/actions/savings";
import { naira } from "@/lib/money";
import { checkWithdrawal } from "@/lib/verify-rules";
import { Sheet } from "@/components/ui/Sheet";
import { VerifyPanel } from "./VerifyPanel";

export function WithdrawalVerifySheet({
  open,
  onClose,
  withdrawalId,
  amountKobo,
  expectedBalanceKobo,
}: {
  open: boolean;
  onClose: () => void;
  withdrawalId: string;
  amountKobo: number;
  expectedBalanceKobo: number;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Check the withdrawal">
      <p className="mb-4 text-muted">
        Saved: {naira(amountKobo)} taken out. Now show us a bank screenshot of it. We check it&apos;s not more than you entered and your balance is at least {naira(expectedBalanceKobo)}.
      </p>
      {open && (
        <VerifyPanel
          allowPdf={false}
          evaluate={(r) => ({
            ...checkWithdrawal({
              enteredKobo: amountKobo,
              amountTakenSeenKobo: r.amountOutKobo,
              expectedBalanceKobo,
              balanceSeenKobo: r.balanceKobo,
              last4Found: r.last4Found,
            }),
            amountSeenKobo: r.amountOutKobo,
            balanceSeenKobo: r.balanceKobo,
          })}
          onSave={(p) => verifyWithdrawal({ id: withdrawalId, result: p.result, amountSeenKobo: p.amountSeenKobo, balanceSeenKobo: p.balanceSeenKobo })}
          onSkip={async () => ({ ok: true })}
          skipLabel="Verify later"
          onDone={onClose}
        />
      )}
    </Sheet>
  );
}
