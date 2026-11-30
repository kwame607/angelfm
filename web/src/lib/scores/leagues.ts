import type { ScoreCategory } from "./types.ts";

/**
 * Competitions shown on the site, keyed by API-Football league id.
 * To add or remove one, edit this list. Run `npm run scores:check` after
 * changing it: it asks the provider whether each id is what we think it is.
 */
export interface LeagueInfo { id: number; name: string; category: ScoreCategory; table: boolean }

export const LEAGUES: LeagueInfo[] = [
  { id: 570, name: "Ghana Premier League", category: "ghana", table: true },

  { id: 39, name: "Premier League", category: "top5", table: true },
  { id: 140, name: "La Liga", category: "top5", table: true },
  { id: 135, name: "Serie A", category: "top5", table: true },
  { id: 78, name: "Bundesliga", category: "top5", table: true },
  { id: 61, name: "Ligue 1", category: "top5", table: true },

  { id: 2, name: "UEFA Champions League", category: "europe", table: true },
  { id: 3, name: "UEFA Europa League", category: "europe", table: false },
  { id: 848, name: "UEFA Conference League", category: "europe", table: false },

  { id: 1, name: "World Cup", category: "international", table: false },
  { id: 4, name: "Euro Championship", category: "international", table: false },
  { id: 5, name: "UEFA Nations League", category: "international", table: false },
  { id: 6, name: "Africa Cup of Nations", category: "international", table: false },
  { id: 9, name: "Copa America", category: "international", table: false },
  { id: 10, name: "International Friendlies", category: "international", table: false },
  { id: 29, name: "World Cup Qualification (Africa)", category: "international", table: false },
  { id: 32, name: "World Cup Qualification (Europe)", category: "international", table: false },
  { id: 36, name: "Africa Cup of Nations Qualification", category: "international", table: false },
  { id: 960, name: "Euro Qualification", category: "international", table: false },

  { id: 12, name: "CAF Champions League", category: "africa", table: false },
  { id: 20, name: "CAF Confederation Cup", category: "africa", table: false },
];

export const LEAGUE_BY_ID = new Map(LEAGUES.map((l) => [l.id, l]));
export const STANDINGS_LEAGUES = LEAGUES.filter((l) => l.table);

export const CATEGORY_LABELS: Record<ScoreCategory, string> = {
  ghana: "Ghana",
  top5: "Top 5 leagues",
  europe: "European cups",
  international: "International",
  africa: "African clubs",
};

/** Display order: Ghana first. */
export const CATEGORY_ORDER: ScoreCategory[] = ["ghana", "top5", "europe", "international", "africa"];
