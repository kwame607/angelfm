/**
 * Publishers we are allowed to show headlines from. A source is added HERE,
 * in code, only after its reuse terms have been read and found to allow a
 * commercial site to show headline + short summary + link. The feed's host
 * and every item link must belong to one of the source's hosts, so a bad row
 * in the database can never make the server fetch (or link to) another site.
 */
export interface FeedSource {
  key: string;
  /** Registrable hosts; subdomains are allowed (www.voanews.com matches voanews.com). */
  hosts: string[];
}

export const FEED_SOURCES: FeedSource[] = [
  { key: "voa", hosts: ["voanews.com"] },
];

export const SOURCE_BY_KEY = new Map(FEED_SOURCES.map((s) => [s.key, s]));

export function hostAllowed(host: string, allowed: string[]): boolean {
  const h = host.toLowerCase();
  return allowed.some((a) => h === a || h.endsWith(`.${a}`));
}
