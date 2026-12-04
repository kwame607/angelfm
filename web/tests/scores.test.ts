import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TTL, FINAL_GRACE_MS, activityState, addDays, currentSeason, daysBetween, formatKickoff, ghanaDate, groupByLeague,
  isFixturesFresh, isServableDate, isValidDate, matchesFilter, normalizeFixtures, normalizeStandings, pickHeadlines,
  safeLogo, scoreText, statusInfo, tabLabel,
} from "../src/lib/scores/logic.ts";
import { createApiFootballProvider } from "../src/lib/scores/provider.ts";
import { createScoresService, type CacheRow, type ScoresStore } from "../src/lib/scores/service.ts";
import { LEAGUES, LEAGUE_BY_ID } from "../src/lib/scores/leagues.ts";
import { ScoresError, type Fixture } from "../src/lib/scores/types.ts";

const MIN = 60_000, HOUR = 3_600_000;
const LOGO = "https://media.api-sports.io/football/teams/33.png";

/** A provider-shaped match row. */
function row(id: number, leagueId: number, home: string, away: string, status = "NS", kickoff = "2026-11-30T15:00:00+00:00", extra: Record<string, unknown> = {}) {
  return {
    fixture: { id, date: kickoff, status: { short: status, elapsed: status === "1H" ? 23 : null } },
    league: { id: leagueId, name: `League ${leagueId}`, country: "X", logo: LOGO },
    teams: { home: { name: home, logo: LOGO }, away: { name: away, logo: LOGO } },
    goals: { home: null, away: null },
    ...extra,
  };
}
const fx = (over: Partial<Fixture> = {}): Fixture => ({
  id: 1, kickoff: "2026-11-30T15:00:00+00:00", status: "NS", elapsed: null, leagueId: 39, league: "Premier League", country: "England",
  leagueLogo: null, category: "top5", ghanaTeam: false, home: { name: "A", logo: null }, away: { name: "B", logo: null },
  goals: { home: null, away: null }, ...over,
});

// ---------------------------------------------------------------- dates
test("Ghana date is the UTC date, and date maths is exact", () => {
  assert.equal(ghanaDate(new Date("2026-11-30T23:59:59Z")), "2026-11-30");
  assert.equal(ghanaDate(new Date("2026-12-01T00:00:00Z")), "2026-12-01");
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(daysBetween("2026-12-02", "2026-11-30"), 2);
  assert.equal(daysBetween("2026-11-28", "2026-11-30"), -2);
});
test("only real dates within a week of today are servable", () => {
  assert.ok(isValidDate("2026-02-28") && !isValidDate("2026-02-30") && !isValidDate("2026-2-3") && !isValidDate("nope") && !isValidDate("2026-13-01"));
  const today = "2026-11-30";
  assert.ok(isServableDate("2026-11-30", today) && isServableDate("2026-11-23", today) && isServableDate("2026-12-07", today));
  assert.ok(!isServableDate("2026-11-22", today) && !isServableDate("2026-12-08", today) && !isServableDate("2026-02-30", today));
});
test("tab labels and kick-off times", () => {
  assert.equal(tabLabel("2026-11-30", "2026-11-30"), "Today");
  assert.equal(tabLabel("2026-11-29", "2026-11-30"), "Yesterday");
  assert.equal(tabLabel("2026-12-01", "2026-11-30"), "Tomorrow");
  assert.equal(tabLabel("2026-12-03", "2026-11-30"), "Thu 3 Dec");
  assert.equal(formatKickoff("2026-11-30T15:05:00+00:00"), "15:05");
  assert.equal(formatKickoff("2026-11-30T17:05:00+02:00"), "15:05"); // always shown in Ghana time
  assert.equal(formatKickoff("garbage"), "--:--");
});
test("season is the year a two-year season started", () => {
  assert.equal(currentSeason(new Date("2026-11-30T00:00:00Z")), 2026);
  assert.equal(currentSeason(new Date("2027-03-10T00:00:00Z")), 2026);
  assert.equal(currentSeason(new Date("2026-07-01T00:00:00Z")), 2026);
  assert.equal(currentSeason(new Date("2026-06-30T00:00:00Z")), 2025);
});

