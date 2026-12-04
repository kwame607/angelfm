import type { Provider } from "./provider.ts";
import { LEAGUE_BY_ID } from "./leagues.ts";
import {
  DEFAULT_TTL, currentSeason, ghanaDate, isFixturesFresh, isServableDate, normalizeFixtures, normalizeGoalEvents, normalizeStandings, type Ttl,
} from "./logic.ts";
import {
  ScoresError, type Fixture, type FixturesResult, type GoalEvent, type StandingsGroup, type StandingsResult,
} from "./types.ts";

/**
 * The scores service: answers "what are the matches on <date>?" and "what is
 * the table?" from a shared cache, and only asks the provider when the cached
 * copy is out of date. Three protections keep the plan's allowance safe:
 *
 *  1. Cache: everyone shares one copy per day / table (kept in the database,
 *     so every server instance sees it).
 *  2. Daily budget: every provider call is reserved first; when the day's
 *     budget is used up we serve the last good copy instead.
 *  3. Back-off: after a provider failure we wait a few minutes before trying
 *     again, so an outage or a plan restriction cannot burn the budget.
 *
 * Storage and provider are passed in (no framework imports), so the whole
 * thing is unit-tested without a network or database.
 */

export interface CacheRow { payload: unknown; fetchedAt: number | null; lastErrorAt: number | null }

export interface ScoresStore {
  get(key: string): Promise<CacheRow | null>;
  save(key: string, payload: unknown, at: Date): Promise<void>;
  markError(key: string, at: Date, message: string): Promise<void>;
  /** Reserves one provider call for `day` (YYYY-MM-DD). False once `max` calls have been used. */
  spendCall(day: string, max: number): Promise<boolean>;
}

export interface ScoresOptions {
  store: ScoresStore;
  provider: Provider;
  now?: () => Date;
  dailyBudget?: number;
  /** How many days either side of today may be requested. Free API-Football plan: 1. */
  windowDays?: number;
  ttl?: Ttl;
  errorBackoffMs?: number;
}

export interface ScoresService {
  getFixtures(date: string): Promise<FixturesResult>;
  getStandings(leagueId: number): Promise<StandingsResult>;
  /** Goals of a FINISHED match. Cached for good, so each match costs one provider call at most. */
  getMatchGoals(fixtureId: number): Promise<GoalEvent[]>;
}

interface FixturesPayload { fixtures: Fixture[] }
interface StandingsPayload { leagueId: number; league: string; season: number | null; groups: StandingsGroup[] }

const isFixturesPayload = (p: unknown): p is FixturesPayload =>
  typeof p === "object" && p !== null && Array.isArray((p as FixturesPayload).fixtures);
const isStandingsPayload = (p: unknown): p is StandingsPayload =>
  typeof p === "object" && p !== null && Array.isArray((p as StandingsPayload).groups);

