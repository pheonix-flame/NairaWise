"use client";

import { naira } from "@/lib/money";
import { Sheet } from "@/components/ui/Sheet";

export function WithdrawalVerifySheet({
  open,
  onClose,
  amountKobo,
}: {
  open: boolean;
  onClose: () => void;
  withdrawalId: string;
  amountKobo: number;
  expectedBalanceKobo: number;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Taken out">
      <p className="mb-4 text-muted">Saved: {naira(amountKobo)} taken out of savings.</p>
      <button type="button" className="btn-primary w-full" onClick={onClose}>
        Done
      </button>
    </Sheet>
  );
}