// ---------------------------------------------------------------- reading provider data
test("league list has unique ids and Ghana first", () => {
  assert.equal(new Set(LEAGUES.map((l) => l.id)).size, LEAGUES.length);
  assert.equal(LEAGUES[0].category, "ghana");
  assert.equal(LEAGUE_BY_ID.get(570)?.name, "Ghana Premier League");
});
test("logos must come from the provider's https CDN", () => {
  assert.equal(safeLogo(LOGO), LOGO);
  assert.equal(safeLogo("http://media.api-sports.io/x.png"), null);
  assert.equal(safeLogo("https://evil.example/x.png"), null);
  assert.equal(safeLogo("https://api-sports.io.evil.example/x.png"), null);
  assert.equal(safeLogo("javascript:alert(1)"), null);
  assert.equal(safeLogo(42), null);
});
test("keeps our competitions and every Black Stars match, drops the rest, sorts Ghana first", () => {
  const out = normalizeFixtures([
    row(1, 39, "Arsenal", "Chelsea"),
    row(2, 99999, "Nobody", "Else"),
    row(3, 570, "Kotoko", "Hearts", "1H"),
    row(4, 10, "Ghana", "Mali"),
    row(5, 88888, "Togo", "Ghana"),   // Black Stars in a competition we do not list
    row(6, 2, "PSG", "Inter"),
    row(7, 88888, "Ghana W", "Mali W"), // not the national team
  ]);
  assert.deepEqual(out.map((f) => f.id), [3, 1, 6, 4, 5]);
  assert.equal(out.find((f) => f.id === 5)?.category, "international");
  assert.equal(out.find((f) => f.id === 5)?.ghanaTeam, true);
  assert.equal(out[0].elapsed, 23);
});
test("malformed rows are skipped, duplicates removed, text is cleaned and bounded", () => {
  const long = "x".repeat(500);
  const out = normalizeFixtures([
    null, 5, "str", {}, { fixture: { id: 1 } },
    row(10, 39, "", "B"),
    row(11, 39, "A", "B", "NS", "not a date"),
    row(12, 39, "  Spaced   Name ", long),
    row(12, 39, "Dup", "Dup"),
    row(13, 39, "Logo", "Bad", "NS", "2026-11-30T15:00:00+00:00", { teams: { home: { name: "Logo", logo: "https://evil.example/a.png" }, away: { name: "Bad", logo: LOGO } } }),
  ]);
  assert.deepEqual(out.map((f) => f.id), [12, 13]);
  assert.equal(out[0].home.name, "Spaced Name");
  assert.equal(out[0].away.name.length, 80);
  assert.equal(out[1].home.logo, null);
  assert.deepEqual(normalizeFixtures("nope"), []);
  assert.deepEqual(normalizeFixtures(undefined), []);
});
test("standings are read defensively", () => {
  const raw = [{ league: { id: 570, name: "Premier League", season: 2026, standings: [[
    { rank: 1, team: { name: "Kotoko", logo: LOGO }, points: 10, goalsDiff: 4, group: "Group A", all: { played: 5, win: 3, draw: 1, lose: 1, goals: { for: 8, against: 4 } } },
    { rank: "bad", team: { name: "Skipped" } },
  ], "not a table"] } }];
  const n = normalizeStandings(raw);
  assert.equal(n.season, 2026);
  assert.equal(n.groups.length, 1);
  assert.equal(n.groups[0].name, "Group A");
  assert.deepEqual(n.groups[0].rows.map((r) => [r.rank, r.team.name, r.goalsFor, r.goalDiff, r.points]), [[1, "Kotoko", 8, 4, 10]]);
  assert.deepEqual(normalizeStandings([]), { league: "", season: null, groups: [] });
  assert.deepEqual(normalizeStandings(null).groups, []);
});

