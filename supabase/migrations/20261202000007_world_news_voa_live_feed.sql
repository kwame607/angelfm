-- VOA's Africa feed stopped updating in March 2025 (its newest story is dated
-- 14 Mar 2025), so it is switched off. VOA's main English feed is live, so it is
-- added in its place. It carries English stories from VOA's language services
-- (Eurasia, Middle East, Asia, USA), not Africa coverage.
--
-- Several feeds may share one source (publisher), so source_key is no longer unique.
alter table public.news_feeds drop constraint news_feeds_source_key_key;

update public.news_feeds
   set enabled = false,
       terms_note = 'Feed stopped updating in March 2025; switched off 2026-12-02. Public domain for VOA-produced text; wire (AP/AFP/Reuters) and many images excluded. Headline + summary + link only.'
 where feed_url = 'https://www.voanews.com/api/z-botl-vomx-tpertmq';

insert into public.news_feeds (source_key, name, feed_url, credit_text, credit_url, terms_note, enabled) values (
  'voa', 'VOA World', 'https://www.voanews.com/api/epiqq',
  'Voice of America', 'https://www.voanews.com',
  'Live feed (checked 2026-12-02). Public domain for VOA-produced text; wire (AP/AFP/Reuters) and many images excluded. Headline + summary + link only. Little Africa coverage.',
  true
);
