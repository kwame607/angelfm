#!/usr/bin/env node
// Angel 96.1 FM newsroom MCP server.
//
// Lets Claude (Claude Desktop, Claude Code, ...) draft and edit news stories in the
// site's database so staff do not have to type them out by hand.
//
// Safety design:
//  * DRAFTS ONLY. There is no publish or delete tool. A person reads each draft and
//    presses Publish in the admin dashboard (Admin -> News).
//  * Published stories cannot be changed from here.
//  * Story HTML goes through the same allow-list sanitiser the website uses.
//  * Runs on a staff member's own computer (stdio). The database key stays in that
//    computer's environment and is never sent to Claude.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { MAX_IMAGE_BYTES, htmlToText, keywords, sniffImage, makeExcerpt, sanitizeArticleHtml, slugify, uniqueSlug, SLUG_PATTERN } from "./lib.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. See mcp/README.md.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const INSTRUCTIONS = `You help the Angel 96.1 FM newsroom (Ghana) write news drafts and save them as DRAFTS for an editor to review.

Editorial rules:
- Write only from material the person gives you (notes, a press release, a transcript, an interview). Never invent facts, quotes, names, numbers, places or dates. If something is missing or unclear, ask, or leave it out.
- Attribute claims to their source ("according to ...", "said ..."). Quote people only if the person gave you their exact words.
- Use clear, neutral, factual Ghanaian-English radio-news style: short sentences, the most important fact first, who/what/when/where up front.
- Do not copy articles from other websites. If given another outlet's story as a source, write an original short piece in your own words and name the source.
- Before creating a story, call check_duplicates so the same story is not saved twice.
- Always save as a draft. You cannot publish. Tell the person the draft is waiting in Admin -> News for review, and list anything you were unsure about so the editor can check it.
- Sports: the site publishes a short factual result report by itself (titled like "Hearts of Oak beat Asante Kotoko 2-1", slug "match-<id>") for each finished Ghana league or Black Stars match, and for the big clubs (Premier League big six, Real Madrid, Barcelona, Atlético Madrid, Bayern, PSG), with scorers and minutes. Those are already live and cannot be edited here. For reaction, scorers, analysis or interviews, write a SEPARATE story (with a different headline, in category "sports") and never repeat the result as if it were news you found. Add only what the reporter supplies. Never invent scorers, minutes, injuries, transfers or quotes. For an interview, quote only exact words from the transcript or notes, say who said them and where (post-match press conference, our own interview), and keep any single quote short.
- Pictures: upload_image adds a picture from the person's computer to the media library (only when they name the file and ask for it), then use the returned id as featured_image_id with a short, accurate image_alt describing what the picture shows. Never upload anything else. Published stories cannot be changed here, so attach the picture while the story is still a draft.
- Body HTML may use only: p, h2, h3, h4, strong, em, u, s, blockquote, ul, ol, li, a (https links), hr, br. The headline is the title field, so do not repeat it in the body.`;

const server = new McpServer({ name: "angelfm-newsroom", version: "0.1.0" }, { instructions: INSTRUCTIONS });

const text = (obj) => ({ content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }] });
const fail = (message) => ({ isError: true, content: [{ type: "text", text: message }] });
const SAFE_COLUMNS = "id,slug,title,excerpt,status,published_at,author_name,updated_at,categories(slug,name)";
const flat = (r) => ({ id: r.id, slug: r.slug, title: r.title, excerpt: r.excerpt, status: r.status, published_at: r.published_at, author_name: r.author_name, updated_at: r.updated_at, category: r.categories?.slug ?? null });

async function categoryId(slug) {
  if (!slug) return { id: null };
  const { data, error } = await db.from("categories").select("id").eq("slug", slug).maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: `No category with slug "${slug}". Call list_categories to see the valid ones.` };
  return { id: data.id };
}

async function mediaOk(id) {
  if (!id) return true;
  const { data } = await db.from("media").select("id,mime_type").eq("id", id).maybeSingle();
  return Boolean(data && data.mime_type.startsWith("image/"));
}

async function audit(action, entityId, summary) {
  const { error } = await db.from("audit_logs").insert({ actor_id: null, action, entity_type: "article", entity_id: entityId, summary, metadata: { via: "mcp" } });
  if (error) console.error("[audit]", error.message);
}

const fields = {
  title: z.string().trim().min(1).max(200).describe("Headline, 200 characters max."),
  body_html: z.string().max(100000).describe("Story body as simple HTML (p, h2, h3, strong, em, blockquote, ul/ol/li, a). Do not repeat the headline."),
  excerpt: z.string().trim().max(500).optional().describe("One- or two-sentence summary, 500 characters max. Leave out to use the opening of the story."),
  category_slug: z.string().optional().describe("Category slug from list_categories, e.g. local, politics, business, sports."),
  author_name: z.string().trim().max(120).optional().describe("Byline. Use the reporter's name if given, else leave out."),
  featured_image_id: z.uuid().optional().describe("Image id from list_media."),
  image_alt: z.string().trim().max(300).optional().describe("Short description of the featured image for screen readers."),
  seo_title: z.string().trim().max(70).optional(),
  seo_description: z.string().trim().max(200).optional(),
};

server.registerTool("list_categories", {
  title: "List categories", description: "List the news categories (name and slug) a story can be filed under.",
  inputSchema: {}, annotations: { readOnlyHint: true },
}, async () => {
  const { data, error } = await db.from("categories").select("name,slug").order("name");
  return error ? fail(error.message) : text(data);
});

server.registerTool("list_articles", {
  title: "List stories", description: "List recent stories (newest first), optionally filtered by status or a word in the title.",
  inputSchema: { status: z.enum(["draft", "published"]).optional(), search: z.string().trim().max(80).optional(), limit: z.number().int().min(1).max(50).default(15) },
  annotations: { readOnlyHint: true },
}, async ({ status, search, limit }) => {
  let q = db.from("news_articles").select(SAFE_COLUMNS).order("updated_at", { ascending: false }).limit(limit);
  if (status) q = q.eq("status", status);
  if (search) q = q.ilike("title", `%${search.replace(/[%_\\]/g, " ")}%`);
  const { data, error } = await q;
  return error ? fail(error.message) : text((data ?? []).map(flat));
});

server.registerTool("get_article", {
  title: "Read a story", description: "Get the full text and details of one story by id or slug.",
  inputSchema: { id: z.uuid().optional(), slug: z.string().optional() }, annotations: { readOnlyHint: true },
}, async ({ id, slug }) => {
  if (!id && !slug) return fail("Give an id or a slug.");
  let q = db.from("news_articles").select(`${SAFE_COLUMNS},body_html,image_alt,featured_image_id,seo_title,seo_description`);
  q = id ? q.eq("id", id) : q.eq("slug", slug);
  const { data, error } = await q.maybeSingle();
  if (error) return fail(error.message);
  return data ? text({ ...flat(data), body_html: data.body_html, image_alt: data.image_alt, featured_image_id: data.featured_image_id, seo_title: data.seo_title, seo_description: data.seo_description }) : fail("Story not found.");
});

server.registerTool("check_duplicates", {
  title: "Check for similar stories", description: "Look for existing stories with a similar headline. Call this BEFORE create_draft_article.",
  inputSchema: { title: z.string().trim().min(1).max(200) }, annotations: { readOnlyHint: true },
}, async ({ title }) => {
  const words = keywords(title);
  const found = new Map();
  const { data: same } = await db.from("news_articles").select(SAFE_COLUMNS).eq("slug", slugify(title, 120)).limit(1);
  for (const r of same ?? []) found.set(r.id, r);
  for (const w of words) {
    const { data } = await db.from("news_articles").select(SAFE_COLUMNS).ilike("title", `%${w}%`).order("updated_at", { ascending: false }).limit(5);
    for (const r of data ?? []) found.set(r.id, r);
  }
  const rows = [...found.values()].map((r) => ({ ...flat(r), shared_words: words.filter((w) => r.title.toLowerCase().includes(w)).length })).sort((a, b) => b.shared_words - a.shared_words).slice(0, 8);
  return text(rows.length ? { similar_stories: rows } : "No similar stories found.");
});

server.registerTool("list_media", {
  title: "List uploaded images", description: "List images uploaded to the site (id, file name, alt text) so one can be set as a story's featured image. Add a new picture with upload_image or in Admin -> Media.",
  inputSchema: { search: z.string().trim().max(60).optional(), limit: z.number().int().min(1).max(40).default(15) }, annotations: { readOnlyHint: true },
}, async ({ search, limit }) => {
  let q = db.from("media").select("id,filename,alt_text,folder,width,height,created_at").like("mime_type", "image/%").order("created_at", { ascending: false }).limit(limit);
  if (search) q = q.ilike("filename", `%${search.replace(/[%_\\]/g, " ")}%`);
  const { data, error } = await q;
  return error ? fail(error.message) : text(data);
});

server.registerTool("upload_image", {
  title: "Upload a picture", description: "Add a picture from this computer to the site's media library, then use its id as a story's featured_image_id. Only for a picture the person named. It can only add images: nothing is deleted or replaced.",
  inputSchema: {
    file_path: z.string().trim().min(1).max(500).describe("Full path of the image on this computer, e.g. /home/ama/Downloads/knust.png or ~/Downloads/knust.png."),
    alt_text: z.string().trim().max(300).optional().describe("Short description of what the picture shows, for screen readers."),
    folder: z.enum(["news", "general"]).default("news"),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
}, async ({ file_path, alt_text, folder }) => {
  const site = process.env.SITE_URL, token = process.env.NEWSROOM_UPLOAD_TOKEN;
  if (!site || !token) return fail("Picture upload is not set up on this computer. Add SITE_URL and NEWSROOM_UPLOAD_TOKEN to the connection settings (see mcp/README.md), then restart Claude. Until then, upload the picture in Admin -> Media.");
  const full = file_path === "~" || file_path.startsWith("~/") ? path.join(homedir(), file_path.slice(1)) : file_path;
  if (!path.isAbsolute(full)) return fail("Give the full path of the file, starting with / (or ~/).");
  let info;
  try { info = await stat(full); } catch { return fail(`No file found at ${full}.`); }
  if (!info.isFile()) return fail("That path is not a file.");
  if (info.size > MAX_IMAGE_BYTES) return fail("That image is larger than 4 MB. Make it smaller (or upload it in Admin -> Media, which shrinks big photos for you) and try again.");
  const bytes = await readFile(full);
  const kind = sniffImage(bytes);
  if (!kind) return fail("That file is not a JPG, PNG, WebP, GIF or AVIF image.");

  const form = new FormData();
  form.append("file", new Blob([bytes], { type: `image/${kind}` }), path.basename(full).slice(0, 200));
  form.append("folder", folder);
  if (alt_text) form.append("alt_text", alt_text);
  let res;
  try {
    res = await fetch(`${site.replace(/\/$/, "")}/api/newsroom/upload`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form, signal: AbortSignal.timeout(30000) });
  } catch {
    return fail("Could not reach the website to upload the picture. Check SITE_URL and the internet connection.");
  }
  let body = {};
  try { body = await res.json(); } catch { /* not JSON */ }
  if (res.status === 401) return fail("The website rejected the upload token. Check NEWSROOM_UPLOAD_TOKEN matches the one set on the website.");
  if (res.status === 503) return fail("Picture upload is switched off on the website (NEWSROOM_UPLOAD_TOKEN or file storage is not set there).");
  if (!res.ok) return fail(`The website could not take the picture: ${typeof body.error === "string" ? body.error : `error ${res.status}`}`);
  return text({ id: body.id, url: body.url, width: body.width, height: body.height, next: "Use this id as featured_image_id when saving the draft (and write an accurate image_alt)." });
});

server.registerTool("create_draft_article", {
  title: "Save a story as a draft",
  description: "Save a new story as a DRAFT for an editor to review and publish in the admin. It is never published automatically.",
  inputSchema: fields, annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
}, async (a) => {
  const body = sanitizeArticleHtml(a.body_html);
  const bodyText = htmlToText(body);
  if (!bodyText) return fail("The story body is empty after cleaning. Write the story text.");
  const cat = await categoryId(a.category_slug);
  if (cat.error) return fail(cat.error);
  if (!(await mediaOk(a.featured_image_id))) return fail("featured_image_id is not an image in the media library. Call list_media.");

  const base = slugify(a.title, 120) || "story";
  if (!SLUG_PATTERN.test(base)) return fail("Could not make a web address from that headline.");
  const { data: taken } = await db.from("news_articles").select("slug").like("slug", `${base}%`).limit(200);
  const slug = uniqueSlug(base, (taken ?? []).map((r) => r.slug));

  const { data, error } = await db.from("news_articles").insert({
    slug, title: a.title, excerpt: a.excerpt || makeExcerpt(bodyText), body_html: body, category_id: cat.id,
    author_name: a.author_name ?? null, featured_image_id: a.featured_image_id ?? null, image_alt: a.image_alt ?? "",
    status: "draft", published_at: null, is_featured: false, is_trending: false,
    seo_title: a.seo_title ?? null, seo_description: a.seo_description ?? null,
  }).select("id,slug,title").single();
  if (error) return fail(`Could not save: ${error.message}`);
  await audit("article.draft_created", data.id, `Draft created via MCP: ${data.title}`);
  return text({ saved: "draft", id: data.id, slug: data.slug, where_to_review: "Admin -> News (status: Draft). An editor must review it and press Publish.", note: a.category_slug ? undefined : "No category set: the editor must choose one before publishing.", needs_image: a.featured_image_id ? undefined : "No featured image yet." });
});

server.registerTool("update_draft_article", {
  title: "Edit a draft", description: "Change fields of an existing DRAFT. Published stories cannot be edited here.",
  inputSchema: { id: z.uuid(), ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()])) },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
}, async ({ id, ...a }) => {
  const { data: cur, error: e0 } = await db.from("news_articles").select("id,status,title").eq("id", id).maybeSingle();
  if (e0) return fail(e0.message);
  if (!cur) return fail("Story not found.");
  if (cur.status !== "draft") return fail("This story is published. Only drafts can be edited here; ask an editor to change it in the admin.");

  const patch = {};
  if (a.title !== undefined) patch.title = a.title;
  if (a.body_html !== undefined) {
    const body = sanitizeArticleHtml(a.body_html);
    if (!htmlToText(body)) return fail("The story body is empty after cleaning.");
    patch.body_html = body;
    if (a.excerpt === undefined) patch.excerpt = makeExcerpt(htmlToText(body));
  }
  if (a.excerpt !== undefined) patch.excerpt = a.excerpt;
  if (a.author_name !== undefined) patch.author_name = a.author_name;
  if (a.image_alt !== undefined) patch.image_alt = a.image_alt;
  if (a.seo_title !== undefined) patch.seo_title = a.seo_title;
  if (a.seo_description !== undefined) patch.seo_description = a.seo_description;
  if (a.category_slug !== undefined) { const c = await categoryId(a.category_slug); if (c.error) return fail(c.error); patch.category_id = c.id; }
  if (a.featured_image_id !== undefined) { if (!(await mediaOk(a.featured_image_id))) return fail("featured_image_id is not an image in the media library."); patch.featured_image_id = a.featured_image_id; }
  if (!Object.keys(patch).length) return fail("Nothing to change.");

  const { error } = await db.from("news_articles").update(patch).eq("id", id).eq("status", "draft");
  if (error) return fail(`Could not save: ${error.message}`);
  await audit("article.draft_updated", id, `Draft edited via MCP: ${patch.title ?? cur.title}`);
  return text({ saved: "draft", id, changed: Object.keys(patch) });
});

// Ready-made starting points for matchday. They appear in the client's prompt picker.
const userMsg = (t) => ({ messages: [{ role: "user", content: { type: "text", text: t } }] });

server.registerPrompt("match_report", {
  title: "Match story (sports desk)",
  description: "Turn a reporter's match notes into a story that adds to the automatic result report (reaction, key moments, what is next).",
  argsSchema: { notes: z.string().min(1).describe("Your notes: result, scorers, key moments, reactions."), teams: z.string().optional().describe('e.g. "Hearts of Oak vs Asante Kotoko"') },
}, ({ notes, teams }) => userMsg(
  `Write a match story for the sports desk from the notes below${teams ? ` (${teams})` : ""}.\n\n` +
  `1. The site already publishes a one-line factual result for finished Ghana matches, so do not just repeat the score. Write what the result report cannot: how the game went, key moments, reaction, what comes next.\n` +
  `2. Run check_duplicates, then create_draft_article in category "sports".\n` +
  `3. Use only facts from my notes. Do not invent scorers, minutes or quotes; list anything missing at the end.\n` +
  `4. Short sentences, the most important fact first.\n\nNotes:\n${notes}`,
));

server.registerPrompt("post_match_interview", {
  title: "Post-match interview (sports desk)",
  description: "Write up a manager or player reaction from a transcript or notes, with accurate attributed quotes.",
  argsSchema: { transcript: z.string().min(1).describe("Transcript or notes of what was said."), speaker: z.string().min(1).describe("Who spoke, e.g. \"Hearts of Oak coach ...\""), source: z.string().min(1).describe("Where it was said, e.g. \"our own interview after the match\" or \"the club's press conference\"") },
}, ({ transcript, speaker, source }) => userMsg(
  `Write a short post-match reaction story (150 to 300 words) quoting ${speaker}, said in ${source}.\n\n` +
  `- Use only exact words from the transcript inside quotation marks; paraphrase the rest. Keep each quote short.\n` +
  `- Say who said it and where. Do not add opinions of your own.\n` +
  `- Run check_duplicates, then create_draft_article in category "sports" with a headline built around the most newsworthy thing said. Tell me anything unclear that the editor should check.\n\nTranscript:\n${transcript}`,
));

await server.connect(new StdioServerTransport());
console.error("Angel FM newsroom MCP server ready (drafts only).");