// ---------------------------------------------------------------- freshness
test("a match being played, or about to start, counts as live", () => {
  const now = Date.parse("2026-11-30T15:00:00Z");
  assert.equal(activityState([fx({ status: "2H" })], now), "live");
  assert.equal(activityState([fx({ status: "HT" })], now), "live");
  assert.equal(activityState([fx({ status: "FT" })], now), "idle");
  assert.equal(activityState([fx({ status: "NS", kickoff: "2026-11-30T15:08:00Z" })], now), "live", "starts within 10 minutes");
  assert.equal(activityState([fx({ status: "NS", kickoff: "2026-11-30T15:30:00Z" })], now), "idle", "starts later");
  assert.equal(activityState([fx({ status: "NS", kickoff: "2026-11-30T14:50:00Z" })], now), "live", "overdue to start: refresh to catch kick-off");
  assert.equal(activityState([fx({ status: "NS", kickoff: "2026-11-30T10:00:00Z" })], now), "idle", "long overdue = probably postponed");
  assert.equal(activityState([], now), "idle");
});
test("today's matches: quick refresh while live, slow otherwise", () => {
  const today = "2026-11-30", now = Date.parse("2026-11-30T15:30:00Z");
  const live = [fx({ status: "2H" })], idle = [fx({ status: "FT" })];
  assert.equal(isFixturesFresh(today, today, { fetchedAt: now - 4 * MIN, fixtures: live }, now, DEFAULT_TTL), true);
  assert.equal(isFixturesFresh(today, today, { fetchedAt: now - 6 * MIN, fixtures: live }, now, DEFAULT_TTL), false);
  assert.equal(isFixturesFresh(today, today, { fetchedAt: now - 29 * MIN, fixtures: idle }, now, DEFAULT_TTL), true);
  assert.equal(isFixturesFresh(today, today, { fetchedAt: now - 31 * MIN, fixtures: idle }, now, DEFAULT_TTL), false);
});
test("upcoming days refresh rarely; finished days become permanent after a grace period", () => {
  const today = "2026-11-30", now = Date.parse("2026-11-30T15:30:00Z");
  assert.equal(isFixturesFresh("2026-12-02", today, { fetchedAt: now - 5 * HOUR, fixtures: [] }, now, DEFAULT_TTL), true);
  assert.equal(isFixturesFresh("2026-12-02", today, { fetchedAt: now - 7 * HOUR, fixtures: [] }, now, DEFAULT_TTL), false);
  const dayEnd = Date.parse("2026-11-29T00:00:00Z") + 24 * HOUR;
  const idle = [fx({ status: "FT" })];
  assert.equal(isFixturesFresh("2026-11-29", today, { fetchedAt: dayEnd + FINAL_GRACE_MS, fixtures: idle }, now, DEFAULT_TTL), true, "final");
  assert.equal(isFixturesFresh("2026-11-29", today, { fetchedAt: dayEnd - HOUR, fixtures: idle }, now, DEFAULT_TTL), false, "fetched before the day ended: not final");
  assert.equal(isFixturesFresh("2026-11-29", today, { fetchedAt: dayEnd + HOUR, fixtures: idle }, now, DEFAULT_TTL), false, "inside the grace period: still refreshable");
});

// ---------------------------------------------------------------- what the pages show
test("filters, grouping and headline picking", () => {
  const list = [
    fx({ id: 1, category: "ghana", leagueId: 570, league: "Ghana Premier League", kickoff: "2026-11-30T14:00:00Z" }),
    fx({ id: 2, category: "top5", leagueId: 39, kickoff: "2026-11-30T12:00:00Z" }),
    fx({ id: 3, category: "top5", leagueId: 39, kickoff: "2026-11-30T17:00:00Z" }),
    fx({ id: 4, category: "international", leagueId: 10, league: "Friendlies", ghanaTeam: true }),
    fx({ id: 5, category: "europe", leagueId: 2, league: "UEFA Champions League", status: "1H", elapsed: 10 }),
  ];
  assert.deepEqual(list.filter((f) => matchesFilter(f, "ghana")).map((f) => f.id), [1, 4], "Ghana includes the Black Stars");
  assert.deepEqual(list.filter((f) => matchesFilter(f, "top5")).map((f) => f.id), [2, 3]);
  assert.equal(list.filter((f) => matchesFilter(f, "all")).length, 5);
  assert.deepEqual(groupByLeague(list).map((g) => [g.leagueId, g.fixtures.length]), [[570, 1], [39, 2], [10, 1], [2, 1]]);
  assert.deepEqual(pickHeadlines(list, 3).map((f) => f.id), [5, 1, 4], "live first, then Ghana");
  assert.equal(pickHeadlines(list, 99).length, 5);
});
test("status and score text", () => {
  assert.deepEqual(statusInfo(fx({ status: "2H", elapsed: 67 })), { kind: "live", text: "67'" });
  assert.deepEqual(statusInfo(fx({ status: "HT" })), { kind: "live", text: "HT" });
  assert.deepEqual(statusInfo(fx({ status: "1H", elapsed: null })), { kind: "live", text: "LIVE" });
  assert.deepEqual(statusInfo(fx({ status: "FT" })), { kind: "done", text: "FT" });
  assert.deepEqual(statusInfo(fx({ status: "PEN" })), { kind: "done", text: "Pens" });
  assert.deepEqual(statusInfo(fx({ status: "PST" })), { kind: "off", text: "Postponed" });
  assert.deepEqual(statusInfo(fx({ status: "NS", kickoff: "2026-11-30T16:45:00Z" })), { kind: "upcoming", text: "16:45" });
  assert.equal(scoreText(fx({ goals: { home: 2, away: 1 } })), "2 – 1");
  assert.equal(scoreText(fx({ goals: { home: 0, away: 0 } })), "0 – 0");
  assert.equal(scoreText(fx()), "–");
});

