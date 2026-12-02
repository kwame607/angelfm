"use client";

import { useEffect, useState } from "react";
import type { StandingsResult } from "@/lib/scores/types.ts";
import { TeamLogo } from "./TeamLogo";

export interface TableOption { id: number; name: string }

type State = { status: "ok"; data: StandingsResult } | { status: "error" };

export function StandingsTable({ options }: { options: TableOption[] }) {
  const [league, setLeague] = useState(options[0]?.id);
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState<Record<string, State | undefined>>({});
  const key = `${league}:${attempt}`;
  const state: State | { status: "loading" } = results[key] ?? { status: "loading" };

  useEffect(() => {
    if (!league) return;
    const ctl = new AbortController();
    fetch(`/api/scores/standings?league=${league}`, { signal: ctl.signal })
      .then(async (r) => { const b = await r.json().catch(() => ({})); setResults((p) => ({ ...p, [key]: r.ok && Array.isArray(b.groups) ? { status: "ok", data: b } : { status: "error" } })); })
      .catch((e) => { if (e?.name !== "AbortError") setResults((p) => ({ ...p, [key]: { status: "error" } })); });
    return () => ctl.abort();
  }, [league, key]);

  if (!options.length) return null;
  return (
    <div>
      <label className="flex items-center gap-3 text-sm font-semibold">
        League
        <select value={league} onChange={(e) => setLeague(Number(e.target.value))} className="min-h-10 rounded-lg border border-rule bg-surface px-4 py-2 text-sm font-semibold">
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <div className="mt-5 space-y-5" aria-live="polite">
        {state.status === "loading" && <div className="h-64 animate-pulse rounded-3xl bg-chip" aria-hidden />}
        {state.status === "error" && (
          <div className="rounded-3xl border border-dashed border-rule p-8 text-center">
            <p className="text-muted">We couldn&apos;t load this table just now.</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="mt-4 rounded-lg border border-rule bg-surface px-4 py-2 text-sm font-semibold hover:border-body">Try again</button>
          </div>
        )}
        {state.status === "ok" && state.data.groups.length === 0 && <p className="rounded-3xl border border-dashed border-rule p-8 text-center text-muted">No table available for this league yet.</p>}
        {state.status === "ok" && state.data.groups.map((g, i) => (
          <div key={i} className="overflow-x-auto rounded-3xl border border-rule bg-surface">
            <table className="w-full min-w-[32rem] text-sm">
              <caption className="border-b border-rule bg-chip/50 px-4 py-2.5 text-left font-extrabold">{g.name || state.data.league}</caption>
              <thead className="text-xs text-muted">
                <tr className="text-right">
                  <th className="px-3 py-2 text-left font-semibold">#</th><th className="px-3 py-2 text-left font-semibold">Team</th>
                  <th className="px-2 py-2 font-semibold">P</th><th className="px-2 py-2 font-semibold">W</th><th className="px-2 py-2 font-semibold">D</th><th className="px-2 py-2 font-semibold">L</th>
                  <th className="px-2 py-2 font-semibold">GD</th><th className="px-3 py-2 font-extrabold">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {g.rows.map((r) => (
                  <tr key={r.rank + r.team.name} className="text-right tabular-nums">
                    <td className="px-3 py-2 text-left text-muted">{r.rank}</td>
                    <td className="px-3 py-2 text-left"><span className="flex items-center gap-2 font-semibold"><TeamLogo src={r.team.logo} size={20} />{r.team.name}</span></td>
                    <td className="px-2 py-2">{r.played}</td><td className="px-2 py-2">{r.win}</td><td className="px-2 py-2">{r.draw}</td><td className="px-2 py-2">{r.lose}</td>
                    <td className="px-2 py-2">{r.goalDiff}</td><td className="px-3 py-2 font-extrabold">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
