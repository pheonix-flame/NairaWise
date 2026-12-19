import { floorToThousand } from "./money";

export interface ExtraPayAdvice {
  amountKobo: number;
  coverShortfall: number;
  rentTopUp: number;
  save: number;
  enjoy: number;
}

export function adviseExtraPay(amountKobo: number, freeKobo: number, rentBehindKobo: number): ExtraPayAdvice {
  const freeWithout = freeKobo - amountKobo;
  const coverShortfall = Math.min(amountKobo, Math.max(0, -freeWithout));
  let rest = amountKobo - coverShortfall;
  const rentTopUp = Math.min(rest, Math.max(0, rentBehindKobo));
  rest -= rentTopUp;
  const save = floorToThousand(rest / 2);
  return { amountKobo, coverShortfall, rentTopUp, save, enjoy: rest - save };
}
