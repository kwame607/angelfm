import { parseRssDetailed, type FeedItem, type ParseStats } from "./rss.ts";
import { SOURCE_BY_KEY, hostAllowed } from "./sources.ts";

/** A feed row as the ingester needs it. */
export interface FeedRow { id: string; sourceKey: string; feedUrl: string }

export interface FeedStore {
  saveItems(feedId: string, items: FeedItem[], fetchedAt: Date): Promise<void>;
  /** Records the outcome of an attempt and removes items older than `keepSince`. */
  markFeed(feedId: string, result: { ok: true } | { ok: false; error: string }, at: Date, keepSince: Date): Promise<void>;
}

export type FetchFn = (url: string, init: { signal: AbortSignal; headers: Record<string, string>; redirect: "follow" }) =>
  Promise<{ ok: boolean; status: number; url: string; text: () => Promise<string>; headers: { get(name: string): string | null } }>;

export interface IngestDeps { store: FeedStore; fetchFn?: FetchFn; now?: () => Date; timeoutMs?: number }
export interface IngestResult { feedId: string; ok: boolean; saved: number; error?: string; stats?: ParseStats }

const MAX_BYTES = 1_500_000;
const KEEP_DAYS = 30;

/** Short, safe-to-display reason; never includes response bodies. */
function failure(msg: string): never {
  throw new Error(msg);
}

export async function ingestFeed(feed: FeedRow, deps: IngestDeps): Promise<IngestResult> {
  const now = deps.now ?? (() => new Date());
  const at = now();
  const keepSince = new Date(at.getTime() - KEEP_DAYS * 86_400_000);
  const fetchFn: FetchFn = deps.fetchFn ?? ((u, i) => fetch(u, i));
  try {
    const source = SOURCE_BY_KEY.get(feed.sourceKey);
    if (!source) failure("source is not on the allow-list");
    let url: URL;
    try { url = new URL(feed.feedUrl); } catch { return failure("feed address is invalid"); }
    if (url.protocol !== "https:" || !hostAllowed(url.hostname, source.hosts)) failure("feed address is not allowed for this source");

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 8000);
    let xml: string;
    try {
      const res = await fetchFn(url.toString(), { signal: ctl.signal, redirect: "follow", headers: { accept: "application/rss+xml, application/xml, text/xml", "user-agent": "AngelFM-NewsReader/1.0 (+https://angelfm.com)" } });
      if (!res.ok) failure(`the source answered HTTP ${res.status}`);
      // A redirect must not lead us off the source's own domain.
      try { if (!hostAllowed(new URL(res.url).hostname, source.hosts)) failure("the source redirected somewhere else"); } catch (e) { if (e instanceof Error && e.message.startsWith("the source")) throw e; }
      const len = Number(res.headers.get("content-length") ?? 0);
      if (len > MAX_BYTES) failure("the feed is too large");
      xml = await res.text();
      if (xml.length > MAX_BYTES) failure("the feed is too large");
    } finally {
      clearTimeout(timer);
    }

    let items: FeedItem[];
    let stats: ParseStats;
    try { ({ items, stats } = parseRssDetailed(xml, { hosts: source.hosts, now: at })); } catch { return failure("the response was not a readable RSS feed"); }
    await deps.store.saveItems(feed.id, items, at);
    await deps.store.markFeed(feed.id, { ok: true }, at, keepSince);
    return { feedId: feed.id, ok: true, saved: items.length, stats };
  } catch (e) {
    const known = e instanceof Error && !(e.name === "AbortError") ? e.message : e instanceof Error && e.name === "AbortError" ? "the source took too long to answer" : "unexpected error";
    const error = known.slice(0, 200);
    try { await deps.store.markFeed(feed.id, { ok: false, error }, at, keepSince); } catch { /* keep the original error */ }
    return { feedId: feed.id, ok: false, saved: 0, error };
  }
}

export async function ingestAll(feeds: FeedRow[], deps: IngestDeps): Promise<IngestResult[]> {
  const out: IngestResult[] = [];
  for (const f of feeds) out.push(await ingestFeed(f, deps)); // one at a time: gentle on the sources
  return out;
}
