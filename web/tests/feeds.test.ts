import test from "node:test";
import assert from "node:assert/strict";
import { cleanText, isMostlyLatin, normalizeLink, parseRss, parseRssDetailed, type FeedItem } from "../src/lib/feeds/rss.ts";
import { ingestAll, ingestFeed, type FeedStore, type FetchFn } from "../src/lib/feeds/ingest.ts";
import { hostAllowed } from "../src/lib/feeds/sources.ts";

const NOW = new Date("2026-12-02T12:00:00Z");
const HOSTS = ["voanews.com"];
const item = (o: { title?: string; link?: string; desc?: string; date?: string; guid?: string } = {}) => `<item>
  <title>${o.title ?? "A headline"}</title>
  <link>${o.link ?? "https://www.voanews.com/a/story/1.html"}</link>
  <description>${o.desc ?? "Short summary."}</description>
  <pubDate>${o.date ?? "Tue, 01 Dec 2026 17:24:47 -0500"}</pubDate>
  ${o.guid ? `<guid>${o.guid}</guid>` : ""}
</item>`;
const rss = (...items: string[]) => `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>${items.join("")}</channel></rss>`;
const parse = (xml: string, extra: object = {}) => parseRss(xml, { hosts: HOSTS, now: NOW, ...extra });

test("host allow-list matches the domain and its subdomains only", () => {
  assert.ok(hostAllowed("voanews.com", HOSTS) && hostAllowed("www.voanews.com", HOSTS) && hostAllowed("WWW.VOANEWS.COM", HOSTS));
  assert.ok(!hostAllowed("evilvoanews.com", HOSTS) && !hostAllowed("voanews.com.evil.test", HOSTS) && !hostAllowed("voanews.co", HOSTS));
});
test("text is cleaned: tags removed, entities decoded, whitespace collapsed", () => {
  assert.equal(cleanText("<p>Hello &amp; <b>welcome</b>\n  to   Ghana</p><script>alert(1)</script>", 100), "Hello & welcome to Ghana");
  assert.equal(cleanText("It&#39;s &quot;fine&quot; &rsquo; &#x41;", 100), `It's "fine" ’ A`);
  assert.equal(cleanText("&lt;script&gt;x&lt;/script&gt;", 100), "scriptx/script", "decoded angle brackets are dropped");
  assert.equal(cleanText(42, 10), "");
  const long = cleanText("word ".repeat(100), 50);
  assert.ok(long.length <= 50 && long.endsWith("…"));
  assert.ok(!long.includes("  "));
});
test("links must be https on the source's own domain; a missing scheme is read as https", () => {
  assert.equal(normalizeLink("https://www.voanews.com/a/x/1.html#top", HOSTS), "https://www.voanews.com/a/x/1.html");
  assert.equal(normalizeLink("voanews.com/a/x/1.html", HOSTS), "https://voanews.com/a/x/1.html");
  for (const bad of ["http://www.voanews.com/a", "https://evil.example/a", "https://voanews.com.evil.test/", "javascript:alert(1)", "https://user:pw@voanews.com/", "", "   ", null, 5, "https://www.voanews.com/" + "a".repeat(600)]) {
    assert.equal(normalizeLink(bad, HOSTS), null, String(bad));
  }
});
test("language filter keeps English and drops other scripts", () => {
  assert.ok(isMostlyLatin("Ghana wins 2-1 in Accra"));
  assert.ok(!isMostlyLatin("غانا تفوز بالمباراة"));
  assert.ok(!isMostlyLatin("12345 !!!"));
});
test("a normal feed becomes clean, newest-first headlines", () => {
  const out = parse(rss(
    item({ title: "Older", date: "Mon, 30 Nov 2026 10:00:00 +0000", link: "https://www.voanews.com/a/older/2.html" }),
    item({ title: "Newer &amp; better", desc: "<![CDATA[<p>Rich <i>text</i></p>]]>", date: "Wed, 02 Dec 2026 09:00:00 +0000", link: "voanews.com/a/newer/3.html" }),
  ));
  assert.deepEqual(out.map((i) => i.title), ["Newer & better", "Older"]);
  assert.equal(out[0].summary, "Rich text");
  assert.equal(out[0].link, "https://voanews.com/a/newer/3.html");
  assert.equal(out[0].publishedAt, "2026-12-02T09:00:00.000Z");
  assert.equal(out[0].guid, out[0].link, "falls back to the link when there is no guid");
});
test("bad items are skipped, good ones kept", () => {
  const out = parse(rss(
    item({ title: "Good" }),
    item({ title: "", link: "https://www.voanews.com/a/notitle/1.html" }),
    item({ title: "Off-site", link: "https://evil.example/a" }),
    item({ title: "Insecure", link: "http://www.voanews.com/a/http/1.html" }),
    item({ title: "No date", date: "whenever" }),
    item({ title: "Ancient", date: "Mon, 01 Jan 2024 00:00:00 +0000", link: "https://www.voanews.com/a/old/1.html" }),
    item({ title: "From the future", date: "Mon, 01 Jan 2029 00:00:00 +0000", link: "https://www.voanews.com/a/future/1.html" }),
    item({ title: "غانا تفوز", link: "https://www.voanews.com/a/arabic/1.html" }),
  ));
  assert.deepEqual(out.map((i) => i.title), ["Good"]);
});
test("duplicates are removed and the number of items is capped", () => {
  const dup = parse(rss(item({ guid: "same" }), item({ guid: "same", title: "Copy" })));
  assert.equal(dup.length, 1);
  const many = Array.from({ length: 50 }, (_, i) => item({ title: `Story ${i}`, link: `https://www.voanews.com/a/s/${i}.html`, date: `Wed, 02 Dec 2026 ${String(i % 10).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00 +0000` }));
  assert.equal(parse(rss(...many)).length, 30);
  assert.equal(parse(rss(...many), { limit: 5 }).length, 5);
});
test("a single item, an empty feed, and non-feeds are handled", () => {
  assert.equal(parse(rss(item())).length, 1);
  assert.deepEqual(parse(rss()), []);
  assert.throws(() => parse("<html><body>Not a feed</body></html>"), /not an RSS feed/);
  assert.throws(() => parse(""), /not/);
  assert.throws(() => parse("{\"json\":true}"), /not/);
});
test("script and markup inside titles or summaries never survive", () => {
  const out = parse(rss(item({ title: "&lt;img src=x onerror=alert(1)&gt;Hello", desc: "&lt;script&gt;alert(1)&lt;/script&gt;Safe" })));
  assert.ok(!/[<>]/.test(out[0].title + out[0].summary));
});

