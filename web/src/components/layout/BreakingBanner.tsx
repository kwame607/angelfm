"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { activeBreaking, type BreakingItem } from "@/lib/breaking";

const KEY = "breaking-dismissed";
const ROTATE_MS = 7000;

function readDismissed(): string[] {
  try { return JSON.parse(window.sessionStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

/**
 * Breaking-news pill that floats just under the site header. It shows only stories the
 * editor flagged and that have not expired (re-checked here, so it clears itself even if
 * the page was cached). With several stories it rotates through them, pausing while the
 * visitor points at it, and not at all for people who prefer reduced motion. Visitors can
 * dismiss it for the rest of their visit. It floats over the page, so it never moves the
 * layout.
 */
export function BreakingBanner({ items }: { items: BreakingItem[] }) {
  const [now, setNow] = useState<Date | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => { setNow(new Date()); setDismissed(readDismissed()); }, 0);
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setCalm(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    return () => { window.clearTimeout(t); window.clearInterval(id); mq.removeEventListener("change", onMq); };
  }, []);

  const shown = activeBreaking(items, now ?? new Date(0), dismissed);
  // Before the first browser check, render what the server sent (expiry is then confirmed on mount).
  const list = now ? shown : items.slice(0, 3);
  const count = list.length;

  useEffect(() => {
    if (count < 2 || paused || calm) return;
    const id = window.setInterval(() => setIndex((i) => i + 1), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [count, paused, calm]);

  // Lets the home hero leave room for the pill on phones (see .hero-pad in globals.css).
  useEffect(() => {
    const root = document.documentElement;
    if (count > 0) root.dataset.breaking = "true"; else delete root.dataset.breaking;
    return () => { delete root.dataset.breaking; };
  }, [count]);

  if (count === 0) return null;
  const current = list[index % count];

  const dismiss = () => {
    const next = [...dismissed, ...list.map((i) => i.slug)];
    setDismissed(next);
    try { window.sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: dismissal lasts until reload */ }
  };

  return (
    // On the home page (the one with the hero) CSS makes the pill float over the hero; elsewhere it takes its own row.
    <div className="breaking-wrap px-3 pb-3 pt-2 sm:px-6">
      <section
        aria-label="Breaking news"
        data-testid="breaking-banner"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className={`breaking-pill mx-auto flex w-full max-w-3xl items-center gap-2.5 rounded-3xl border border-angel-gold/40 bg-[#121316]/95 py-1.5 pl-2 pr-1.5 text-on-ink shadow-[0_12px_32px_-10px_rgba(0,0,0,0.7)] backdrop-blur sm:gap-3 sm:rounded-full sm:pl-2.5`}
      >
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#d62828] px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.12em] text-white">
          <span aria-hidden className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
          Breaking
        </span>
        <Link
          key={current.slug}
          href={`/news/${current.slug}`}
          className="breaking-swap group flex min-w-0 flex-1 items-center gap-3 rounded-full text-sm font-semibold"
        >
          <span className="line-clamp-2 min-w-0 flex-1 group-hover:underline sm:line-clamp-1">{current.title}</span>
          <span aria-hidden className="hidden shrink-0 rounded-full bg-angel-gold px-3.5 py-1 text-sm font-bold text-ink sm:inline">Read</span>
        </Link>
        {count > 1 && (
          <span aria-hidden className="hidden shrink-0 text-xs tabular-nums text-on-ink-muted sm:inline">{(index % count) + 1}/{count}</span>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss breaking news"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg leading-none text-on-ink-muted transition-colors hover:bg-white/10 hover:text-on-ink"
        >
          ×
        </button>
      </section>
    </div>
  );
}
