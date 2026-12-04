import "server-only";
import { getServerEnv, isScoresConfigured, missingScoresSettings } from "@/lib/env";
import { createApiFootballProvider } from "./provider.ts";
import { DEFAULT_TTL } from "./logic.ts";
import { createScoresService, type ScoresService } from "./service.ts";
import { createSupabaseStore } from "./store-supabase.ts";
import { ScoresError, type FixturesResult, type GoalEvent, type ScoresErrorCode, type StandingsResult } from "./types.ts";

/**
 * Server entry point for the scores pages and API routes. Pages ask for an
 * "outcome" so they can show a friendly state instead of crashing when scores
 * are not set up or the provider is having a bad day.
 */

export type ScoresOutcome<T> =
  | { state: "ok"; data: T }
  | { state: "not_configured" }
  | { state: "error"; code: ScoresErrorCode };

let service: ScoresService | null = null;
let warnedMissing = false;

function getService(): ScoresService | null {
  if (!isScoresConfigured()) {
    if (!warnedMissing) {
      warnedMissing = true;
      console.warn(`[scores] not switched on: missing ${missingScoresSettings().join(", ")}. Add them in the hosting settings and redeploy.`);
    }
    return null;
  }
  if (service) return service; // one instance per server, so simultaneous visitors share a refresh
  const env = getServerEnv();
  const sec = (v: number | undefined, fallback: number) => (v ? v * 1000 : fallback);
  service = createScoresService({
    store: createSupabaseStore(),
    provider: createApiFootballProvider({ key: env.API_FOOTBALL_KEY!, baseUrl: env.API_FOOTBALL_BASE_URL }),
    dailyBudget: env.SCORES_DAILY_BUDGET ?? 90,
    windowDays: env.SCORES_WINDOW_DAYS ?? 1,
    ttl: {
      liveMs: sec(env.SCORES_TTL_LIVE_SECONDS, DEFAULT_TTL.liveMs),
      idleMs: sec(env.SCORES_TTL_IDLE_SECONDS, DEFAULT_TTL.idleMs),
      futureMs: sec(env.SCORES_TTL_FUTURE_SECONDS, DEFAULT_TTL.futureMs),
      standingsMs: sec(env.SCORES_TTL_STANDINGS_SECONDS, DEFAULT_TTL.standingsMs),
    },
  });
  return service;
}

async function run<T>(fn: (s: ScoresService) => Promise<T>): Promise<ScoresOutcome<T>> {
  const s = getService();
  if (!s) return { state: "not_configured" };
  try {
    return { state: "ok", data: await fn(s) };
  } catch (e) {
    const code: ScoresErrorCode = e instanceof ScoresError ? e.code : "unavailable";
    if (code !== "bad_request") console.warn(`[scores] ${code}: ${e instanceof Error ? e.message : String(e)}`);
    return { state: "error", code };
  }
}

export const loadFixtures = (date: string): Promise<ScoresOutcome<FixturesResult>> => run((s) => s.getFixtures(date));
export const loadStandings = (leagueId: number): Promise<ScoresOutcome<StandingsResult>> => run((s) => s.getStandings(leagueId));

export const loadMatchGoals = (fixtureId: number): Promise<ScoresOutcome<GoalEvent[]>> => run((s) => s.getMatchGoals(fixtureId));

/** Page-level display settings (what the plan allows). */
export function getScoresDisplay(): { windowDays: number; showTables: boolean } {
  const env = getServerEnv();
  return { windowDays: env.SCORES_WINDOW_DAYS ?? 1, showTables: env.SCORES_SHOW_TABLES === "true" };
}
