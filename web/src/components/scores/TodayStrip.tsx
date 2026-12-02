import Link from "next/link";
import { connection } from "next/server";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ghanaDate, pickHeadlines } from "@/lib/scores/logic.ts";
import { loadFixtures } from "@/lib/scores/server";
import { MatchRow } from "./MatchRow";

/** Homepage strip. Shows nothing at all if there are no matches or scores are unavailable. */
export async function TodayStrip() {
  await connection();
  const out = await loadFixtures(ghanaDate(new Date()));
  if (out.state !== "ok") return null;
  const picks = pickHeadlines(out.data.fixtures, 5);
  if (picks.length === 0) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
      <SectionHeading title="Today's football" href="/sports" linkLabel="All sports" />
      <ul className="divide-y divide-rule overflow-hidden rounded-3xl border border-rule bg-surface">
        {picks.map((f) => <MatchRow key={f.id} fixture={f} />)}
      </ul>
      <p className="mt-2 text-xs text-muted">
        <Link href="/sports" className="hover:underline">Football data provided by API-Football</Link>
      </p>
    </section>
  );
}
