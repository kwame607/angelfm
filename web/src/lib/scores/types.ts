/** Public score types. Pure data, safe to import from client or server code. */

export type ScoreCategory = "ghana" | "top5" | "europe" | "international" | "africa";

export interface ScoreTeam {
  name: string;
  /** https logo URL from the provider's CDN, or null. */
  logo: string | null;
}

export interface Fixture {
  id: number;
  /** ISO 8601 kick-off time. */
  kickoff: string;
  /** Provider short status: NS, 1H, HT, 2H, ET, P, FT, AET, PEN, PST, CANC ... */
  status: string;
  /** Minutes played while live, otherwise null. */
  elapsed: number | null;
  leagueId: number;
  league: string;
  country: string;
  leagueLogo: string | null;
  category: ScoreCategory;
  /** True when the Black Stars (Ghana's national team) are playing. */
  ghanaTeam: boolean;
  home: ScoreTeam;
  away: ScoreTeam;
  goals: { home: number | null; away: number | null };
}

/** One goal in a match, from the provider's event list. */
export interface GoalEvent {
  /** Minute shown on the clock (45 for first-half stoppage time, etc.). */
  minute: number;
  /** Stoppage-time minutes on top of `minute`, or null. */
  extra: number | null;
  player: string | null;
  /** The team name the provider listed the event under. */
  team: string;
  kind: "goal" | "penalty" | "own";
}

export interface FixturesResult {
  /** YYYY-MM-DD (Ghana time). */
  date: string;
  fixtures: Fixture[];
  /** ISO time the data was last fetched from the provider. */
  fetchedAt: string;
  /** True when the provider could not be reached and this is the last good copy. */
  stale: boolean;
}

export interface StandingRow {
  rank: number;
  team: ScoreTeam;
  played: number;
  win: number;
  draw: number;
  lose: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface StandingsGroup {
  name: string | null;
  rows: StandingRow[];
}

export interface StandingsResult {
  leagueId: number;
  league: string;
  season: number | null;
  groups: StandingsGroup[];
  fetchedAt: string;
  stale: boolean;
}

/** Why scores could not be produced. Safe to show as a friendly message; never carries provider text. */
export type ScoresErrorCode = "not_configured" | "budget" | "provider" | "unavailable" | "bad_request";

export class ScoresError extends Error {
  readonly code: ScoresErrorCode;
  constructor(code: ScoresErrorCode, message?: string) {
    super(message ?? code);
    this.name = "ScoresError";
    this.code = code;
  }
}
