import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildMatchReport, reportableFixtures } from "./report.ts";
import type { Fixture } from "./types.ts";

const AUTHOR = "Angel FM Sports Desk";

/**
 * Saves a DRAFT report for each finished Ghana-relevant match. A match that
 * already has an article (draft, edited or published) is left alone, so the
 * newsroom's edits are never overwritten. Returns how many new drafts were made.
 */
export async function saveMatchReportDrafts(fixtures: Fixture[]): Promise<number> {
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

  const rows = todo.map((f) => {
    const r = buildMatchReport(f);
    return {
      slug: r.slug, title: r.title, excerpt: r.excerpt, body_html: r.bodyHtml,
      category_id: categoryId, author_name: AUTHOR, status: "draft", image_alt: "",
    };
  });
  const { data, error } = await db.from("news_articles").upsert(rows, { onConflict: "slug", ignoreDuplicates: true }).select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}
