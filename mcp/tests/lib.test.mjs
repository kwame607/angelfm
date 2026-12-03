import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeArticleHtml, htmlToText, slugify, makeExcerpt, uniqueSlug, keywords, SLUG_PATTERN } from "../src/lib.mjs";

test("sanitiser removes scripts, handlers and unsafe links but keeps formatting", () => {
  const out = sanitizeArticleHtml('<p onclick="x()">Hi <strong>there</strong></p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><a href="https://example.com">ok</a><img src="http://x/y.png">');
  assert.ok(!out.includes("script") && !out.includes("onclick") && !out.includes("javascript:"));
  assert.ok(out.includes("<strong>there</strong>"));
  assert.ok(out.includes('rel="noopener noreferrer nofollow"'));
  assert.ok(!out.includes("http://x/y.png"), "non-https images are dropped");
});

test("empty headings are removed", () => assert.equal(sanitizeArticleHtml("<h2> </h2><p>a</p>"), "<p>a</p>"));

test("htmlToText flattens markup", () => assert.equal(htmlToText("<p>One</p><p>Two <b>three</b></p>"), "One Two three"));

test("slugify matches the database pattern", () => {
  const s = slugify("Cabinet Reshuffle: What’s Next? Ghana’s “Big” Day!");
  assert.equal(s, "cabinet-reshuffle-whats-next-ghanas-big-day");
  assert.match(s, SLUG_PATTERN);
  assert.equal(slugify("Café Ébène"), "cafe-ebene");
});

test("excerpt is cut at 160 characters", () => {
  assert.equal(makeExcerpt("short"), "short");
  const e = makeExcerpt("a".repeat(300));
  assert.ok(e.length <= 160 && e.endsWith("…"));
});

test("uniqueSlug adds a numeric suffix", () => {
  assert.equal(uniqueSlug("story", []), "story");
  assert.equal(uniqueSlug("story", ["story"]), "story-2");
  assert.equal(uniqueSlug("story", ["story", "story-2"]), "story-3");
  assert.ok(uniqueSlug("a".repeat(120), ["a".repeat(120)]).length <= 120);
});

test("keywords skip short and filler words", () => {
  assert.deepEqual(keywords("The Black Stars win after a late goal"), ["black", "stars", "late", "goal"]);
});
