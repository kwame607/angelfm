import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildMatchReport, reportableFixtures } from "./report.ts";
import type { Fixture } from "./types.ts";

const AUTHOR = "Angel FM Sports Desk";

/**
 * Publishes a short factual report for each finished Ghana-relevant match. The
 * reports contain only the result (teams, score, competition, date), so they go
 * straight to the site. A match that already has an article (published, or one the
 * newsroom wrote or edited) is left alone, so nothing is ever overwritten.
 * Returns how many new reports were published.
 */
export async function publishMatchReports(fixtures: Fixture[]): Promise<number> {
  const todo = reportableFixtures(fixtures);
  if (!todo.length) return 0;
  const db = createAdminClient();

  const { data: cat, error: catErr } = await db.from("categories").select("id").eq("slug", "sports").maybeSingle();
  if (catErr) throw new Error(catErr.message);
  let categoryId = cat?.id as string | undefined;
  if (!categoryId) {
    const { data, error } = await db.from("categories").insert({ name: "Sports", slug: "sports" }).select("id").single();
    if (error) throw new Error(error.message);
    categoryId = data.id as string;
  }

  const publishedAt = new Date().toISOString();
  const rows = todo.map((f) => {
    const r = buildMatchReport(f);
    return {
      slug: r.slug, title: r.title, excerpt: r.excerpt, body_html: r.bodyHtml,
      category_id: categoryId, author_name: AUTHOR, status: "published", published_at: publishedAt, image_alt: "",
    };
  });
  const { data, error } = await db.from("news_articles").upsert(rows, { onConflict: "slug", ignoreDuplicates: true }).select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}
