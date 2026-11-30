import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ScoresBoard } from "@/components/scores/ScoresBoard";
import { StandingsTable } from "@/components/scores/StandingsTable";
import { STANDINGS_LEAGUES } from "@/lib/scores/leagues.ts";
import { ghanaDate } from "@/lib/scores/logic.ts";
import { getScoresDisplay, loadFixtures } from "@/lib/scores/server";

export const metadata: Metadata = {
  title: "Scores",
  description: "Live football scores: Ghana Premier League, Europe's top five leagues, European cups and international matches including the Black Stars.",
  alternates: { canonical: "/scores" },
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

export default function ScoresPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeading title="Scores" as="h1" subtitle="Ghana Premier League, Europe's top five leagues, European cups and international football. Times are Ghana time." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-chip" aria-hidden />}>
        <Board />
      </Suspense>
      <p className="mt-10 text-xs text-muted">Football data provided by API-Football.</p>
    </div>
  );
}
