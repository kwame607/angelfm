import { shortName, isWatchedMatch } from "./watchlist.ts";
import type { Fixture, GoalEvent } from "./types.ts";

/**
 * Turns a finished match into a news story. Everything in it comes from the
 * scores feed (teams, score, scorers, minutes), so nothing is invented. The
 * headline picks an exciting angle only when the facts support it: a late
 * winner needs a goal in the final minutes, a comeback needs the winners to have
 * trailed, a hat-trick needs three goals by one player.
 */

export interface MatchReport {
  /** Stable per match, so running twice never makes a duplicate. */
  slug: string;
  title: string;
  excerpt: string;
  bodyHtml: string;
}

const FINISHED = new Set(["FT", "AET", "PEN"]);

/** Which finished matches get an automatic report: Ghana league games, Black Stars matches and the watched big clubs. */
export function isReportable(f: Fixture): boolean {
  if (!FINISHED.has(f.status) || f.goals.home === null || f.goals.away === null) return false;
  return f.category === "ghana" || f.ghanaTeam || isWatchedMatch(f);
}

export const reportableFixtures = (fixtures: Fixture[]): Fixture[] => fixtures.filter(isReportable);

/** A goal placed on a side of the match. */
export interface SideGoal { side: "home" | "away"; minute: number; extra: number | null; player: string | null; kind: GoalEvent["kind"] }

/**
 * Puts each goal on the team it counted for, and checks the list adds up to the
 * final score. Returns null when it does not (for example the provider's list is
 * incomplete), in which case the story simply leaves the scorers out.
 */