// ---------------------------------------------------------------- provider client
function fakeFetch(body: unknown, opts: { ok?: boolean; status?: number; throws?: boolean; badJson?: boolean } = {}) {
  const calls: { url: string; key: string }[] = [];
  const fn = async (url: string, init: { headers: Record<string, string> }) => {
    calls.push({ url, key: init.headers["x-apisports-key"] });
    if (opts.throws) throw new Error("network down");
    return { ok: opts.ok ?? true, status: opts.status ?? 200, json: async () => { if (opts.badJson) throw new Error("bad"); return body; } };
  };
  return { fn, calls };
}
test("provider sends the key and parameters, and returns the response array", async () => {
  const f = fakeFetch({ errors: [], response: [1, 2] });
  const p = createApiFootballProvider({ key: "secret", fetchFn: f.fn });
  assert.deepEqual(await p.call("/fixtures", { date: "2026-11-30", timezone: "Africa/Accra" }), [1, 2]);
  assert.equal(f.calls[0].key, "secret");
  assert.equal(f.calls[0].url, "https://v3.football.api-sports.io/fixtures?date=2026-11-30&timezone=Africa%2FAccra");
});
test("provider failures all become a plain provider error, without leaking the key", async () => {
  const cases: [string, ReturnType<typeof fakeFetch>][] = [
    ["http", fakeFetch({}, { ok: false, status: 429 })],
    ["network", fakeFetch({}, { throws: true })],
    ["json", fakeFetch({}, { badJson: true })],
    ["errors object (plan/quota)", fakeFetch({ errors: { plan: "Free plans do not have access to this season" }, response: [] })],
    ["no data", fakeFetch({ errors: [] })],
    ["not an object", fakeFetch("hello")],
  ];
  for (const [name, f] of cases) {
    await assert.rejects(
      createApiFootballProvider({ key: "topsecretkey", fetchFn: f.fn }).call("/x", {}),
      (e: unknown) => e instanceof ScoresError && e.code === "provider" && !e.message.includes("topsecretkey"),
      name,
    );
  }
});

// ---------------------------------------------------------------- service
class MemoryStore implements ScoresStore {
  rows = new Map<string, CacheRow>();
  usage = new Map<string, number>();
  failGet = false; failSave = false;
  async get(k: string) { if (this.failGet) throw new Error("db down"); return this.rows.get(k) ?? null; }
  async save(k: string, payload: unknown, at: Date) { if (this.failSave) throw new Error("db down"); this.rows.set(k, { payload, fetchedAt: at.getTime(), lastErrorAt: null }); }
  async markError(k: string, at: Date) { const r = this.rows.get(k); this.rows.set(k, { payload: r?.payload ?? null, fetchedAt: r?.fetchedAt ?? null, lastErrorAt: at.getTime() }); }
  async spendCall(day: string, max: number) { const n = this.usage.get(day) ?? 0; if (n >= max) return false; this.usage.set(day, n + 1); return true; }
}
function setup(opts: { budget?: number; body?: () => unknown; fail?: () => boolean } = {}) {
  let clock = Date.parse("2026-11-30T15:00:00Z");
  const store = new MemoryStore();
  let calls = 0;
  const provider = {
    async call(path: string, params: Record<string, string>) {
      calls++;
      if (opts.fail?.()) throw new ScoresError("provider", "boom");
      if (opts.body) return opts.body() as unknown[];
      if (path === "/standings") return [{ league: { id: 570, name: "Premier League", season: Number(params.season), standings: [[{ rank: 1, team: { name: "Kotoko" }, points: 3, goalsDiff: 1, all: { played: 1, win: 1, draw: 0, lose: 0, goals: { for: 1, against: 0 } } }]] } }];
      return [row(1, 39, "Arsenal", "Chelsea", "FT", "2026-11-30T12:30:00+00:00"), row(2, 570, "Kotoko", "Hearts", "NS", "2026-11-30T18:00:00+00:00"), row(3, 7777, "No", "Match")];
    },
  };
  const svc = createScoresService({ store, provider, now: () => new Date(clock), dailyBudget: opts.budget ?? 90 });
  return { svc, store, calls: () => calls, advance: (ms: number) => (clock += ms) };
}

