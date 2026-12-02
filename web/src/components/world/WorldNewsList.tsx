import type { WorldHeadline } from "@/lib/feeds/public";
import { formatDate } from "@/lib/format";

/**
 * World headlines: one featured card, then a plain list. Publishers' photos are
 * not ours to reuse, so the featured card uses our own world map instead
 * (public/brand/world-map.svg, Natural Earth public-domain data, Accra marked).
 * Every item is headline + short summary + a link out, nothing copied.
 */

function WorldTag() {
  return (
    <span className="inline-block rounded-full bg-angel-gold px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
      World news
    </span>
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
  return (
    <article
      className="group relative isolate overflow-hidden rounded-[1.75rem] text-white"
      style={{ backgroundColor: "var(--color-navy)", backgroundImage: "radial-gradient(circle at 85% 15%, rgba(244,180,0,0.35), transparent 55%)" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- our own static SVG; nothing to optimise */}
      <img
        src="/brand/world-map.svg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-full w-auto max-w-none -translate-x-1/2 sm:left-auto sm:right-0 sm:translate-x-0"
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy/90 via-navy/40 to-transparent sm:from-navy sm:via-navy/60" />
      <div className="relative flex min-h-[20rem] flex-col justify-end p-5 sm:min-h-[24rem] sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <WorldTag />
          <a
            href={h.creditUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur transition-colors hover:bg-white/25"
          >
            {h.creditText}
          </a>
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

function WorldRow({ item: h }: { item: WorldHeadline }) {
  return (
    <li className="group relative py-5">
      <p className="text-xs font-semibold text-muted">
        <span className="font-bold text-accent">World news</span>
        <span aria-hidden> · </span>
        {h.creditText}
        <span aria-hidden> · </span>
        <time dateTime={h.publishedAt}>{formatDate(h.publishedAt)}</time>
      </p>
      <h3 className="mt-1 text-lg font-bold leading-snug sm:text-xl">
        <ReadLink h={h} className="decoration-2 underline-offset-4 group-hover:underline" />
      </h3>
      {h.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{h.summary}</p>}
    </li>
  );
}

export function WorldNewsList({ items }: { items: WorldHeadline[] }) {
  const [lead, ...rest] = items;
  if (!lead) return null;
  return (
    <div className="space-y-10">
      <WorldLead item={lead} />
      {rest.length > 0 && (
        <section aria-labelledby="more-world-heading" className="max-w-4xl">
          <h2 id="more-world-heading" className="border-b-2 border-body pb-2 text-xl font-extrabold">More world headlines</h2>
          <ul className="divide-y divide-rule">
            {rest.map((h) => <WorldRow key={h.id} item={h} />)}
          </ul>
        </section>
      )}
    </div>
  );
}
