# Deployment (Vercel) and launch checklist

Prerequisites done first: `ADMIN_SETUP.md` (Supabase + admin account) and
`STORAGE_SETUP.md` (image bucket; `R2_SETUP.md` is an optional alternative).

## 1. Vercel project

1. Import the GitHub repository. **Root Directory: `web`**. Framework: Next.js.
2. Plan: Pro (commercial use).
3. Environment variables (Production, and Preview if wanted):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from Supabase |
| `SUPABASE_SECRET_KEY` | from Supabase (server only; mark Sensitive) |
| `STORAGE_BUCKET` | only if not using the default `media` bucket |
| `ANTHROPIC_API_KEY` | **optional**, enables “Write with AI” in the news editor. Server-only: never prefix with `NEXT_PUBLIC_`. Create it at console.anthropic.com in the station's name and set a monthly spend limit there. `ANTHROPIC_MODEL` optionally overrides the model; do not set `ANTHROPIC_BASE_URL` in production |
| `API_FOOTBALL_KEY` | **optional**, enables `/sports` and the homepage football strip (`docs/SCORES.md`). Server-only; mark Sensitive. Apply the scores migration first. `SCORES_DAILY_BUDGET` defaults to 90 (free plan) |
| `CRON_SECRET` | **optional**, 16+ random characters; enables the 30-minute world-news refresh (`docs/WORLD_NEWS.md`). Server-only; mark Sensitive. Apply the world-news migration first |
| `R2_…` (five variables) | **optional**, only if using Cloudflare R2 instead of Supabase Storage |

   Image hosts are allowed at **build time** from `NEXT_PUBLIC_SUPABASE_URL` (and `R2_PUBLIC_BASE_URL` if used): change either → redeploy. Do **not** set `R2_ENDPOINT` in production.
4. Deploy. Then add the domain (Settings → Domains) and update DNS.
5. Supabase → Authentication → URL Configuration: set **Site URL** to the domain.

## 2. After the first deploy

- [ ] `/admin/login` works; sign-ups are off in Supabase.
- [ ] Add categories, one article: it appears on `/` and `/news`; the yellow "Design preview" banner is gone.
- [ ] Radio Settings: paste the real stream, press play on `/listen`, check the mobile mini-player stays while browsing.
- [ ] `/sports` shows today's matches (or a clear message) and league tables load; run `npm run scores:check` once.
- [ ] `/admin/feeds` → Refresh now; `/world` shows headlines (or a friendly empty message).
- [ ] `/robots.txt` and `/sitemap.xml` load; submit the sitemap in Google Search Console.
- [ ] Share an article link in WhatsApp: title, summary and image preview appear.
- [ ] A made-up address such as `/news/xyz` returns the 404 page.
- [ ] Run Lighthouse on `/`, `/news`, an article and `/listen` (mobile).
- [ ] Take a Supabase backup / enable PITR; schedule an R2 bucket copy.

## 3. Updating

Merge a pull request to `main` → Vercel deploys. Database changes are new files
in `supabase/migrations/` applied with `npx supabase db push` **before** merging code that needs them.

## 4. Known limitations (be aware, not blockers)

- **Rate limiting is per server instance** (in memory). It slows brute-force attempts but is not global on serverless. For stricter protection enable Supabase CAPTCHA (Auth → Attack Protection) and Vercel's firewall/rate-limit rules on `/admin/login`.
- **Audio/video upload** is not supported (Vercel request limit ~4.5 MB). Images only. Podcasts would need direct-to-R2 uploads.
- **Content-Security-Policy** is a conservative base (no framing, no plugins, same-origin forms). A strict script policy needs per-request nonces and was not added to avoid breaking Next.js.
- **Streams must be https**: browsers block http audio on https sites.
- **Listener capacity** is set by the streaming provider, not this site (the site never proxies audio).
- Live behaviour against real Supabase/R2/stream providers could only be tested with local fakes during development; do the checklist above on the real services.
