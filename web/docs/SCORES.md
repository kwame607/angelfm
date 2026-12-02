# Football scores

`/sports` (formerly `/scores`, which redirects) and the homepage "Today's football" strip show the Ghana Premier League,
Europe's top five leagues, European cups, international matches (every Black Stars
game) and CAF club cups, with league tables.

## How it works

Browser → the site's own `/api/scores` routes → server code → API-Football.

Visitors never reach API-Football. Responses are cached in two **private** Supabase
tables (`scores_cache`, `api_usage`; created by migration `…_scores.sql`; no client
access, only the server's secret key). One refresh serves everybody, and a hard
**daily call budget** (`SCORES_DAILY_BUDGET`, default 90) stops the plan allowance
being overspent. If the budget runs out or the provider fails, the last good copy is
shown (marked "may be out of date"); after a failure the server waits 5 minutes
before trying again.

Refresh times: matches live or about to start 5 min, otherwise 30 min for today,
6 h for other days; finished days are kept for good. League tables 6 h.

## Switching it on

1. Apply the migration **before** merging: `npx supabase db push`.
2. Vercel → Environment Variables: `API_FOOTBALL_KEY` (mark Sensitive) and, on the
   free plan, leave `SCORES_DAILY_BUDGET` blank (90). Paid Pro plan: `7000`.
3. Redeploy. Until the key is set, `/sports` shows "not switched on yet" and the
   homepage strip stays hidden.

Locally: put the same values in `web/.env.local`.

## Check coverage (do this first)

League IDs in `src/lib/scores/leagues.ts` were written from memory. Verify them
against your plan:

    cd web && npm run scores:check

It makes about 25 calls, lists each league, and reports whether the current season
has fixtures and tables on your plan. Run it once, on a day you have calls to spare,
and fix any wrong ID in `leagues.ts`. If Ghana Premier League shows no coverage, API-Football
cannot supply it and that league will simply be empty.

## Free plan vs paid plan

The free plan only serves **yesterday, today and tomorrow** and **no current-season
league tables** (seasons 2022-2024 only). So by default `/sports` offers three day tabs
and hides the tables section. After upgrading, set `SCORES_WINDOW_DAYS=3` (up to 7) and
`SCORES_SHOW_TABLES=true`, and raise `SCORES_DAILY_BUDGET` (e.g. 7000), then redeploy.

## Known limits

- The free plan can block current-season data. If `/sports` always errors, check the
  server log for a `[scores] provider:` line and the coverage script output.
- The budget counter resets at midnight Ghana time (UTC).
- Logos are only accepted from `*.api-sports.io`.
- Credit shown on the page: "Football data provided by API-Football".

## Sports news

Below the scores, `/sports` lists the latest six stories from the news category whose
slug is **`sports`**. Create that category in the admin (name "Sports", slug `sports`)
and put sports stories in it; the section appears automatically and is hidden while the
category is empty.
