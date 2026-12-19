"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { Sheet } from "@/components/ui/Sheet";
import { lockAmounts, unlockAmounts } from "@/lib/actions/amounts";
import { AMOUNT_PATTERN, PIN_MAX } from "@/lib/amount-lock-rules";

type Shield = { enabled: boolean; locked: boolean; openUnlock: () => void; hideNow: () => void };

const ShieldContext = createContext<Shield>({ enabled: false, locked: false, openUnlock: () => {}, hideNow: () => {} });

export const useAmountShield = () => useContext(ShieldContext);

const HIGHLIGHT = "nw-amounts";
const MARK = "data-nw-amount";

type HighlightApi = { set(name: string, h: unknown): void; delete(name: string): void };
type HighlightCtor = new (...ranges: Range[]) => unknown;

function highlightApi(): { api: HighlightApi; Highlight: HighlightCtor } | null {
  const css = (globalThis as { CSS?: { highlights?: HighlightApi } }).CSS;
  const Highlight = (globalThis as { Highlight?: HighlightCtor }).Highlight;
  return css?.highlights && Highlight ? { api: css.highlights, Highlight } : null;
}

/** Finds every ₦ amount in the text under root. Text inside inputs isn't text nodes, so CSS handles those. */
function amountRanges(root: HTMLElement) {
  const ranges: Range[] = [];
  const parents = new Set<Element>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    if (!text.includes("₦")) continue;
    for (const m of text.matchAll(AMOUNT_PATTERN)) {
      const r = document.createRange();
      r.setStart(node, m.index ?? 0);
      r.setEnd(node, (m.index ?? 0) + m[0].length);
      ranges.push(r);
    }
    if (node.parentElement) parents.add(node.parentElement);
  }
  return { ranges, parents };
}

/**
 * Blurs money amounts across the app until the PIN is typed.
 * Numbers in their own boxes, inputs and charts are blurred with CSS; amounts inside sentences
 * are covered with a highlight (or, on older browsers, the whole sentence is blurred).
 * The page stays hidden until the first cover is in place, so amounts never flash on load.
 */
export function AmountShield({ enabled, locked, until, children }: { enabled: boolean; locked: boolean; until: number; children: React.ReactNode }) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!locked);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [, start] = useTransition();

  useEffect(() => {
    const root = ref.current;
    if (!locked || !root) {
      setReady(true);
      return;
    }
    const hl = highlightApi();
    let marked: Element[] = [];
    const cover = () => {
      const { ranges, parents } = amountRanges(root);
      if (hl) {
        hl.api.set(HIGHLIGHT, new hl.Highlight(...ranges));
      } else {
        for (const el of marked) if (!parents.has(el)) el.removeAttribute(MARK);
        for (const el of parents) el.setAttribute(MARK, "");
        marked = [...parents];
      }
    };
    cover();
    setReady(true);
    let frame = 0;
    const observer = new MutationObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        cover();
      });
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      hl?.api.delete(HIGHLIGHT);
      for (const el of marked) el.removeAttribute(MARK);
    };
  }, [locked]);

  // Hide again when the unlock runs out.
  useEffect(() => {
    if (!enabled || locked || !until) return;
    const t = setTimeout(() => router.refresh(), Math.max(0, until - Date.now()) + 500);
    return () => clearTimeout(t);
  }, [enabled, locked, until, router]);

  const openUnlock = useCallback(() => setUnlockOpen(true), []);
  const hideNow = useCallback(
    () =>
      start(async () => {
        await lockAmounts();
        router.refresh();
      }),
    [router],
  );

  return (
    <ShieldContext.Provider value={{ enabled, locked, openUnlock, hideNow }}>
      <div ref={ref} data-hide-amounts={locked ? "" : undefined} data-shield-ready={ready ? "" : undefined}>
        {children}
      </div>
      {enabled && <UnlockSheet open={unlockOpen} onClose={() => setUnlockOpen(false)} />}
    </ShieldContext.Provider>
  );
}

function UnlockSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const close = () => {
    setPin("");
    setError(null);
    onClose();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const res = await unlockAmounts(pin);
      if (!res.ok) {
        setPin("");
        return setError(res.error);
      }
      close();
      router.refresh();
    });
  };

  return (
    <Sheet open={open} onClose={close} title="Show amounts">
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-muted">Type your PIN to show amounts for 15 minutes.</p>
        <label htmlFor="unlock-pin" className="label">
          PIN
        </label>
        <input
          id="unlock-pin"
          type="password"
          className="input"
          autoComplete="off"
          maxLength={PIN_MAX}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "unlock-error" : undefined}
        />
        {error && (
          <p id="unlock-error" className="text-sm font-semibold text-red" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full" disabled={pending || !pin}>
          {pending ? "Checking…" : "Show amounts"}
        </button>
        <p className="text-xs text-muted">Forgot it? Sign out, sign in again with an email code, then turn this off in Setup within 15 minutes.</p>
      </form>
    </Sheet>
  );
}

/** Eye button next to the page title: show amounts (asks for the PIN) or hide them again. */
export function AmountToggle() {
  const { enabled, locked, openUnlock, hideNow } = useAmountShield();
  if (!enabled) return null;
  return (
    <button
      type="button"
      onClick={locked ? openUnlock : hideNow}
      className="btn-soft size-10 min-h-10 shrink-0 px-0"
      aria-label={locked ? "Show amounts" : "Hide amounts"}
      title={locked ? "Show amounts" : "Hide amounts"}
    >
      {locked ? <IconEye size={20} stroke={1.75} /> : <IconEyeOff size={20} stroke={1.75} />}
    </button>
  );
}
