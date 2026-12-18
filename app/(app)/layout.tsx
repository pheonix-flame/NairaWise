import { TabBar } from "@/components/TabBar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TabBar />
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-28 wide:px-6 wide:pt-6 wide:pb-12">{children}</main>
    </>
  );
}
