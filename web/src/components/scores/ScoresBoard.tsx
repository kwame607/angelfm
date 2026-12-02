"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Fixture, FixturesResult } from "@/lib/scores/types.ts";
import { CATEGORY_LABELS } from "@/lib/scores/leagues.ts";
import { addDays, groupByLeague, matchesFilter, SCORE_FILTERS, tabLabel, type ScoreFilter } from "@/lib/scores/logic.ts";
import { MatchRow } from "./MatchRow";
import { TeamLogo } from "./TeamLogo";

const POLL_MS = 60_000;
const FILTER_LABEL: Record<ScoreFilter, string> = { all: "All", ...CATEGORY_LABELS };

type Load = { status: "loading" } | { status: "ok"; data: FixturesResult } | { status: "error"; code: string };

const MESSAGES: Record<string, string> = {
  not_configured: "Live scores are not switched on yet.",
  budget: "Scores are resting for the day. Please check back tomorrow.",
  default: "We couldn't load the scores just now. Please try again shortly.",
};

export function ScoresBoard({ today, initial, windowDays }: { today: string; initial: Load; windowDays: number }) {
  const offsets = Array.from({ length: windowDays * 2 + 1 }, (_, i) => i - windowDays);
  const [date, setDate] = useState(today);
  const [filter, setFilter] = useState<ScoreFilter>("all");
  const [loads, setLoads] = useState<Record<string, Load>>({ [today]: initial });
  const inflight = useRef(new Set<string>());

  const fetchDay = useCallback((d: string, opts: { silent?: boolean } = {}) => {
    if (inflight.current.has(d)) return;
    inflight.current.add(d);
    const fail = () => { if (!opts.silent) setLoads((p) => ({ ...p, [d]: { status: "error", code: "provider" } })); };
    fetch(`/api/scores?date=${d}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(body.fixtures)) setLoads((p) => ({ ...p, [d]: { status: "ok", data: body as FixturesResult } }));
        else if (!opts.silent) setLoads((p) => ({ ...p, [d]: { status: "error", code: String(body?.error ?? "provider") } }));
      })
      .catch(fail)
      .finally(() => { inflight.current.delete(d); });
  }, [setLoads]);

  // Load a day the first time it is opened (or retry one that failed earlier).
  useEffect(() => {
    const cur = loads[date];
    if (!cur) fetchDay(date);
  }, [date, loads, fetchDay]);

  // Keep today fresh while the page is open and visible.
  useEffect(() => {
    if (date !== today) return;
    const id = setInterval(() => { if (document.visibilityState === "visible") fetchDay(today, { silent: true }); }, POLL_MS);
    return () => clearInterval(id);
  }, [date, today, fetchDay]);

  const entry = loads[date]; // no entry yet = still loading
  const cur: Load = entry ?? { status: "loading" };
  const groups = useMemo(() => {
    if (!entry || entry.status !== "ok") return [];
    return groupByLeague(entry.data.fixtures.filter((f: Fixture) => matchesFilter(f, filter)));
  }, [entry, filter]);

  return (
    <div>
      <div role="tablist" aria-label="Match day" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {offsets.map((o) => {
          const d = addDays(today, o);
          const active = d === date;
          return (
            <button key={d} role="tab" aria-selected={active} onClick={() => setDate(d)}
              className={`shrink-0 min-h-10 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${active ? "border-body bg-body text-surface" : "border-rule bg-surface hover:border-body"}`}>
              {tabLabel(d, today)}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" aria-label="Competition filter">
        {SCORE_FILTERS.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`min-h-10 rounded-lg px-3.5 text-sm font-semibold transition-colors ${filter === f ? "bg-angel-gold text-black" : "bg-chip text-muted hover:text-body"}`}>
            {FILTER_LABEL[f]}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-5" aria-live="polite">
        {cur.status === "loading" && <Skeleton />}
        {cur.status === "error" && (
          <div className="rounded-3xl border border-dashed border-rule p-8 text-center">
            <p className="text-muted">{MESSAGES[cur.code] ?? MESSAGES.default}</p>
            {cur.code !== "not_configured" && cur.code !== "budget" && (
              <button onClick={() => setLoads((p) => { const n = { ...p }; delete n[date]; return n; })} className="mt-4 rounded-lg border border-rule bg-surface px-4 py-2 text-sm font-semibold hover:border-body">Try again</button>
            )}
          </div>
        )}
        {cur.status === "ok" && groups.length === 0 && (
          <p className="rounded-3xl border border-dashed border-rule p-8 text-center text-muted">No matches to show for this day.</p>
        )}
        {cur.status === "ok" && groups.map((g) => (
          <section key={g.leagueId} className="overflow-hidden rounded-3xl border border-rule bg-surface">
            <h2 className="flex items-center gap-2 border-b border-rule bg-chip/50 px-4 py-2.5 text-sm font-extrabold">
              <TeamLogo src={g.logo} size={18} />
              <span>{g.league}</span>
              {g.country && <span className="font-medium text-muted">· {g.country}</span>}
            </h2>
            <ul className="divide-y divide-rule">{g.fixtures.map((f) => <MatchRow key={f.id} fixture={f} />)}</ul>
          </section>
        ))}
        {cur.status === "ok" && cur.data.stale && (
          <p className="text-xs text-muted">These scores may be a little out of date. We&apos;ll refresh them shortly.</p>
        )}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-3xl bg-chip" />)}
    </div>
  );
}