export function placeGoals(f: Fixture, events: GoalEvent[]): SideGoal[] | null {
  const h = f.goals.home ?? 0, a = f.goals.away ?? 0;
  if (h + a === 0) return [];
  if (!events.length) return null;
  // Providers differ on which team an own goal is filed under, so try both and keep the one that matches the score.
  for (const ownFlips of [true, false]) {
    const placed: SideGoal[] = [];
    let ok = true;
    for (const e of events) {
      const listed = e.team === f.home.name ? "home" : e.team === f.away.name ? "away" : null;
      if (!listed) { ok = false; break; }
      const side = e.kind === "own" && ownFlips ? (listed === "home" ? "away" : "home") : listed;
      placed.push({ side, minute: e.minute, extra: e.extra, player: e.player, kind: e.kind });
    }
    if (ok && placed.filter((g) => g.side === "home").length === h && placed.filter((g) => g.side === "away").length === a) return placed;
  }
  return null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clock = (g: SideGoal) => `${g.minute}${g.extra ? `+${g.extra}` : ""}'`;
const eff = (g: SideGoal) => g.minute + (g.extra ?? 0);
/** A name we can put in a headline: a real player who scored (not an own goal). */
const scorer = (g?: SideGoal) => (g && g.player && g.kind !== "own" ? g.player : null);

function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Accra", weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}

interface Angle { title: string; lead: string }

function winnerAngle(f: Fixture, goals: SideGoal[] | null, winnerSide: "home" | "away"): Angle {
  const w = winnerSide === "home" ? f.home.name : f.away.name;
  const l = winnerSide === "home" ? f.away.name : f.home.name;
  const W = shortName(w), L = shortName(l);
  const wg = winnerSide === "home" ? f.goals.home! : f.goals.away!, lg = winnerSide === "home" ? f.goals.away! : f.goals.home!;
  const score = `${wg}-${lg}`, margin = wg - lg;
  const plain: Angle = { title: `${W} beat ${L} ${score}`, lead: `${w} beat ${l} ${score}.` };
  if (f.status === "AET") plain.lead = `${w} beat ${l} ${score} after extra time.`;
  if (!goals) return margin >= 4 ? { title: `${W} demolish ${L} ${score}`, lead: plain.lead } : margin === 3 ? { title: `${W} cruise past ${L} ${score}`, lead: plain.lead } : plain;

  // Walk through the match goal by goal.
  let diff = 0, trailed = false, decisive: SideGoal | undefined;
  for (const g of goals) {
    const before = diff;
    diff += (g.side === winnerSide ? 1 : -1);
    if (diff < 0) trailed = true;
    if (g.side === winnerSide && diff > 0 && before <= 0) decisive = g; // took the lead for the last time
  }
  const hat = new Map<string, number>();
  for (const g of goals) if (g.side === winnerSide && g.player && g.kind !== "own") hat.set(g.player, (hat.get(g.player) ?? 0) + 1);
  const [topName, topN] = [...hat.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const who = scorer(decisive);

  if (topName && topN >= 3) return { title: `${topName}'s hat-trick fires ${W} past ${L}`, lead: `${topName} scored ${topN} times as ${w} beat ${l} ${score}.` };
  if (decisive && who && margin === 1 && eff(decisive) >= 90) return { title: `${who}'s last-minute goal wins it for ${W} against ${L}`, lead: `${who} scored in the ${clock(decisive)} minute to win the match for ${w} against ${l}, ${score}.` };
  if (decisive && who && margin === 1 && eff(decisive) >= 80) return { title: `${who}'s late strike wins it for ${W} against ${L}`, lead: `${who} scored late, in the ${clock(decisive)} minute, to give ${w} a ${score} win over ${l}.` };
  if (trailed) return { title: `${W} come from behind to beat ${L} ${score}`, lead: `${w} came from behind to beat ${l} ${score}.` };
  if (margin >= 4) return { title: `${W} demolish ${L} ${score}`, lead: `${w} thrashed ${l} ${score}.` };
  if (margin === 3) return { title: `${W} cruise past ${L} ${score}`, lead: `${w} beat ${l} ${score}.` };
  if (margin === 1 && who && goals.length <= 3) return { title: `${who} settles it as ${W} edge ${L}`, lead: `${w} edged ${l} ${score}, with ${who} scoring the decisive goal.` };
  return plain;
}

function drawAngle(f: Fixture, goals: SideGoal[] | null): Angle {
  const h = f.goals.home!, a = f.goals.away!;
  const H = shortName(f.home.name), A = shortName(f.away.name);
  const score = `${h}-${a}`;
  if (h === 0) return { title: `${H} and ${A} play out a goalless draw`, lead: `${f.home.name} and ${f.away.name} drew 0-0.` };
  const last = goals?.length ? goals[goals.length - 1] : undefined;
  if (last && scorer(last) && eff(last) >= 85 && goals!.length >= 2) {
    const t = last.side === "home" ? H : A, o = last.side === "home" ? A : H;
    return { title: `${scorer(last)} snatches a late point for ${t} against ${o}`, lead: `${scorer(last)} scored in the ${clock(last)} minute to earn ${last.side === "home" ? f.home.name : f.away.name} a ${score} draw.` };
  }
  if (h + a >= 4) return { title: `${H} and ${A} share ${score} thriller`, lead: `${f.home.name} and ${f.away.name} drew ${score} in a goal-filled match.` };
  return { title: `${H} and ${A} draw ${score}`, lead: `${f.home.name} and ${f.away.name} drew ${score}.` };
}

export function buildMatchReport(f: Fixture, events: GoalEvent[] | null = null): MatchReport {
  const h = f.goals.home ?? 0, a = f.goals.away ?? 0;
  const goals = events ? placeGoals(f, events) : null;
  const when = longDate(f.kickoff);

  let angle: Angle;
  if (f.status === "PEN") {
    // The feed does not tell us who won the shoot-out, so we do not guess.
    angle = {
      title: `${shortName(f.home.name)} ${h}-${a} ${shortName(f.away.name)}: settled on penalties`,
      lead: `${f.home.name} and ${f.away.name} could not be separated in normal time and extra time (${h}-${a}), and the match went to a penalty shoot-out.`,
    };
  } else if (h === a) angle = drawAngle(f, goals);
  else angle = winnerAngle(f, goals, h > a ? "home" : "away");

  const scorers = goals?.length
    ? `<h2>Goals</h2><ul>${goals.map((g) => {
        const name = g.player ? esc(g.player) : "Goal";
        const tag = g.kind === "penalty" ? " (penalty)" : g.kind === "own" ? " (own goal)" : "";
        return `<li><strong>${clock(g)}</strong> ${name}${tag}, ${esc(g.side === "home" ? f.home.name : f.away.name)}</li>`;
      }).join("")}</ul>`
    : "";

  return {
    slug: `match-${f.id}`,
    title: angle.title.slice(0, 200),
    excerpt: `${angle.lead.replace(/\.$/, "")}. ${f.league}, ${when}.`.slice(0, 500),
    bodyHtml:
      `<p>${esc(angle.lead)}</p>` +
      `<p>The match was played on ${esc(when)} in the ${esc(f.league)}.</p>` +
      scorers +
      `<h2>Final score</h2><p><strong>${esc(f.home.name)} ${h} - ${a} ${esc(f.away.name)}</strong></p>`,
  };
}
