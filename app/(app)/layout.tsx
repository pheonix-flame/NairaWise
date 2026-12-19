import { TabBar } from "@/components/TabBar";
import { AmountShield } from "@/components/AmountShield";
import { getProfile } from "@/lib/data";
import { unlockedUntil } from "@/lib/amount-lock";
import { requireUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await requireUserId();
  const profile = await getProfile(userId);
  const until = profile.hideAmounts ? await unlockedUntil(userId) : 0;
  const locked = profile.hideAmounts && until === 0;
  return (
    <>
      <TabBar />
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-28 wide:px-6 wide:pt-6 wide:pb-12">
        <AmountShield enabled={profile.hideAmounts} locked={locked} until={until}>
          {children}
        </AmountShield>
      </main>
    </>
  );
}
