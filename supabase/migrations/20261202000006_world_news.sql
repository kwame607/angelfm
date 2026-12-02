-- World news: headlines pulled from other publishers' RSS feeds (headline,
-- short summary and a link back; never full article text or images).
--
-- news_feeds   one row per feed. The source_key must exist in the app's
--              source allow-list (src/lib/feeds/sources.ts), which is where a
--              publisher's reuse terms are checked before a feed is added.
-- feed_items   the stored headlines.
--
-- Visitors can read ENABLED feeds and their items only. The admin can switch a
-- feed on or off (and nothing else) from the dashboard. All writes to
-- feed_items and feed status happen server-side with the service-role key.

create table public.news_feeds (
  id              uuid primary key default gen_random_uuid(),
  source_key      text not null unique check (source_key ~ '^[a-z0-9-]{1,40}$'),
  name            text not null check (char_length(name) between 1 and 80),
  feed_url        text not null unique check (feed_url ~ '^https://' and char_length(feed_url) <= 300),
  credit_text     text not null check (char_length(credit_text) between 1 and 80),
  credit_url      text not null check (credit_url ~ '^https://' and char_length(credit_url) <= 300),
  terms_note      text not null default '' check (char_length(terms_note) <= 500),
  enabled         boolean not null default false,
  last_fetched_at timestamptz,
  last_success_at timestamptz,
  last_error      text check (last_error is null or char_length(last_error) <= 300),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger news_feeds_updated_at before update on public.news_feeds
  for each row execute function public.set_updated_at();

create table public.feed_items (
  id           uuid primary key default gen_random_uuid(),
  feed_id      uuid not null references public.news_feeds(id) on delete cascade,
  guid         text not null check (char_length(guid) between 1 and 500),
  title        text not null check (char_length(title) between 1 and 200),
  summary      text not null default '' check (char_length(summary) <= 400),
  link         text not null check (link ~ '^https://' and char_length(link) <= 500),
  published_at timestamptz not null,
  fetched_at   timestamptz not null default now(),
  unique (feed_id, guid)
);
create index feed_items_published_idx on public.feed_items (published_at desc);

alter table public.news_feeds enable row level security;
alter table public.feed_items enable row level security;

create policy "public reads enabled feeds" on public.news_feeds
  for select to anon, authenticated using (enabled);
create policy "admin reads all feeds" on public.news_feeds
  for select to authenticated using ((select public.is_admin()));
create policy "admin switches feeds on and off" on public.news_feeds
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public reads items of enabled feeds" on public.feed_items
  for select to anon, authenticated
  using (exists (select 1 from public.news_feeds f where f.id = feed_id and f.enabled));
create policy "admin reads all feed items" on public.feed_items
  for select to authenticated using ((select public.is_admin()));

-- Clients get the minimum: read both tables, and flip `enabled` (nothing else).
revoke all on public.news_feeds, public.feed_items from anon, authenticated;
grant select on public.news_feeds, public.feed_items to anon, authenticated;
grant update (enabled) on public.news_feeds to authenticated;
grant all on public.news_feeds, public.feed_items to service_role;

-- First source: Voice of America (Africa). VOA states that "All text, audio and
-- video material produced exclusively by the Voice of America is in the public
-- domain" and asks for credit (voanews.com/terms-use-and-privacy-notice).
-- Its wire stories (AP/AFP/Reuters) and many photos are NOT public domain, so
-- the site shows only headline + short summary + a link, never images or text.
insert into public.news_feeds (source_key, name, feed_url, credit_text, credit_url, terms_note, enabled) values (
  'voa', 'VOA Africa', 'https://www.voanews.com/api/z-botl-vomx-tpertmq',
  'Voice of America', 'https://www.voanews.com',
  'Public domain for VOA-produced text; wire (AP/AFP/Reuters) and many images excluded. Headline + summary + link only. Terms checked 2026-12-02.',
  true
);