test("service: fetches once, then serves everyone from the cache", async () => {
  const s = setup();
  const a = await s.svc.getFixtures("2026-11-30");
  assert.deepEqual(a.fixtures.map((f) => f.id), [2, 1], "filtered and Ghana first");
  assert.equal(a.stale, false);
  for (let i = 0; i < 20; i++) await s.svc.getFixtures("2026-11-30");
  assert.equal(s.calls(), 1);
  s.advance(31 * MIN); // idle (kick-off is 3h away) and older than 30 minutes
  await s.svc.getFixtures("2026-11-30");
  assert.equal(s.calls(), 2);
});
test("service: visitors arriving together share one provider call", async () => {
  const s = setup();
  const all = await Promise.all(Array.from({ length: 25 }, () => s.svc.getFixtures("2026-11-30")));
  assert.equal(s.calls(), 1);
  assert.ok(all.every((r) => r.fixtures.length === 2));
});
test("service: rejects dates outside the window and tables we do not offer, without calling the provider", async () => {
  const s = setup();
  await assert.rejects(s.svc.getFixtures("2026-12-20"), (e: unknown) => (e as ScoresError).code === "bad_request");
  await assert.rejects(s.svc.getFixtures("garbage"), (e: unknown) => (e as ScoresError).code === "bad_request");
  await assert.rejects(s.svc.getStandings(3), (e: unknown) => (e as ScoresError).code === "bad_request");
  await assert.rejects(s.svc.getStandings(999999), (e: unknown) => (e as ScoresError).code === "bad_request");
  assert.equal(s.calls(), 0);
});
test("service: the daily budget is a hard stop, and the last good copy is served instead", async () => {
  const s = setup({ budget: 2 });
  await s.svc.getFixtures("2026-11-30");           // call 1
  s.advance(31 * MIN);
  const again = await s.svc.getFixtures("2026-11-30"); // call 2
  assert.equal(again.stale, false);
  s.advance(31 * MIN);
  const over = await s.svc.getFixtures("2026-11-30");  // budget gone: stale copy
  assert.equal(over.stale, true);
  assert.equal(s.calls(), 2);
  await assert.rejects(s.svc.getFixtures("2026-12-01"), (e: unknown) => (e as ScoresError).code === "budget", "nothing cached for that day");
  assert.equal(s.calls(), 2);
});
test("service: after a provider failure it backs off instead of spending a call per visitor", async () => {
  let failing = true;
  const s = setup({ fail: () => failing });
  for (let i = 0; i < 10; i++) {
    await assert.rejects(s.svc.getFixtures("2026-11-30"), (e: unknown) => (e as ScoresError).code === "provider");
  }
  assert.equal(s.calls(), 1, "only the first visitor reached the provider");
  s.advance(6 * MIN);
  failing = false;
  assert.equal((await s.svc.getFixtures("2026-11-30")).fixtures.length, 2, "recovers after the back-off");
  assert.equal(s.calls(), 2);
});
test("service: a failing provider never hides a good cached copy", async () => {
  let failing = false;
  const s = setup({ fail: () => failing });
  await s.svc.getFixtures("2026-11-30");
  failing = true;
  s.advance(31 * MIN);
  const r = await s.svc.getFixtures("2026-11-30");
  assert.equal(r.stale, true);
  assert.equal(r.fixtures.length, 2);
  assert.equal(new Date(r.fetchedAt).getTime(), Date.parse("2026-11-30T15:00:00Z"), "reports when the data was really fetched");
});
test("service: a broken database is reported as unavailable and spends nothing", async () => {
  const s = setup();
  s.store.failGet = true;
  await assert.rejects(s.svc.getFixtures("2026-11-30"), (e: unknown) => (e as ScoresError).code === "unavailable");
  assert.equal(s.calls(), 0);
  s.store.failGet = false; s.store.failSave = true;
  await assert.rejects(s.svc.getFixtures("2026-11-30"), (e: unknown) => (e as ScoresError).code === "unavailable");
});
test("service: a cached entry with a wrong shape is ignored, not trusted", async () => {
  const s = setup();
  s.store.rows.set("fixtures:2026-11-30", { payload: { surprise: true }, fetchedAt: Date.parse("2026-11-30T14:59:00Z"), lastErrorAt: null });
  assert.equal((await s.svc.getFixtures("2026-11-30")).fixtures.length, 2);
  assert.equal(s.calls(), 1);
});
test("service: standings are cached for hours and fall back to last season when this one is empty", async () => {
  const s = setup();
  const t = await s.svc.getStandings(570);
  assert.equal(t.groups[0].rows[0].team.name, "Kotoko");
  await s.svc.getStandings(570);
  assert.equal(s.calls(), 1);
  s.advance(7 * HOUR);
  await s.svc.getStandings(570);
  assert.equal(s.calls(), 2);

  const seasons: string[] = [];
  const store = new MemoryStore();
  const svc = createScoresService({
    store, now: () => new Date("2026-11-30T15:00:00Z"),
    provider: { async call(_p, params) { seasons.push(params.season); return params.season === "2026" ? [] : [{ league: { name: "Premier League", season: 2025, standings: [[{ rank: 1, team: { name: "Hearts" } }]] } }]; } },
  });
  assert.equal((await svc.getStandings(570)).groups[0].rows[0].team.name, "Hearts");
  assert.deepEqual(seasons, ["2026", "2025"]);
});
test("service: the provider is only ever asked for one day at a time, in Ghana time", async () => {
  const seen: Record<string, string>[] = [];
  const svc = createScoresService({
    store: new MemoryStore(), now: () => new Date("2026-11-30T15:00:00Z"),
    provider: { async call(_p, params) { seen.push(params); return []; } },
  });
  await svc.getFixtures("2026-12-01");
  assert.deepEqual(seen, [{ date: "2026-12-01", timezone: "Africa/Accra" }]);
});

