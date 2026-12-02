import type { WorldHeadline } from "@/lib/feeds/public";
import { formatDate } from "@/lib/format";

/**
 * World headlines styled like the newsroom's own cards. Publishers' photos are
 * not ours to reuse, so each card carries a designed colour panel instead of
 * an image: headline + short summary + a link out, nothing copied.
 */

const PANELS = [
  { base: "var(--color-navy)", glow: "rgba(244,180,0,0.45)" },
  { base: "var(--color-ink-soft)", glow: "rgba(214,40,40,0.5)" },
  { base: "var(--color-navy-soft)", glow: "rgba(255,216,102,0.4)" },
] as const;

function panelFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PANELS[h % PANELS.length];
}

function Globe({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="32" cy="32" r="28" />
      <ellipse cx="32" cy="32" rx="12" ry="28" />
      <path d="M4 32h56M8 18h48M8 46h48" />
    </svg>
  );
}

function WorldTag({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-block rounded-full bg-angel-gold px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-black ${className}`}>
      World news
    </span>
  );
}

function SourceChip({ h, onDark = false }: { h: WorldHeadline; onDark?: boolean }) {
  return (
    <a
      href={h.creditUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`relative z-10 inline-block rounded-full px-3 py-1 text-xs font-bold transition-colors ${
        onDark ? "bg-white/15 text-white backdrop-blur hover:bg-white/25" : "bg-chip text-body hover:bg-rule"
      }`}
    >
      {h.creditText}
    </a>
  );
}

function ReadLink({ h, className = "" }: { h: WorldHeadline; className?: string }) {
  return (
    <a href={h.link} target="_blank" rel="noopener noreferrer" className={`after:absolute after:inset-0 ${className}`}>
      {h.title}
      <span className="sr-only"> (opens {h.creditText} in a new tab)</span>
    </a>
  );
}

export function WorldLead({ item: h }: { item: WorldHeadline }) {
  const p = panelFor(h.id);
  return (
    <article
      className="group relative isolate overflow-hidden rounded-[1.75rem] text-white"
      style={{ backgroundColor: p.base, backgroundImage: `radial-gradient(circle at 85% 15%, ${p.glow}, transparent 55%)` }}
    >
      <Globe className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 text-white/10 sm:h-80 sm:w-80" />
      <div className="relative flex min-h-[18rem] flex-col justify-end p-5 sm:min-h-[22rem] sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <WorldTag />
          <SourceChip h={h} onDark />
          <span className="text-sm text-white/70"><time dateTime={h.publishedAt}>{formatDate(h.publishedAt)}</time></span>
        </div>
        <h2 className="mt-3 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
          <ReadLink h={h} className="decoration-2 underline-offset-4 group-hover:underline" />
        </h2>
        {h.summary && <p className="mt-3 max-w-2xl text-white/80 sm:text-lg">{h.summary}</p>}
        <p className="mt-4 text-sm font-bold text-angel-gold-soft">Read at {h.creditText} <span aria-hidden>↗</span></p>
      </div>
    </article>
  );
}

export function WorldCard({ item: h }: { item: WorldHeadline }) {
  const p = panelFor(h.id);
  return (
    <article className="group relative flex flex-col gap-4">
      <div
        aria-hidden
        className="relative aspect-[2/1] overflow-hidden rounded-2xl sm:aspect-[3/2]"
        style={{ backgroundColor: p.base, backgroundImage: `radial-gradient(circle at 85% 10%, ${p.glow}, transparent 60%)` }}
      >
        <Globe className="absolute -right-6 -top-6 h-40 w-40 text-white/10 transition-transform duration-500 group-hover:scale-110" />
        <WorldTag className="absolute left-4 top-4" />
      </div>
      <div>
        <SourceChip h={h} />
        <h3 className="mt-2.5 text-xl font-bold leading-snug">
          <ReadLink h={h} className="decoration-2 underline-offset-4 group-hover:underline" />
        </h3>
        {h.summary && <p className="mt-2 line-clamp-3 text-sm text-muted">{h.summary}</p>}
        <p className="mt-2 text-xs text-muted"><time dateTime={h.publishedAt}>{formatDate(h.publishedAt)}</time></p>
      </div>
    </article>
  );
}

export function WorldNewsList({ items }: { items: WorldHeadline[] }) {
  const [lead, ...rest] = items;
  if (!lead) return null;
  return (
    <div className="space-y-10">
      <WorldLead item={lead} />
      {rest.length > 0 && (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((h) => <WorldCard key={h.id} item={h} />)}
        </div>
      )}
    </div>
  );
}
