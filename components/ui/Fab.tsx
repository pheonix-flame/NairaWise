"use client";

import { IconPlus } from "@tabler/icons-react";

export function Fab({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg active:scale-95 wide:bottom-8"
    >
      <IconPlus size={28} stroke={2} />
    </button>
  );
}
