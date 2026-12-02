import type { FeedRowData } from "@/components/admin/FeedManager";
import { timeAgo } from "@/lib/relative-time";

const QUIET_DAYS = 7;

interface FeedDbRow { id: string; name: string; credit_text: string; terms_note: string; enabled: boolean; last_success_at: string | null; last_error: string | null }
interface ItemDbRow { feed_id: string; published_at: string }

/** Turns database rows into what the admin screen shows (items must be newest-first). */
export function buildFeedRows(feeds: FeedDbRow[], items: ItemDbRow[]): FeedRowData[] {
  const newest = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const i of items) {
    counts.set(i.feed_id, (counts.get(i.feed_id) ?? 0) + 1);
    if (!newest.has(i.feed_id)) newest.set(i.feed_id, i.published_at);
  }
  const now = Date.now();
  return feeds.map((f) => {
    const n = newest.get(f.id) ?? null;
    return {
      id: f.id, name: f.name, creditText: f.credit_text, termsNote: f.terms_note, enabled: f.enabled,
      lastSuccessAgo: f.last_success_at ? timeAgo(f.last_success_at, now) : null,
      lastError: f.last_error, newestItemAgo: n ? timeAgo(n, now) : null, itemCount: counts.get(f.id) ?? 0,
      // Fetches fine, but the source has published nothing for a week.
      quiet: !!f.last_success_at && (!n || now - new Date(n).getTime() > QUIET_DAYS * 86_400_000),
    };
  });
}
