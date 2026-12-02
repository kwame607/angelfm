import type { WorldHeadline } from "@/lib/feeds/public";
import { formatDate } from "@/lib/format";

/** Headline + short summary + link out. No images, no article text. */
export function WorldNewsList({ items }: { items: WorldHeadline[] }) {
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-3xl border border-rule bg-surface">
      {items.map((h) => (
        <li key={h.id} className="px-4 py-4 sm:px-5">
          <p className="text-xs font-semibold text-muted">
            <a href={h.creditUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">{h.creditText}</a>
            <span aria-hidden> · </span>
            <time dateTime={h.publishedAt}>{formatDate(h.publishedAt)}</time>
          </p>
          <h2 className="mt-1 text-lg font-extrabold leading-snug">
            <a href={h.link} target="_blank" rel="noopener noreferrer" className="hover:text-accent hover:underline">{h.title}</a>
          </h2>
          {h.summary && <p className="mt-1 text-muted">{h.summary}</p>}
          <a href={h.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-semibold text-accent hover:underline">
            Read at {h.creditText}<span className="sr-only"> (opens in a new tab)</span> →
          </a>
        </li>
      ))}
    </ul>
  );
}
