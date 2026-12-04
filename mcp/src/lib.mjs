// Pure helpers for the newsroom MCP server. No network, so they can be unit tested.
// The sanitiser and slug rules deliberately mirror web/src/lib/sanitize.ts and slug.ts,
// so a story saved here looks exactly like one typed in the admin.
import sanitizeHtml from "sanitize-html";

const OPTIONS = {
  allowedTags: ["p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "blockquote", "ul", "ol", "li", "a", "hr", "img", "figure", "figcaption"],
  allowedAttributes: { a: ["href", "title", "target", "rel"], img: ["src", "alt", "width", "height", "loading"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, rel: "noopener noreferrer nofollow", ...(attribs.href?.startsWith("mailto:") || attribs.href?.startsWith("tel:") ? {} : { target: "_blank" }) },
    }),
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
  },
  exclusiveFilter: (frame) => ["h2", "h3", "h4"].includes(frame.tag) && !frame.text.trim(),
};

export const sanitizeArticleHtml = (html) => sanitizeHtml(html, OPTIONS).trim();

export function htmlToText(html) {
  const spaced = html.replace(/<\/(p|h[1-6]|li|blockquote|figcaption)>|<br\s*\/?>/gi, " ");
  return sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function slugify(input, maxLength = 80) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’`]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
}

/** Summary used when none is given: the opening of the story, cut at 160 characters. */
export function makeExcerpt(bodyText) {
  return bodyText.length > 160 ? `${bodyText.slice(0, 157).trimEnd()}…` : bodyText;
}

/** First slug not in `taken`: base, base-2, base-3 ... (kept within 120 characters). */
export function uniqueSlug(base, taken) {
  const set = new Set(taken);
  if (!set.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, 120 - suffix.length).replace(/-+$/g, "")}${suffix}`;
    if (!set.has(candidate)) return candidate;
  }
  throw new Error("Could not find a free slug.");
}

/** Words worth searching on when looking for a story that may already exist. */
export function keywords(title) {
  const stop = new Set(["the", "and", "for", "with", "from", "that", "this", "after", "over", "into", "says", "say", "has", "have", "are", "was", "will", "new"]);
  return [...new Set(title.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [])].filter((w) => !stop.has(w)).slice(0, 6);
}

/** What kind of image these bytes are (by content, never by file name), or null. */
export function sniffImage(buf) {
  const b = buf;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1"))) return "gif";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  if (b.length >= 12 && b.subarray(4, 8).toString("latin1") === "ftyp" && /^avi[fs]$/.test(b.subarray(8, 12).toString("latin1"))) return "avif";
  return null;
}

/** Largest file we send. The site accepts 5 MB, but its host cuts requests off a little above 4 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