// ------------------------------------------------------------------ ingest
class Store implements FeedStore {
  saved = new Map<string, FeedItem[]>();
  marks: { feedId: string; result: unknown; keepSince: Date }[] = [];
  failSave = false;
  async saveItems(id: string, items: FeedItem[]) { if (this.failSave) throw new Error("db down"); this.saved.set(id, items); }
  async markFeed(feedId: string, result: unknown, _at: Date, keepSince: Date) { this.marks.push({ feedId, result, keepSince }); }
}
const feed = { id: "f1", sourceKey: "voa", feedUrl: "https://www.voanews.com/api/z-botl-vomx-tpertmq" };
const okFetch = (body: string, over: Partial<{ ok: boolean; status: number; url: string; len: string | null }> = {}): FetchFn =>
  async (url) => ({ ok: over.ok ?? true, status: over.status ?? 200, url: over.url ?? url, text: async () => body, headers: { get: () => over.len ?? null } });

test("ingest: saves headlines, marks success, and sets the retention cut-off", async () => {
  const s = new Store();
  const r = await ingestFeed(feed, { store: s, fetchFn: okFetch(rss(item())), now: () => NOW });
  assert.deepEqual([r.ok, r.saved], [true, 1]);
  assert.equal(s.saved.get("f1")?.length, 1);
  assert.deepEqual(s.marks[0].result, { ok: true });
  assert.equal(s.marks[0].keepSince.toISOString(), "2026-11-02T12:00:00.000Z");
});
test("ingest: every failure is recorded, nothing is saved, and no response text leaks", async () => {
  const cases: [string, FetchFn, RegExp][] = [
    ["http error", okFetch("SECRET BODY", { ok: false, status: 503 }), /HTTP 503/],
    ["redirect off-site", okFetch(rss(item()), { url: "https://evil.example/feed" }), /redirected/],
    ["too large (header)", okFetch(rss(item()), { len: "99999999" }), /too large/],
    ["too large (body)", okFetch("x".repeat(1_600_000)), /too large/],
    ["not a feed", okFetch("<html>SECRET BODY</html>"), /not a readable RSS/],
    ["network", async () => { throw new Error("connect ECONNREFUSED 10.0.0.1"); }, /ECONNREFUSED/],
    ["timeout", (_u, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })))), /too long/],
  ];
  for (const [name, fetchFn, re] of cases) {
    const s = new Store();
    const r = await ingestFeed(feed, { store: s, fetchFn, now: () => NOW, timeoutMs: 20 });
    assert.equal(r.ok, false, name);
    assert.match(r.error ?? "", re, name);
    assert.ok(!(r.error ?? "").includes("SECRET BODY"), name);
    assert.equal(s.saved.size, 0, name);
    assert.deepEqual((s.marks[0].result as { ok: boolean }).ok, false, name);
  }
});
test("ingest: unknown sources and off-domain feed addresses are never fetched", async () => {
  let fetched = 0;
  const fetchFn: FetchFn = async (u) => { fetched++; return okFetch(rss(item()))(u, null as never); };
  for (const f of [{ ...feed, sourceKey: "mystery" }, { ...feed, feedUrl: "https://evil.example/rss" }, { ...feed, feedUrl: "http://www.voanews.com/rss" }, { ...feed, feedUrl: "not a url" }]) {
    const r = await ingestFeed(f, { store: new Store(), fetchFn, now: () => NOW });
    assert.equal(r.ok, false);
  }
  assert.equal(fetched, 0);
});
test("ingest: a database failure is reported, and one bad feed does not stop the others", async () => {
  const s = new Store(); s.failSave = true;
  assert.equal((await ingestFeed(feed, { store: s, fetchFn: okFetch(rss(item())), now: () => NOW })).ok, false);
  const s2 = new Store();
  const results = await ingestAll([{ ...feed, id: "bad", sourceKey: "mystery" }, { ...feed, id: "good" }], { store: s2, fetchFn: okFetch(rss(item())), now: () => NOW });
  assert.deepEqual(results.map((r) => [r.feedId, r.ok]), [["bad", false], ["good", true]]);
});

