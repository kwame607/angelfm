// End-to-end test over the real MCP protocol, against a tiny fake of Supabase's REST API.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const requests = [];
let articles = [];
const fake = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const u = new URL(req.url, "http://x");
    const table = u.pathname.split("/").pop();
    const body = raw ? JSON.parse(raw) : null;
    requests.push({ method: req.method, table, query: u.search, body });
    const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
    const wantsOne = (req.headers.accept ?? "").includes("vnd.pgrst.object");
    if (table === "categories") return send(200, wantsOne ? { id: "11111111-1111-4111-8111-111111111111" } : [{ id: "11111111-1111-4111-8111-111111111111", slug: "local", name: "Local" }]);
    if (table === "audit_logs") return send(201, []);
    if (table === "news_articles" && req.method === "POST") { const row = { id: "22222222-2222-4222-8222-222222222222", ...body }; articles.push(row); return send(201, wantsOne ? row : [row]); }
    if (table === "news_articles" && req.method === "GET") {
      const id = u.searchParams.get("id");
      const found = articles.filter((a) => !id || `eq.${a.id}` === id);
      return send(200, wantsOne ? (found[0] ?? null) : found);
    }
    send(200, []);
  });
});

let client;
test.before(async () => {
  await new Promise((r) => fake.listen(0, "127.0.0.1", r));
  const transport = new StdioClientTransport({
    command: process.execPath, args: ["src/server.mjs"],
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fake.address().port}`, SUPABASE_SECRET_KEY: "test-key" },
  });
  client = new Client({ name: "test", version: "0" });
  await client.connect(transport);
});
test.after(async () => { await client.close(); fake.close(); });

const run = (name, args) => client.callTool({ name, arguments: args });
const out = (r) => r.content[0].text;

test("exposes drafting tools and no publish or delete tool", async () => {
  const names = (await client.listTools()).tools.map((t) => t.name).sort();
  assert.deepEqual(names, ["check_duplicates", "create_draft_article", "get_article", "list_articles", "list_categories", "list_media", "update_draft_article"]);
  assert.ok(!names.some((n) => /publish|delete|remove/.test(n)));
});

test("server tells Claude the editorial rules", () => {
  assert.match(client.getInstructions() ?? "", /never invent facts/i);
});

test("sports prompts exist and tell Claude to quote only exact words", async () => {
  const names = (await client.listPrompts()).prompts.map((p) => p.name).sort();
  assert.deepEqual(names, ["match_report", "post_match_interview"]);
  const r = await client.getPrompt({ name: "post_match_interview", arguments: { transcript: "We were good.", speaker: "the coach", source: "the press conference" } });
  const t = r.messages[0].content.text;
  assert.match(t, /exact words/);
  assert.match(t, /We were good\./);
  const m = await client.getPrompt({ name: "match_report", arguments: { notes: "2-1, late winner" } });
  assert.match(m.messages[0].content.text, /create_draft_article/);
  assert.match(client.getInstructions() ?? "", /match-<id>/);
});

test("create_draft_article saves a sanitised DRAFT and never a published story", async () => {
  requests.length = 0;
  const r = await run("create_draft_article", { title: "Black Stars train ahead of friendly", body_html: '<p onclick="x()">Training began on Tuesday.</p><script>alert(1)</script>', category_slug: "local" });
  assert.ok(!r.isError, out(r));
  const insert = requests.find((q) => q.table === "news_articles" && q.method === "POST");
  assert.equal(insert.body.status, "draft");
  assert.equal(insert.body.published_at, null);
  assert.equal(insert.body.is_featured, false);
  assert.ok(!insert.body.body_html.includes("script") && !insert.body.body_html.includes("onclick"));
  assert.equal(insert.body.slug, "black-stars-train-ahead-of-friendly");
  assert.equal(insert.body.excerpt, "Training began on Tuesday.");
  assert.match(out(r), /Admin -> News/);
});

test("rejects bad input", async () => {
  assert.ok((await run("create_draft_article", { title: "x".repeat(201), body_html: "<p>a</p>" })).isError);
  assert.ok((await run("create_draft_article", { title: "Empty", body_html: "<script>x</script>" })).isError);
});

test("a published story cannot be edited", async () => {
  articles = [{ id: "33333333-3333-4333-8333-333333333333", status: "published", title: "Live story" }];
  const r = await run("update_draft_article", { id: "33333333-3333-4333-8333-333333333333", title: "Changed" });
  assert.ok(r.isError);
  assert.match(out(r), /published/);
  assert.ok(!requests.some((q) => q.method === "PATCH"));
});