test("service: the allowed day window is configurable (free plan = 1 day either side)", async () => {
  const mk = (windowDays?: number) => {
    let calls = 0;
    const svc = createScoresService({ store: new MemoryStore(), now: () => new Date("2026-11-30T15:00:00Z"), windowDays, provider: { async call() { calls++; return []; } } });
    return { svc, calls: () => calls };
  };
  const free = mk();
  await free.svc.getFixtures("2026-12-01"); await free.svc.getFixtures("2026-11-29");
  await assert.rejects(free.svc.getFixtures("2026-12-02"), (e: unknown) => (e as ScoresError).code === "bad_request");
  await assert.rejects(free.svc.getFixtures("2026-11-28"), (e: unknown) => (e as ScoresError).code === "bad_request");
  assert.equal(free.calls(), 2, "out-of-window days never reach the provider");
  const paid = mk(3);
  await paid.svc.getFixtures("2026-12-03");
  await assert.rejects(paid.svc.getFixtures("2026-12-04"), (e: unknown) => (e as ScoresError).code === "bad_request");
  assert.ok(isServableDate("2026-12-03", "2026-11-30", 3) && !isServableDate("2026-12-04", "2026-11-30", 3));
});

test("service: a finished match's goals cost one provider call, then are kept for good", async () => {
  const s = setup({ body: () => [{ time: { elapsed: 90, extra: 1 }, team: { name: "Arsenal" }, player: { name: "A. One" }, type: "Goal", detail: "Normal Goal" }] });
  const a = await s.svc.getMatchGoals(55);
  assert.deepEqual(a.map((g) => [g.minute, g.extra, g.player]), [[90, 1, "A. One"]]);
  s.advance(48 * 60 * MIN);
  await s.svc.getMatchGoals(55);
  assert.equal(s.calls(), 1);
  await assert.rejects(s.svc.getMatchGoals(-1), (e: unknown) => e instanceof ScoresError && e.code === "bad_request");
});
test("service: goal lookups respect the daily budget", async () => {
  const s = setup({ budget: 1, body: () => [] });
  await s.svc.getMatchGoals(1);
  await assert.rejects(s.svc.getMatchGoals(2), (e: unknown) => e instanceof ScoresError && e.code === "budget");
});