export function createScoresService(opts: ScoresOptions): ScoresService {
  const { store, provider } = opts;
  const now = opts.now ?? (() => new Date());
  const budget = opts.dailyBudget ?? 90;
  const windowDays = opts.windowDays ?? 1;
  const ttl = opts.ttl ?? DEFAULT_TTL;
  const backoffMs = opts.errorBackoffMs ?? 5 * 60_000;
  const inflight = new Map<string, Promise<{ value: unknown; fetchedAt: string }>>();

  async function callProvider(path: string, params: Record<string, string>): Promise<unknown[]> {
    let allowed: boolean;
    try {
      allowed = await store.spendCall(ghanaDate(now()), budget);
    } catch {
      throw new ScoresError("unavailable", "could not reserve a provider call");
    }
    if (!allowed) throw new ScoresError("budget", "daily provider budget used up");
    return provider.call(path, params);
  }

  async function serve<T>(
    key: string,
    valid: (p: unknown) => p is T,
    isFresh: (value: T, fetchedAt: number) => boolean,
    build: () => Promise<T>,
  ): Promise<{ value: T; fetchedAt: string; stale: boolean }> {
    let row: CacheRow | null;
    try {
      row = await store.get(key);
    } catch {
      throw new ScoresError("unavailable", "cache unavailable");
    }
    const have = row && row.fetchedAt !== null && valid(row.payload) ? { value: row.payload, fetchedAt: row.fetchedAt } : null;
    if (have && isFresh(have.value, have.fetchedAt)) {
      return { value: have.value, fetchedAt: new Date(have.fetchedAt).toISOString(), stale: false };
    }

    const lastGood = (err: ScoresError) => {
      if (have) return { value: have.value, fetchedAt: new Date(have.fetchedAt).toISOString(), stale: true };
      throw err;
    };

    // Provider failed recently: do not spend another call yet.
    if (row?.lastErrorAt != null && now().getTime() - row.lastErrorAt < backoffMs) {
      return lastGood(new ScoresError("provider", "backing off after a recent provider failure"));
    }

    // Visitors arriving together share one refresh.
    let pending = inflight.get(key);
    if (!pending) {
      pending = (async () => {
        let value: T;
        try {
          value = await build();
        } catch (e) {
          if (e instanceof ScoresError && e.code === "provider") {
            await store.markError(key, now(), e.message).catch(() => undefined);
          }
          throw e;
        }
        const at = now();
        try {
          await store.save(key, value, at);
        } catch {
          throw new ScoresError("unavailable", "could not save to the cache");
        }
        return { value, fetchedAt: at.toISOString() };
      })().finally(() => inflight.delete(key));
      inflight.set(key, pending);
    }

    try {
      const done = await pending;
      return { value: done.value as T, fetchedAt: done.fetchedAt, stale: false };
    } catch (e) {
      return lastGood(e instanceof ScoresError ? e : new ScoresError("unavailable"));
    }
  }

  return {
    async getFixtures(date) {
      const today = ghanaDate(now());
      if (!isServableDate(date, today, windowDays)) throw new ScoresError("bad_request", "date out of range");
      const r = await serve(
        `fixtures:${date}`,
        isFixturesPayload,
        (p, at) => isFixturesFresh(date, today, { fetchedAt: at, fixtures: p.fixtures }, now().getTime(), ttl),
        async () => ({ fixtures: normalizeFixtures(await callProvider("/fixtures", { date, timezone: "Africa/Accra" })) }),
      );
      return { date, fixtures: r.value.fixtures, fetchedAt: r.fetchedAt, stale: r.stale };
    },

    async getMatchGoals(fixtureId) {
      if (!Number.isInteger(fixtureId) || fixtureId <= 0) throw new ScoresError("bad_request", "bad fixture id");
      const isGoals = (p: unknown): p is { goals: GoalEvent[] } =>
        typeof p === "object" && p !== null && Array.isArray((p as { goals: unknown }).goals);
      const r = await serve(
        `events:${fixtureId}`,
        isGoals,
        () => true, // a finished match does not change, so the saved copy never expires
        async () => ({ goals: normalizeGoalEvents(await callProvider("/fixtures/events", { fixture: String(fixtureId) })) }),
      );
      return r.value.goals;
    },

    async getStandings(leagueId) {
      const info = LEAGUE_BY_ID.get(leagueId);
      if (!info || !info.table) throw new ScoresError("bad_request", "no table for this league");
      const r = await serve(
        `standings:${leagueId}`,
        isStandingsPayload,
        (_p, at) => now().getTime() - at < ttl.standingsMs,
        async () => {
          const season = currentSeason(now());
          let resp = await callProvider("/standings", { league: String(leagueId), season: String(season) });
          if (!resp.length) resp = await callProvider("/standings", { league: String(leagueId), season: String(season - 1) });
          const n = normalizeStandings(resp);
          return { leagueId, league: n.league || info.name, season: n.season, groups: n.groups };
        },
      );
      return { ...r.value, fetchedAt: r.fetchedAt, stale: r.stale };
    },
  };
}
