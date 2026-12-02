# World news

`/world` shows headlines from other publishers (starting with Voice of America), each
with a short summary and a link to read the full story at the source. The admin page
**World news** (`/admin/feeds`) switches sources on and off and shows whether each is
still publishing.

## What is and is not shown

Headline, summary (max 280 characters, plain text), link and the source's credit. The page shows one featured card (with our own world map, `public/brand/world-map.svg`, drawn from Natural Earth public-domain data with Accra marked) and the rest as a plain list.
**Never** the article text and **never** images: that keeps the site inside what
publishers' terms generally allow and avoids wire-agency and photo rights.

## How it works

Vercel Cron calls `/api/cron/feeds` once a day (`vercel.json`; the free Hobby plan allows nothing more often). For refreshes every 30 minutes, the free GitHub Actions job `.github/workflows/refresh-world-news.yml` calls the same route; set the `CRON_SECRET` secret and `SITE_URL` variable in GitHub (details at the top of that file). The route requires
`Authorization: Bearer $CRON_SECRET`, fetches each enabled feed, cleans it, and stores
the headlines in `feed_items` (kept 30 days, 30 per feed). Visitors only ever read the
stored rows; a slow or broken source cannot slow the site. A failed fetch is recorded
against the feed (shown in the admin) and the old headlines stay.

Safety rules in code (`src/lib/feeds`): feeds and every item link must be **https** on
the source's own domain (`sources.ts`); redirects off that domain are refused; responses
over 1.5 MB or slower than 8 s are refused; text is stripped to plain text; items that
are old, future-dated, off-domain, duplicated or mostly non-Latin script are skipped.

## Setting it up

1. Apply the migration **before** merging: `npx supabase db push`
   (`20261202000006_world_news.sql` and `…07_world_news_voa_live_feed.sql`; they add Voice of America feeds).
2. Vercel → Environment Variables: `CRON_SECRET` (any random 16+ characters; mark Sensitive). Redeploy.
   Hobby allows daily cron only; use the GitHub job for more frequent refreshes (or Vercel Pro).
3. Open `/admin/feeds` and press **Refresh now** to fetch the first headlines without
   waiting for the schedule. Then check `/world`.

Locally there is no scheduler: use **Refresh now**, or call
`curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/feeds`.

## Adding another source

A source is added only after its reuse terms are read and allow a **commercial** site
to show headline + summary + link (the BBC, for example, requires permission for
business use). Then:

1. Add `{ key, hosts }` to `src/lib/feeds/sources.ts`.
2. Add a migration inserting the `news_feeds` row (name, feed URL, credit, a note of what
   the terms say and the date you checked). Set `enabled` as you wish.
3. Update `tests/feeds.test.ts` if the source needs special handling.

## Voice of America notes

VOA states that text, audio and video "produced exclusively by the Voice of America is in
the public domain" and asks for credit. Its AP/AFP/Reuters stories and many photos are
**not** public domain, which is why we show only headlines and links. The VOA name may not
be used commercially without permission beyond credit text, so the site shows a plain
"Voice of America" credit and no logo. VOA's English services have been scaled back, so
check `/admin/feeds`: if "Newest headline" is old, the feed has gone quiet.

As of 2026-12-02 the VOA **Africa** feed is dead (newest story March 2025) and is switched
off. The live **VOA World** feed carries English stories from VOA's language services
(Iran, Iraq, China, Taiwan, Russia, US), with almost nothing about Africa or Ghana. For
Africa-focused coverage another source is needed once its terms are cleared.
