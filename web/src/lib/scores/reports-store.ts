import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildMatchReport, reportableFixtures } from "./report.ts";
import { isWatchedMatch } from "./watchlist.ts";
import type { Fixture, GoalEvent } from "./types.ts";

const AUTHOR = "Angel FM Sports Desk";
/** Most new match reports per run, to protect the scores plan's daily call allowance. The rest are done on the next run. */
const MAX_NEW_PER_RUN = 8;

/**
 * Publishes a news story for each finished match we cover (Ghana league, Black
 * Stars and the big clubs). Stories contain only what the scores feed says:
 * teams, score, scorers and minutes. A match that already has an article
 * (published, or one the newsroom wrote or edited) is left alone, so nothing is
 * ever overwritten. `getGoals` returns the match's goals, or null when they could
 * not be fetched right now; big-club matches then wait for the next run so the
 * story is not published without its scorers.
 * Returns how many new stories were published.
 */
export async function publishMatchReports(
  fixtures: Fixture[],
  getGoals: (fixtureId: number) => Promise<GoalEvent[] | null>,
): Promise<number> {
  const todo = reportableFixtures(fixtures);
  if (!todo.length) return 0;
  const db = createAdminClient();

  const slugs = todo.map((f) => `match-${f.id}`);
  const { data: existing, error: exErr } = await db.from("news_articles").select("slug").in("slug", slugs);
  if (exErr) throw new Error(exErr.message);
  const have = new Set((existing ?? []).map((r) => r.slug as string));
  const fresh = todo.filter((f) => !have.has(`match-${f.id}`)).slice(0, MAX_NEW_PER_RUN);
  if (!fresh.length) return 0;

  const { data: cat, error: catErr } = await db.from("categories").select("id").eq("slug", "sports").maybeSingle();
  if (catErr) throw new Error(catErr.message);
  let categoryId = cat?.id as string | undefined;
  if (!categoryId) {
    const { data, error } = await db.from("categories").insert({ name: "Sports", slug: "sports" }).select("id").single();
    if (error) throw new Error(error.message);
    categoryId = data.id as string;
  }

  const publishedAt = new Date().toISOString();
  const rows = [];
  for (const f of fresh) {
    const goals = await getGoals(f.id);
    if (goals === null && isWatchedMatch(f)) continue; // try again next run, with scorers
    const r = buildMatchReport(f, goals);
    rows.push({
      slug: r.slug, title: r.title, excerpt: r.excerpt, body_html: r.bodyHtml,
      category_id: categoryId, author_name: AUTHOR, status: "published", published_at: publishedAt, image_alt: "",
    });
  }
  if (!rows.length) return 0;
  const { data, error } = await db.from("news_articles").upsert(rows, { onConflict: "slug", ignoreDuplicates: true }).select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}