test("the parser explains why items were skipped", () => {
  const { items, stats } = parseRssDetailed(rss(
    item({ title: "Good", link: "https://www.voanews.com/a/good/1.html" }),
    item({ title: "Good copy", guid: "https://www.voanews.com/a/good/1.html", link: "https://www.voanews.com/a/good/1.html" }),
    item({ title: "Old one", date: "Fri, 14 Mar 2025 22:05:55 -0400", link: "https://www.voanews.com/a/old/1.html" }),
    item({ title: "Old two", date: "Thu, 13 Mar 2025 22:05:55 -0400", link: "https://www.voanews.com/a/old/2.html" }),
    item({ title: "Elsewhere", link: "https://evil.example/a" }),
    item({ title: "غانا تفوز", link: "https://www.voanews.com/a/ar/1.html" }),
  ), { hosts: HOSTS, now: NOW });
  assert.equal(items.length, 1);
  assert.deepEqual(stats, { total: 6, kept: 1, tooOld: 2, unusable: 1, notEnglish: 1, duplicates: 1 });
});
test("ingest: a feed whose items are all stale saves nothing but says why", async () => {
  const stale = rss(item({ date: "Fri, 14 Mar 2025 22:05:55 -0400" }), item({ date: "Thu, 13 Mar 2025 22:05:55 -0400", link: "https://www.voanews.com/a/o/2.html" }));
  const r = await ingestFeed(feed, { store: new Store(), fetchFn: okFetch(stale), now: () => NOW });
  assert.deepEqual([r.ok, r.saved, r.stats?.total, r.stats?.tooOld], [true, 0, 2, 2]);
});
