import test from "node:test";
import assert from "node:assert/strict";
import { buildMatchReport, isReportable, placeGoals, reportableFixtures } from "../src/lib/scores/report.ts";
import { isWatchedMatch } from "../src/lib/scores/watchlist.ts";
import { normalizeGoalEvents } from "../src/lib/scores/logic.ts";
import type { Fixture, GoalEvent } from "../src/lib/scores/types.ts";

const fx = (over: Partial<Fixture> = {}): Fixture => ({
  id: 77, kickoff: "2026-12-05T15:00:00+00:00", status: "FT", elapsed: null, leagueId: 570, league: "Ghana Premier League", country: "Ghana",
  leagueLogo: null, category: "ghana", ghanaTeam: false, home: { name: "Hearts of Oak", logo: null }, away: { name: "Asante Kotoko", logo: null },
  goals: { home: 2, away: 1 }, ...over,
});
const big = (home: string, away: string, h: number, a: number, over: Partial<Fixture> = {}) =>
  fx({ leagueId: 39, league: "Premier League", category: "top5", country: "England", home: { name: home, logo: null }, away: { name: away, logo: null }, goals: { home: h, away: a }, ...over });
const goal = (team: string, minute: number, player: string | null, kind: GoalEvent["kind"] = "goal", extra: number | null = null): GoalEvent => ({ team, minute, extra, player, kind });

test("Ghana, Black Stars and the watched big clubs are reportable; other leagues are not", () => {
  assert.equal(isReportable(fx()), true);
  assert.equal(isReportable(fx({ status: "2H" })), false);
  assert.equal(isReportable(fx({ status: "NS", goals: { home: null, away: null } })), false);
  assert.equal(isReportable(fx({ category: "international", ghanaTeam: true, leagueId: 10 })), true);
  assert.equal(isReportable(big("Liverpool", "Sunderland", 1, 0)), true);
  assert.equal(isReportable(big("Everton", "Sunderland", 1, 0)), false);
  assert.equal(isReportable(big("Real Madrid", "Getafe", 2, 0, { leagueId: 140, league: "La Liga" })), true);
  assert.equal(isReportable(big("Bayern München", "Mainz", 2, 0, { leagueId: 78, league: "Bundesliga" })), true);
  assert.equal(isReportable(big("Paris Saint Germain", "Lyon", 2, 0, { leagueId: 61, league: "Ligue 1" })), true);
  assert.equal(isReportable(big("Napoli", "Inter", 1, 0, { leagueId: 135, league: "Serie A" })), false);
  assert.equal(reportableFixtures([fx(), fx({ id: 2, status: "HT" })]).length, 1);
});

test("a club only counts in its own league or the Champions League", () => {
  assert.equal(isWatchedMatch({ leagueId: 140, home: { name: "Liverpool", logo: null }, away: { name: "X", logo: null } }), false);
  assert.equal(isWatchedMatch({ leagueId: 2, home: { name: "Atlético Madrid", logo: null }, away: { name: "X", logo: null } }), true);
  assert.equal(isWatchedMatch({ leagueId: 39, home: { name: "Tottenham", logo: null }, away: { name: "X", logo: null } }), true);
});

