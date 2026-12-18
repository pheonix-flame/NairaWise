import { SEGMENT_COLOR } from "@/lib/labels";
import type { Segment } from "@/lib/plan";

export function SegBar({
  segments,
  totalKobo,
  track = "var(--soft)",
  height = "h-2.5",
  label,
}: {
  segments: Segment[];
  totalKobo: number;
  track?: string;
  height?: string;
  label?: string;
}) {
  const used = segments.reduce((a, s) => a + s.amountKobo, 0);
  const denom = Math.max(totalKobo, used, 1);
  return (
    <div className={`flex w-full gap-0.5 overflow-hidden rounded-full ${height}`} style={{ background: track }} role="img" aria-label={label}>
      {segments.map((s) => (
        <div key={s.key} style={{ width: `${(s.amountKobo / denom) * 100}%`, background: SEGMENT_COLOR[s.key] }} className="h-full first:rounded-l-full" />
      ))}
    </div>
  );
}
