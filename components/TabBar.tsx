"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHome, IconUsers, IconCreditCard, IconPigMoney, IconSettings } from "@tabler/icons-react";

const tabs = [
  { href: "/", label: "Home", Icon: IconHome },
  { href: "/people", label: "People", Icon: IconUsers },
  { href: "/loans", label: "Loans", Icon: IconCreditCard },
  { href: "/savings", label: "Savings", Icon: IconPigMoney },
  { href: "/setup", label: "Setup", Icon: IconSettings },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function TabBar() {
  const pathname = usePathname();
  return (
    <>
      <header className="sticky top-0 z-30 hidden border-b border-line bg-card/90 backdrop-blur wide:block">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-6 py-3">
          <Link href="/" className="mr-6 flex items-center gap-2 text-lg font-extrabold">
            <Image src="/icons/icon-192.png" alt="" width={32} height={32} className="rounded-ctl" />
            NairaWise
          </Link>
          {tabs.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-ctl px-4 font-semibold ${
                  active ? "bg-accent text-on-accent" : "text-muted hover:bg-soft"
                }`}
              >
                <Icon size={20} stroke={1.75} />
                {label}
              </Link>
            );
          })}
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur wide:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <Icon size={24} stroke={1.75} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
