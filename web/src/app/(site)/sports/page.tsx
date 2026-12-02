import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getLatestArticles } from "@/lib/content";
import { ArticleCard } from "@/components/news/ArticleCard";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ScoresBoard } from "@/components/scores/ScoresBoard";
import { StandingsTable } from "@/components/scores/StandingsTable";
import { STANDINGS_LEAGUES } from "@/lib/scores/leagues.ts";
import { ghanaDate } from "@/lib/scores/logic.ts";
import { getScoresDisplay, loadFixtures } from "@/lib/scores/server";

export const metadata: Metadata = {
  title: "Sports",
  description: "Sports on Angel 96.1 FM: football scores (Ghana Premier League, Europe's top five leagues, European cups, the Black Stars) and the latest sports news.",
  alternates: { canonical: "/sports" },
};

async function Board() {
  await connection(); // today's date and live scores must be read per request
  const today = ghanaDate(new Date());
  const out = await loadFixtures(today);
  const initial =
    out.state === "ok" ? ({ status: "ok", data: out.data } as const)
    : out.state === "not_configured" ? ({ status: "error", code: "not_configured" } as const)
    : ({ status: "error", code: out.code } as const);
  const { windowDays, showTables } = getScoresDisplay();
  return (
    <>
      <ScoresBoard today={today} initial={initial} windowDays={windowDays} />
      {showTables && (
        <section className="mt-14" aria-labelledby="tables-heading">
          <h2 id="tables-heading" className="mb-5 text-2xl font-extrabold">League tables</h2>
          <StandingsTable options={STANDINGS_LEAGUES.map((l) => ({ id: l.id, name: l.name }))} />
        </section>
      )}
    </>
  );
}

/** Latest stories from the newsroom's "sports" category. Renders nothing if there are none. */
async function SportsNews() {
  const articles = await getLatestArticles(6, "sports");
  if (articles.length === 0) return null;
  return (
    <section className="mt-14" aria-labelledby="sports-news-heading">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 id="sports-news-heading" className="text-2xl font-extrabold">Latest sports news</h2>
        <Link href="/news/category/sports" className="shrink-0 rounded-full border border-rule bg-surface px-4 py-2 text-sm font-semibold transition-colors hover:border-body">All sports news</Link>
      </div>
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => <ArticleCard key={a.slug} article={a} />)}
      </div>
    </section>
  );
}

export default function SportsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeading title="Sports" as="h1" subtitle="Football scores: Ghana Premier League, Europe's top five leagues, European cups and the Black Stars, plus the latest sports news. Times are Ghana time." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-chip" aria-hidden />}>
        <Board />
      </Suspense>
      <Suspense fallback={null}>
        <SportsNews />
      </Suspense>
      <p className="mt-10 text-xs text-muted">Football data provided by API-Football.</p>
    </div>
  );
}
