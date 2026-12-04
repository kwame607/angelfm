import type {
  Fixture, GoalEvent, ScoreCategory, ScoreTeam, StandingRow, StandingsGroup,
} from "./types.ts";
import { CATEGORY_ORDER, LEAGUE_BY_ID } from "./leagues.ts";

/**
 * Pure score logic (no framework imports, so it is unit-tested): turning the
 * provider's data into our own shape, deciding how long a cached copy stays
 * fresh, and the small helpers the pages use. All dates are Ghana time, which
 * is GMT all year, so a Ghana date is also the UTC date.
 */

const TZ = "Africa/Accra";
const DAY_MS = 86_400_000;
const MIN_MS = 60_000;

/** Matches further than this many days from today are not served. */
export const MAX_DAYS_AWAY = 7;

export const LIVE_STATUSES = new Set(["1H", "HT", "2H", "ET", "BT", "P", "LIVE", "INT"]);
export const FINISHED_STATUSES = new Set(["FT", "AET", "PEN"]);
const OFF_LABELS: Record<string, string> = {
  PST: "Postponed", CANC: "Cancelled", ABD: "Abandoned", SUSP: "Suspended", AWD: "Awarded", WO: "Walkover", TBD: "TBD",
};

// ---------------------------------------------------------------- dates (Ghana time)

/** Today's date in Ghana as YYYY-MM-DD. */
export function ghanaDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `b` to `a` (a - b). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);
}

/** A date the site is willing to serve: valid, and within MAX_DAYS_AWAY of today. */
export function isServableDate(date: string, today: string, maxDays: number = MAX_DAYS_AWAY): boolean {
  return isValidDate(date) && Math.abs(daysBetween(date, today)) <= maxDays;
}

export function tabLabel(date: string, today: string): string {
  const d = daysBetween(date, today);
  if (d === 0) return "Today";
  if (d === -1) return "Yesterday";
  if (d === 1) return "Tomorrow";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
    .format(new Date(`${date}T12:00:00Z`));
}

export function formatKickoff(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
}

/** Season label API-Football uses for leagues that run across two years: the year it started. */
export function currentSeason(now: Date): number {
  return now.getUTCMonth() + 1 >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

// ---------------------------------------------------------------- reading provider data

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const text = (v: unknown, max = 80): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null);

/** Only logos from the provider's own https CDN are ever used. */
export function safeLogo(v: unknown): string | null {
  if (typeof v !== "string") return null;
  try {
    const u = new URL(v);
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && (host === "api-sports.io" || host.endsWith(".api-sports.io")) ? u.toString() : null;
  } catch {
    return null;
  }
}

const team = (v: unknown): ScoreTeam => ({ name: text(obj(v).name), logo: safeLogo(obj(v).logo) });

/**
 * Keeps only what the site shows: matches in our competitions, plus any match
 * of the Black Stars (the national team is named exactly "Ghana"). Malformed
 * rows are skipped rather than trusted.
 */
export function normalizeFixtures(rows: unknown): Fixture[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<number>();
  const out: Fixture[] = [];
  for (const raw of rows) {
    const r = obj(raw);
    const fx = obj(r.fixture), lg = obj(r.league), teams = obj(r.teams), goals = obj(r.goals), st = obj(fx.status);
    const id = int(fx.id);
    const kickoff = text(fx.date, 40);
    const home = team(teams.home), away = team(teams.away);
    if (id === null || seen.has(id) || !kickoff || !Number.isFinite(Date.parse(kickoff)) || !home.name || !away.name) continue;

    const leagueId = int(lg.id) ?? 0;
    const known = LEAGUE_BY_ID.get(leagueId);
    const ghanaTeam = home.name === "Ghana" || away.name === "Ghana";
    if (!known && !ghanaTeam) continue;

    seen.add(id);
    out.push({
      id, kickoff,
      status: text(st.short, 8) || "NS",
      elapsed: int(st.elapsed),
      leagueId,
      league: text(lg.name) || known?.name || "",
      country: text(lg.country, 40),
      leagueLogo: safeLogo(lg.logo),
      category: known?.category ?? "international",
      ghanaTeam, home, away,
      goals: { home: int(goals.home), away: int(goals.away) },
    });
  }
  return sortFixtures(out);
}

/** Ghana first, then the other categories, then league, kick-off time. */
export function sortFixtures(list: Fixture[]): Fixture[] {
  const order = (c: ScoreCategory) => CATEGORY_ORDER.indexOf(c);
  return [...list].sort(
    (a, b) =>
      order(a.category) - order(b.category) ||
      a.league.localeCompare(b.league) ||
      Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
      a.id - b.id,
  );
}

export function normalizeStandings(resp: unknown): { league: string; season: number | null; groups: StandingsGroup[] } {
  const first = obj(Array.isArray(resp) ? resp[0] : null);
  const league = obj(first.league);
  const tables = Array.isArray(league.standings) ? league.standings : [];
  const groups: StandingsGroup[] = [];
  for (const table of tables) {
    if (!Array.isArray(table)) continue;
    const rows: StandingRow[] = [];
    for (const raw of table) {
      const r = obj(raw), all = obj(r.all), g = obj(all.goals);
      const rank = int(r.rank);
      if (rank === null) continue;
      rows.push({
        rank, team: team(r.team),
        played: int(all.played) ?? 0, win: int(all.win) ?? 0, draw: int(all.draw) ?? 0, lose: int(all.lose) ?? 0,
        goalsFor: int(g.for) ?? 0, goalsAgainst: int(g.against) ?? 0,
        goalDiff: int(r.goalsDiff) ?? 0, points: int(r.points) ?? 0,
      });
    }
    if (rows.length) groups.push({ name: text(obj(table[0]).group, 60) || null, rows });
  }
  return { league: text(league.name), season: int(league.season), groups };
}

