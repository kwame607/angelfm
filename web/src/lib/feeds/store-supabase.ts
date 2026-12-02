import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FeedRow, FeedStore } from "./ingest.ts";

/** Writes headlines and feed status with the service-role key (clients cannot write these tables). */
export function createFeedStore(): FeedStore {
  const db = createAdminClient();
  return {
    async saveItems(feedId, items, fetchedAt) {
      if (items.length === 0) return;
      const { error } = await db.from("feed_items").upsert(
        items.map((i) => ({ feed_id: feedId, guid: i.guid, title: i.title, summary: i.summary, link: i.link, published_at: i.publishedAt, fetched_at: fetchedAt.toISOString() })),
        { onConflict: "feed_id,guid" },
      );
      if (error) throw new Error("could not save headlines");
    },
    async markFeed(feedId, result, at, keepSince) {
      const patch = result.ok
        ? { last_fetched_at: at.toISOString(), last_success_at: at.toISOString(), last_error: null }
        : { last_fetched_at: at.toISOString(), last_error: result.error.slice(0, 300) };
      const { error } = await db.from("news_feeds").update(patch).eq("id", feedId);
      if (error) throw new Error("could not record feed status");
      // Housekeeping: drop headlines older than the retention window.
      await db.from("feed_items").delete().eq("feed_id", feedId).lt("published_at", keepSince.toISOString());
    },
  };
}

/** Feeds the scheduled job should refresh. */
export async function listEnabledFeeds(): Promise<FeedRow[]> {
  const { data, error } = await createAdminClient().from("news_feeds").select("id,source_key,feed_url").eq("enabled", true);
  if (error) throw new Error("could not list feeds");
  return (data ?? []).map((f) => ({ id: f.id, sourceKey: f.source_key, feedUrl: f.feed_url }));
}
