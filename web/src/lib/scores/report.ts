import type { Fixture } from "./types.ts";

/**
 * Turns a finished match into a short, factual news report. Only facts the
 * scores feed really gives us are used (teams, score, competition, date), so
 * nothing is invented. Because they are only facts, they are published
 * automatically; reaction and quotes go in separate stories written by the sports desk.
 */

export interface MatchReport {
  /** Stable per match, so running twice never makes a duplicate. */
  slug: string;
  title: string;
  excerpt: string;
  bodyHtml: string;
}

const FINISHED = new Set(["FT", "AET", "PEN"]);

/** Which finished matches get an automatic report: Ghana league games and Black Stars matches. */
export function isReportable(f: Fixture): boolean {
  return FINISHED.has(f.status) && f.goals.home !== null && f.goals.away !== null && (f.category === "ghana" || f.ghanaTeam);
}

export const reportableFixtures = (fixtures: Fixture[]): Fixture[] => fixtures.filter(isReportable);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Accra", weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}

export function buildMatchReport(f: Fixture): MatchReport {
  const h = f.goals.home ?? 0, a = f.goals.away ?? 0;
  const home = f.home.name, away = f.away.name;
  const score = `${h}-${a}`;
  const when = longDate(f.kickoff);
  const how = f.status === "AET" ? " after extra time" : "";

  let title: string, sentence: string;
  if (f.status === "PEN") {
    // The feed does not tell us who won the shoot-out, so we do not guess.
    title = `${home} ${score} ${away}: settled on penalties`;
    sentence = `${home} and ${away} could not be separated in normal time and extra time (${score}), and the match went to a penalty shoot-out.`;
  } else if (h === a) {
    title = `${home} and ${away} draw ${score}`;
    sentence = `${home} and ${away} drew ${score}.`;
  } else {
    const [winner, loser, w, l] = h > a ? [home, away, h, a] : [away, home, a, h];
    title = `${winner} beat ${loser} ${w}-${l}`;
    sentence = `${winner} beat ${loser} ${w}-${l}${how}.`;
  }

  return {
    slug: `match-${f.id}`,
    title: title.slice(0, 200),
    excerpt: `${sentence.replace(/\.$/, "")} in the ${f.league} on ${when}.`.slice(0, 500),
    bodyHtml:
      `<p>${esc(sentence)}</p>` +
      `<p>The match was played on ${esc(when)} in the ${esc(f.league)}.</p>` +
      `<h2>Final score</h2><p><strong>${esc(home)} ${h} - ${a} ${esc(away)}</strong></p>`,
  };
}
