import { XMLParser } from "fast-xml-parser";
import sanitizeHtml from "sanitize-html";
import { hostAllowed } from "./sources.ts";

/** One stored headline. Deliberately has no body text and no image. */
export interface FeedItem { guid: string; title: string; summary: string; link: string; publishedAt: string }

export const MAX_TITLE = 200;
export const MAX_SUMMARY = 280;
export const MAX_ITEMS_PER_FEED = 30;
export const MAX_AGE_DAYS = 30;
const DAY_MS = 86_400_000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" };
function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 31 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Plain text only: tags removed, entities decoded, whitespace collapsed, length bounded. */
export function cleanText(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} });
  const text = decodeEntities(stripped).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/** https only, host must belong to the source. A link with no scheme is read as https. */
export function normalizeLink(raw: unknown, hosts: string[]): string | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim();
  if (!s || s.length > 500) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s.replace(/^\/+/, "")}`;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    if (!hostAllowed(u.hostname, hosts)) return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

/** Our audience reads English: skip items whose title is mostly non-Latin script. */
export function isMostlyLatin(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const latin = letters.filter((c) => /\p{Script=Latin}/u.test(c)).length;
  return latin / letters.length >= 0.8;
}

const text = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object" && "#text" in v) return text((v as Record<string, unknown>)["#text"]);
  return "";
};

/** Why items were or were not kept (shown to the admin after "Refresh now"). */
export interface ParseStats { total: number; kept: number; tooOld: number; unusable: number; notEnglish: number; duplicates: number }

export interface ParseOptions { hosts: string[]; now: Date; limit?: number; maxAgeDays?: number }

/**
 * Reads an RSS 2.0 document into safe headline records. Anything malformed,
 * off-site, too old, future-dated or non-English is skipped. Throws if the
 * document is not RSS at all.
 */
export function parseRss(xml: string, opts: ParseOptions): FeedItem[] {
  return parseRssDetailed(xml, opts).items;
}

export function parseRssDetailed(xml: string, opts: ParseOptions): { items: FeedItem[]; stats: ParseStats } {
  const parser = new XMLParser({ ignoreAttributes: true, processEntities: false, trimValues: true, parseTagValue: false });
  let doc: unknown;
  try {
    doc = parser.parse(xml);
  } catch {
    throw new Error("not valid XML");
  }
  const channel = (doc as { rss?: { channel?: unknown } })?.rss?.channel;
  if (!channel || typeof channel !== "object") throw new Error("not an RSS feed");
  const raw = (channel as { item?: unknown }).item;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];

  const now = opts.now.getTime();
  const oldest = now - (opts.maxAgeDays ?? MAX_AGE_DAYS) * DAY_MS;
  const seen = new Set<string>();
  const out: FeedItem[] = [];
  const stats: ParseStats = { total: rows.length, kept: 0, tooOld: 0, unusable: 0, notEnglish: 0, duplicates: 0 };
  for (const r of rows) {
    if (!r || typeof r !== "object") { stats.unusable++; continue; }
    const row = r as Record<string, unknown>;
    const title = cleanText(stripCdata(text(row.title)), MAX_TITLE);
    const link = normalizeLink(stripCdata(text(row.link)) || stripCdata(text(row.guid)), opts.hosts);
    const when = Date.parse(stripCdata(text(row.pubDate)));
    if (!title || !link || !Number.isFinite(when)) { stats.unusable++; continue; }
    if (when < oldest) { stats.tooOld++; continue; }
    if (when > now + DAY_MS) { stats.unusable++; continue; } // dated far in the future
    if (!isMostlyLatin(title)) { stats.notEnglish++; continue; }
    const guid = (stripCdata(text(row.guid)) || link).slice(0, 500);
    if (seen.has(guid)) { stats.duplicates++; continue; }
    seen.add(guid);
    out.push({
      guid, title, link,
      summary: cleanText(stripCdata(text(row.description)), MAX_SUMMARY),
      publishedAt: new Date(Math.min(when, now)).toISOString(),
    });
  }
  out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const items = out.slice(0, opts.limit ?? MAX_ITEMS_PER_FEED);
  stats.kept = items.length;
  return { items, stats };
}

function stripCdata(s: string): string {
  const m = s.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  return m ? m[1] : s;
}
