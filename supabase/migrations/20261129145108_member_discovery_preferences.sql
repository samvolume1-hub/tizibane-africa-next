create table if not exists public.member_discovery_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  interests text[] not null default '{}'::text[],
  country text not null default '',
  updated_at timestamptz not null default now(),
  constraint member_discovery_preferences_interests_limit
    check (cardinality(interests) <= 12),
  constraint member_discovery_preferences_country_length
    check (char_length(country) <= 80)
);

alter table public.member_discovery_preferences enable row level security;

drop policy if exists member_discovery_preferences_select_own
  on public.member_discovery_preferences;
create policy member_discovery_preferences_select_own
  on public.member_discovery_preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists member_discovery_preferences_insert_own
  on public.member_discovery_preferences;
create policy member_discovery_preferences_insert_own
  on public.member_discovery_preferences
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists member_discovery_preferences_update_own
  on public.member_discovery_preferences;
create policy member_discovery_preferences_update_own
  on public.member_discovery_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.member_discovery_preferences from anon;
revoke all on table public.member_discovery_preferences from authenticated;
grant select, insert, update on table public.member_discovery_preferences to authenticated;
