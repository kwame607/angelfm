import type { Fixture } from "./types.ts";

/**
 * Clubs whose finished matches get an automatic report, plus the competitions
 * we report them in: their own league and the Champions League.
 * To add a club, add a line here (names as the scores provider spells them,
 * lower case, no accents).
 */
const PREMIER_LEAGUE = 39, LA_LIGA = 140, BUNDESLIGA = 78, LIGUE_1 = 61, CHAMPIONS_LEAGUE = 2;

interface Club { names: string[]; short: string; leagues: number[] }

const CLUBS: Club[] = [
  { names: ["arsenal"], short: "Arsenal", leagues: [PREMIER_LEAGUE] },
  { names: ["chelsea"], short: "Chelsea", leagues: [PREMIER_LEAGUE] },
  { names: ["liverpool"], short: "Liverpool", leagues: [PREMIER_LEAGUE] },
  { names: ["manchester city"], short: "Man City", leagues: [PREMIER_LEAGUE] },
  { names: ["manchester united"], short: "Man United", leagues: [PREMIER_LEAGUE] },
  { names: ["tottenham", "tottenham hotspur"], short: "Spurs", leagues: [PREMIER_LEAGUE] },
  { names: ["real madrid"], short: "Real Madrid", leagues: [LA_LIGA] },
  { names: ["barcelona"], short: "Barcelona", leagues: [LA_LIGA] },
  { names: ["atletico madrid"], short: "Atlético Madrid", leagues: [LA_LIGA] },
  { names: ["bayern munich", "bayern munchen", "fc bayern munchen"], short: "Bayern", leagues: [BUNDESLIGA] },
  { names: ["paris saint germain", "paris saint-germain", "paris sg", "psg"], short: "PSG", leagues: [LIGUE_1] },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[.']/g, "").replace(/\s+/g, " ").trim();

function clubOf(name: string): Club | undefined {
  const n = norm(name);
  return CLUBS.find((c) => c.names.includes(n));
}

/** True when a watched club plays in its own league or the Champions League. */
export function isWatchedMatch(f: Pick<Fixture, "leagueId" | "home" | "away">): boolean {
  return [f.home.name, f.away.name].some((name) => {
    const c = clubOf(name);
    return !!c && (f.leagueId === CHAMPIONS_LEAGUE || c.leagues.includes(f.leagueId));
  });
}

/** Short name for headlines ("Man City", "Spurs"), or the team's own name. */
export const shortName = (name: string): string => clubOf(name)?.short ?? name;
