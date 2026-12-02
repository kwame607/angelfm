import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/env";

export interface WorldHeadline {
  id: string;
  title: string;
  summary: string;
  link: string;
  publishedAt: string;
  sourceName: string;
  creditText: string;
  creditUrl: string;
}

interface Row {
  id: string; title: string; summary: string; link: string; published_at: string;
  news_feeds: { name: string; credit_text: string; credit_url: string } | null;
}

/** Latest headlines from enabled feeds (RLS hides disabled feeds). Returns [] when nothing is available. */
export async function getWorldHeadlines(limit = 30): Promise<WorldHeadline[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("world-news");
  if (!isSupabaseConfigured()) return [];
  try {
    const { data, error } = await createPublicClient()
      .from("feed_items")
      .select("id,title,summary,link,published_at,news_feeds!inner(name,credit_text,credit_url)")
      .order("published_at", { ascending: false })
      .limit(limit)
      .overrideTypes<Row[], { merge: false }>();
    if (error || !data) return [];
    return data.filter((r) => r.news_feeds).map((r) => ({
      id: r.id, title: r.title, summary: r.summary, link: r.link, publishedAt: r.published_at,
      sourceName: r.news_feeds!.name, creditText: r.news_feeds!.credit_text, creditUrl: r.news_feeds!.credit_url,
    }));
  } catch {
    return [];
  }
}
