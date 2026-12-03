import test from "node:test";
import assert from "node:assert/strict";
import { buildMatchReport, isReportable, reportableFixtures } from "../src/lib/scores/report.ts";
import type { Fixture } from "../src/lib/scores/types.ts";

const fx = (over: Partial<Fixture> = {}): Fixture => ({
  id: 77, kickoff: "2026-12-05T15:00:00+00:00", status: "FT", elapsed: null, leagueId: 570, league: "Ghana Premier League", country: "Ghana",
  leagueLogo: null, category: "ghana", ghanaTeam: false, home: { name: "Hearts of Oak", logo: null }, away: { name: "Asante Kotoko", logo: null },
  goals: { home: 2, away: 1 }, ...over,
});

test("only finished Ghana league or Black Stars matches are reportable", () => {
  assert.equal(isReportable(fx()), true);
  assert.equal(isReportable(fx({ status: "2H" })), false);
  assert.equal(isReportable(fx({ status: "NS", goals: { home: null, away: null } })), false);
  assert.equal(isReportable(fx({ category: "top5", leagueId: 39 })), false);
  assert.equal(isReportable(fx({ category: "international", ghanaTeam: true })), true);
  assert.equal(reportableFixtures([fx(), fx({ id: 2, status: "HT" })]).length, 1);
});

test("a win, a draw and extra time read correctly", () => {
  const win = buildMatchReport(fx());
  assert.equal(win.title, "Hearts of Oak beat Asante Kotoko 2-1");
  assert.equal(win.slug, "match-77");
  assert.match(win.excerpt, /Saturday 5 December/);
  assert.equal(buildMatchReport(fx({ goals: { home: 0, away: 3 } })).title, "Asante Kotoko beat Hearts of Oak 3-0");
  assert.equal(buildMatchReport(fx({ goals: { home: 1, away: 1 } })).title, "Hearts of Oak and Asante Kotoko draw 1-1");
  assert.match(buildMatchReport(fx({ status: "AET" })).bodyHtml, /after extra time/);
});

test("penalty shoot-outs never name a winner we do not know", () => {
  const r = buildMatchReport(fx({ status: "PEN", goals: { home: 1, away: 1 } }));
  assert.match(r.title, /settled on penalties/);
  assert.doesNotMatch(r.title, /beat/);
});

test("team names are escaped and lengths stay within the database limits", () => {
  const r = buildMatchReport(fx({ home: { name: "<b>X</b> & Co", logo: null } }));
  assert.doesNotMatch(r.bodyHtml, /<b>X/);
  assert.match(r.bodyHtml, /&lt;b&gt;X&lt;\/b&gt; &amp; Co/);
  assert.ok(r.title.length <= 200 && r.excerpt.length <= 500);
});
