// End-to-end test over the real MCP protocol, against a tiny fake of Supabase's REST API.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const uploads = [];
const requests = [];
let articles = [];
const fake = http.createServer((req, res) => {
  if (req.url === "/api/newsroom/upload") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks);
      uploads.push({ auth: req.headers.authorization, type: req.headers["content-type"], size: raw.length, text: raw.toString("latin1") });
      const bad = req.headers.authorization !== "Bearer upload-token-0123456789abcdef";
      res.writeHead(bad ? 401 : 201, { "content-type": "application/json" });
      res.end(JSON.stringify(bad ? { error: "unauthorized" } : { id: "33333333-3333-4333-8333-333333333333", url: "https://cdn.example/knust.webp", width: 706, height: 424 }));
    });
    return;
  }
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
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fake.address().port}`, SUPABASE_SECRET_KEY: "test-key", SITE_URL: `http://127.0.0.1:${fake.address().port}`, NEWSROOM_UPLOAD_TOKEN: "upload-token-0123456789abcdef" },
  });
  client = new Client({ name: "test", version: "0" });
  await client.connect(transport);
});
test.after(async () => { await client.close(); fake.close(); });

const run = (name, args) => client.callTool({ name, arguments: args });
const out = (r) => r.content[0].text;

test("exposes drafting tools and no publish or delete tool", async () => {
  const names = (await client.listTools()).tools.map((t) => t.name).sort();
  assert.deepEqual(names, ["check_duplicates", "create_draft_article", "get_article", "list_articles", "list_categories", "list_media", "update_draft_article", "upload_image"]);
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


// ---- picture upload
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

test("upload_image sends a real picture to the site with the token and returns the new id", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mcp-img-"));
  const file = path.join(dir, "knust.png");
  await writeFile(file, PNG);
  uploads.length = 0;
  const r = await run("upload_image", { file_path: file, alt_text: "The KNUST gate", folder: "news" });
  assert.ok(!r.isError, out(r));
  assert.match(out(r), /33333333-3333-4333-8333-333333333333/);
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].auth, "Bearer upload-token-0123456789abcdef");
  assert.match(uploads[0].type, /multipart\/form-data/);
  assert.match(uploads[0].text, /filename="knust\.png"/);
  assert.match(uploads[0].text, /The KNUST gate/);
  assert.ok(!out(r).includes("upload-token"), "the token is never shown to Claude");
});

test("upload_image refuses non-images, missing files, relative paths and oversized files before sending anything", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mcp-img-"));
  const fakePng = path.join(dir, "evil.png"); await writeFile(fakePng, "<script>alert(1)</script>");
  const big = path.join(dir, "big.png"); await writeFile(big, Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)]));
  uploads.length = 0;
  assert.match(out(await run("upload_image", { file_path: fakePng })), /not a JPG, PNG/);
  assert.match(out(await run("upload_image", { file_path: path.join(dir, "nope.png") })), /No file found/);
  assert.match(out(await run("upload_image", { file_path: "knust.png" })), /full path/);
  assert.match(out(await run("upload_image", { file_path: big })), /larger than 4 MB/);
  assert.match(out(await run("upload_image", { file_path: dir })), /not a file/);
  assert.equal(uploads.length, 0);
});

test("upload_image explains clearly when it is not set up", async () => {
  const t = new StdioClientTransport({
    command: process.execPath, args: ["src/server.mjs"],
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fake.address().port}`, SUPABASE_SECRET_KEY: "test-key", SITE_URL: "", NEWSROOM_UPLOAD_TOKEN: "" },
  });
  const c = new Client({ name: "test2", version: "0" });
  await c.connect(t);
  try {
    const r = await c.callTool({ name: "upload_image", arguments: { file_path: "/tmp/x.png" } });
    assert.equal(r.isError, true);
    assert.match(r.content[0].text, /not set up on this computer/);
  } finally { await c.close(); }
});
