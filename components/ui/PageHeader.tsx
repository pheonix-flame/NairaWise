import Image from "next/image";
import { AmountToggle } from "@/components/AmountShield";

export function PageHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          <Image src="/icons/icon-192.png" alt="" width={20} height={20} className="rounded-md wide:hidden" />
          My money plan
        </p>
        <div className="flex items-center gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <AmountToggle />
        </div>
      </div>
      {right}
    </div>
  );
}
