-- Football scores: a server-side cache of the API-Football responses plus a
-- per-day call counter, so visitors never reach the provider directly and the
-- plan's daily request allowance cannot be overspent.
--
-- Both tables are PRIVATE: row level security is on with no policies and all
-- client privileges are revoked. Only server code using the secret
-- (service-role) key can read or write them. Scores themselves are public data,
-- but they are served by the website's own /api/scores route, never by the
-- database API.

-- ---------------------------------------------------------------- scores_cache
create table public.scores_cache (
  cache_key     text primary key,
  -- Normalised scores/table JSON. NULL while a key has only ever failed.
  payload       jsonb,
  fetched_at    timestamptz,
  -- Set when the provider last failed for this key; the app waits a few
  -- minutes before trying again instead of spending a call on every visitor.
  last_error_at timestamptz,
  last_error    text,
  constraint scores_cache_key_len check (char_length(cache_key) between 1 and 80),
  constraint scores_cache_error_len check (last_error is null or char_length(last_error) <= 300)
);

-- ---------------------------------------------------------------- api_usage
create table public.api_usage (
  day   date primary key,
  calls integer not null default 0 check (calls >= 0)
);

-- ---------------------------------------------------------------- spend_api_call
-- Atomically reserves one provider call for `d`. Returns true if the call is
-- allowed (and counted), false once `max_calls` have been used that day.
-- Over-budget attempts are NOT counted, so the number stays truthful.
create or replace function public.spend_api_call(d date, max_calls integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  used integer;
begin
  if max_calls is null or max_calls < 1 then
    return false;
  end if;

  insert into public.api_usage as u (day, calls) values (d, 1)
  on conflict (day) do update set calls = u.calls + 1
    where u.calls < max_calls
  returning u.calls into used;

  return used is not null;
end;
$$;

-- ---------------------------------------------------------------- privileges
alter table public.scores_cache enable row level security;
alter table public.api_usage    enable row level security;
-- (no policies on purpose: nobody but the service role can touch these rows)

revoke all on public.scores_cache, public.api_usage from anon, authenticated;
grant  all on public.scores_cache, public.api_usage to service_role;

revoke all on function public.spend_api_call(date, integer) from public, anon, authenticated;
grant execute on function public.spend_api_call(date, integer) to service_role;