// ---------------------------------------------------------------- freshness

export interface Ttl { liveMs: number; idleMs: number; futureMs: number; standingsMs: number }

/** Defaults sized for the free plan (about 100 provider calls a day). */
export const DEFAULT_TTL: Ttl = { liveMs: 5 * MIN_MS, idleMs: 30 * MIN_MS, futureMs: 6 * 60 * MIN_MS, standingsMs: 6 * 60 * MIN_MS };

/** How long after midnight a finished day's scores are treated as final, for matches that end after midnight. */
export const FINAL_GRACE_MS = 3 * 60 * MIN_MS;

/**
 * "live" while a match is being played, or about to start / just overdue to
 * start (so the cache flips to LIVE promptly instead of waiting out a long
 * quiet-time refresh). "idle" otherwise.
 */
export function activityState(fixtures: Fixture[], nowMs: number): "live" | "idle" {
  for (const f of fixtures) {
    if (LIVE_STATUSES.has(f.status)) return "live";
    if (f.status === "NS") {
      const k = Date.parse(f.kickoff);
      if (k <= nowMs + 10 * MIN_MS && k >= nowMs - 3 * 60 * MIN_MS) return "live";
    }
  }
  return "idle";
}

/** Is a cached day of fixtures still good, or should we ask the provider again? */
export function isFixturesFresh(
  date: string, today: string, cached: { fetchedAt: number; fixtures: Fixture[] }, nowMs: number, ttl: Ttl,
): boolean {
  const diff = daysBetween(date, today);
  const age = Math.max(0, nowMs - cached.fetchedAt);
  const dayEnd = Date.parse(`${date}T00:00:00Z`) + DAY_MS;
  if (diff < 0 && cached.fetchedAt >= dayEnd + FINAL_GRACE_MS) return true; // finished day, fetched after the last whistle
  if (diff > 0) return age < ttl.futureMs;
  return age < (activityState(cached.fixtures, nowMs) === "live" ? ttl.liveMs : ttl.idleMs);
}

// ---------------------------------------------------------------- what the pages show

export type ScoreFilter = "all" | ScoreCategory;
export const SCORE_FILTERS: ScoreFilter[] = ["all", "ghana", "top5", "europe", "international", "africa"];

export function matchesFilter(f: Fixture, filter: ScoreFilter): boolean {
  if (filter === "all") return true;
  if (filter === "ghana") return f.category === "ghana" || f.ghanaTeam;
  return f.category === filter;
}

export interface LeagueGroup { leagueId: number; league: string; country: string; logo: string | null; fixtures: Fixture[] }

export function groupByLeague(list: Fixture[]): LeagueGroup[] {
  const groups = new Map<string, LeagueGroup>();
  for (const f of list) {
    const key = `${f.leagueId}:${f.league}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { leagueId: f.leagueId, league: f.league, country: f.country, logo: f.leagueLogo, fixtures: [] }));
    g.fixtures.push(f);
  }
  return [...groups.values()];
}

/** The few matches worth showing on the homepage: live first, then Ghana, then the biggest leagues. */
export function pickHeadlines(list: Fixture[], limit = 6): Fixture[] {
  const rank = (f: Fixture) =>
    LIVE_STATUSES.has(f.status) ? 0 : f.category === "ghana" || f.ghanaTeam ? 1 : f.category === "top5" ? 2 : f.category === "europe" ? 3 : 4;
  return [...list].sort((a, b) => rank(a) - rank(b) || Date.parse(a.kickoff) - Date.parse(b.kickoff) || a.id - b.id).slice(0, limit);
}

export type StatusKind = "live" | "done" | "off" | "upcoming";

export function statusInfo(f: Fixture): { kind: StatusKind; text: string } {
  if (LIVE_STATUSES.has(f.status)) return { kind: "live", text: f.status === "HT" ? "HT" : f.elapsed ? `${f.elapsed}'` : "LIVE" };
  if (FINISHED_STATUSES.has(f.status)) return { kind: "done", text: f.status === "FT" ? "FT" : f.status === "PEN" ? "Pens" : f.status };
  if (OFF_LABELS[f.status]) return { kind: "off", text: OFF_LABELS[f.status] };
  return { kind: "upcoming", text: formatKickoff(f.kickoff) };
}

export function scoreText(f: Fixture): string {
  return f.goals.home === null || f.goals.away === null ? "–" : `${f.goals.home} – ${f.goals.away}`;
}


/** Goals from the provider's /fixtures/events list. Missed penalties, cards and substitutions are dropped. */
export function normalizeGoalEvents(rows: unknown): GoalEvent[] {
  if (!Array.isArray(rows)) return [];
  const out: GoalEvent[] = [];
  for (const raw of rows) {
    const r = obj(raw), t = obj(r.time), tm = obj(r.team), pl = obj(r.player);
    if (text(r.type, 20) !== "Goal") continue;
    const detail = text(r.detail, 30).toLowerCase();
    if (detail.includes("missed")) continue;
    const minute = int(t.elapsed);
    const team = text(tm.name, 80);
    if (minute === null || !team) continue;
    out.push({
      minute, extra: int(t.extra), player: text(pl.name, 80) || null, team,
      kind: detail.includes("own") ? "own" : detail.includes("pen") ? "penalty" : "goal",
    });
  }
  return out.sort((a, b) => a.minute + (a.extra ?? 0) / 100 - (b.minute + (b.extra ?? 0) / 100));
}
