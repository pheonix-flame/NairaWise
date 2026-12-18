import { TabBar } from "@/components/TabBar";
import { requireUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUserId();
  return (
    <>
      <TabBar />
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-28 wide:px-6 wide:pt-6 wide:pb-12">{children}</main>
    </>
  );
}