test("a last-minute winner names the scorer", () => {
  const f = big("Liverpool", "Sunderland", 1, 0);
  const r = buildMatchReport(f, [goal("Liverpool", 90, "J. Smith", "goal", 2)]);
  assert.equal(r.title, "J. Smith's last-minute goal wins it for Liverpool against Sunderland");
  assert.match(r.bodyHtml, /90\+2&#39;|90\+2'/);
  assert.match(r.bodyHtml, /J\. Smith/);
});

test("a goal at 79 is not late, 80+ is a late strike, 90+ is last-minute", () => {
  const f = big("Arsenal", "Everton", 1, 0);
  assert.doesNotMatch(buildMatchReport(f, [goal("Arsenal", 79, "A. Player")]).title, /last-minute|late/);
  assert.equal(buildMatchReport(f, [goal("Arsenal", 86, "A. Player")]).title, "A. Player's late strike wins it for Arsenal against Everton");
});

test("hat-trick, comeback and big wins are only claimed when the goals show it", () => {
  const hat = buildMatchReport(big("Manchester City", "Fulham", 4, 0), [
    goal("Manchester City", 10, "E. Star"), goal("Manchester City", 30, "E. Star"), goal("Manchester City", 50, "E. Star"), goal("Manchester City", 70, "B. Other")]);
  assert.equal(hat.title, "E. Star's hat-trick fires Man City past Fulham");

  const comeback = buildMatchReport(big("Chelsea", "Leeds", 2, 1), [goal("Leeds", 10, "L. One"), goal("Chelsea", 40, "C. One"), goal("Chelsea", 60, "C. Two")]);
  assert.equal(comeback.title, "Chelsea come from behind to beat Leeds 2-1");

  const rout = buildMatchReport(big("Manchester United", "Burnley", 5, 0), [1, 2, 3, 4, 5].map((i) => goal("Manchester United", i * 10, `P${i}`)));
  assert.equal(rout.title, "Man United demolish Burnley 5-0");

  const plain = buildMatchReport(big("Chelsea", "Leeds", 2, 0), [goal("Chelsea", 10, "C. One"), goal("Chelsea", 60, "C. Two")]);
  assert.equal(plain.title, "Chelsea beat Leeds 2-0");
});

test("draws: goalless, late equaliser, thriller", () => {
  assert.equal(buildMatchReport(big("Arsenal", "Chelsea", 0, 0), []).title, "Arsenal and Chelsea play out a goalless draw");
  assert.equal(buildMatchReport(big("Arsenal", "Chelsea", 1, 1), [goal("Arsenal", 20, "A. One"), goal("Chelsea", 89, "C. One")]).title, "C. One snatches a late point for Chelsea against Arsenal");
  assert.equal(buildMatchReport(big("Arsenal", "Chelsea", 2, 2), [goal("Arsenal", 10, "A"), goal("Chelsea", 20, "B"), goal("Arsenal", 30, "C"), goal("Chelsea", 40, "D")]).title, "Arsenal and Chelsea share 2-2 thriller");
});

test("an own goal is listed but never credited to a player in the headline", () => {
  const f = big("Liverpool", "Sunderland", 1, 0);
  // Providers differ on which team an own goal is filed under: both readings must work.
  for (const filedUnder of ["Liverpool", "Sunderland"]) {
    const r = buildMatchReport(f, [goal(filedUnder, 92, "S. Defender", "own")]);
    assert.equal(r.title, "Liverpool beat Sunderland 1-0");
    assert.match(r.bodyHtml, /\(own goal\)/);
  }
});

test("scorers are left out when the list does not add up to the score", () => {
  const f = big("Arsenal", "Everton", 2, 0);
  assert.equal(placeGoals(f, [goal("Arsenal", 10, "A. One")]), null);
  assert.equal(placeGoals(f, [goal("Unknown FC", 10, "A. One"), goal("Arsenal", 20, "B")]), null);
  const r = buildMatchReport(f, [goal("Arsenal", 10, "A. One")]);
  assert.doesNotMatch(r.bodyHtml, /<h2>Goals/);
  assert.equal(r.title, "Arsenal beat Everton 2-0");
  assert.equal(buildMatchReport(f, null).title, "Arsenal beat Everton 2-0");
});

test("penalties are tagged and a shoot-out never names a winner we do not know", () => {
  const pen = buildMatchReport(big("Arsenal", "Everton", 1, 0), [goal("Arsenal", 60, "A. One", "penalty")]);
  assert.match(pen.bodyHtml, /\(penalty\)/);
  const so = buildMatchReport(fx({ status: "PEN", goals: { home: 1, away: 1 } }));
  assert.match(so.title, /settled on penalties/);
  assert.doesNotMatch(so.title, /beat/);
});

test("Ghana matches still read well without scorers, and text is escaped and within limits", () => {
  const win = buildMatchReport(fx());
  assert.equal(win.title, "Hearts of Oak beat Asante Kotoko 2-1");
  assert.equal(win.slug, "match-77");
  assert.match(win.excerpt, /Saturday 5 December/);
  const r = buildMatchReport(fx({ home: { name: "<b>X</b> & Co", logo: null } }), [goal("<b>X</b> & Co", 5, "<i>Bad</i>"), goal("<b>X</b> & Co", 6, "N"), goal("Asante Kotoko", 7, "K")]);
  assert.doesNotMatch(r.bodyHtml, /<b>X|<i>Bad/);
  assert.ok(r.title.length <= 200 && r.excerpt.length <= 500);
});

test("goal events from the provider are filtered and ordered", () => {
  const rows = [
    { time: { elapsed: 80, extra: null }, team: { name: "Liverpool" }, player: { name: "B" }, type: "Goal", detail: "Normal Goal" },
    { time: { elapsed: 10, extra: null }, team: { name: "Sunderland" }, player: { name: "A" }, type: "Goal", detail: "Penalty" },
    { time: { elapsed: 50, extra: null }, team: { name: "Liverpool" }, player: { name: "X" }, type: "Goal", detail: "Missed Penalty" },
    { time: { elapsed: 55, extra: null }, team: { name: "Liverpool" }, player: { name: "Y" }, type: "Card", detail: "Yellow Card" },
    { time: { elapsed: 90, extra: 3 }, team: { name: "Liverpool" }, player: { name: "C" }, type: "Goal", detail: "Own Goal" },
    "junk", null,
  ];
  const g = normalizeGoalEvents(rows);
  assert.deepEqual(g.map((e) => [e.minute, e.kind, e.player]), [[10, "penalty", "A"], [80, "goal", "B"], [90, "own", "C"]]);
  assert.deepEqual(normalizeGoalEvents(undefined), []);
});
