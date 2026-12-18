"use client";

import { markMoved } from "@/lib/actions/savings";
import { naira } from "@/lib/money";
import { Sheet } from "@/components/ui/Sheet";
import { useAction } from "@/components/ui/bits";

export function MoveSheet({
  open,
  onClose,
  depositId,
  amountKobo,
  alreadyMoved,
}: {
  open: boolean;
  onClose: () => void;
  depositId: string;
  amountKobo: number;
  expectedBalanceKobo: number;
  alreadyMoved: boolean;
}) {
  const act = useAction();
  return (
    <Sheet open={open} onClose={onClose} title={alreadyMoved ? "Verify your savings" : "I've moved it"}>
      <p className="mb-4 text-muted">Moved {naira(amountKobo)} into your savings account?</p>
      {act.error && <p className="mb-2 text-sm font-semibold text-red">{act.error}</p>}
      <button type="button" className="btn-primary w-full" disabled={act.pending} onClick={() => act.go(() => markMoved({ id: depositId }), onClose)}>
        Yes, mark it moved
      </button>
    </Sheet>
  );
}
