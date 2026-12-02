-- Secure account deletion: explicit cleanup for user-owned rows without profile cascades.
-- Official TIZIBANE Spotlight records and storage are intentionally excluded.

-- Supabase access tokens can remain cryptographically valid until expiry after Auth deletion.
-- These private guards prevent a deleted account's still-live JWT from recreating rows.
create or replace function private.has_active_auth_user(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $active_auth_user$
  select exists (select 1 from auth.users where id = p_user_id)
    and exists (
      select 1
      from auth.sessions s
      where s.user_id = p_user_id
        and s.id::text = (select auth.jwt() ->> 'session_id')
    );
$active_auth_user$;

create or replace function private.has_active_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $active_profile$
  select exists (select 1 from public.profiles where id = p_user_id);
$active_profile$;

revoke all on function private.has_active_auth_user(uuid) from public, anon;
revoke all on function private.has_active_profile(uuid) from public, anon;
grant execute on function private.has_active_auth_user(uuid) to authenticated, service_role;
grant execute on function private.has_active_profile(uuid) to authenticated, service_role;

drop policy if exists profile_create on public.profiles;
create policy profile_create on public.profiles
for insert to authenticated
with check (
  id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
);

drop policy if exists member_discovery_preferences_insert_own on public.member_discovery_preferences;
create policy member_discovery_preferences_insert_own on public.member_discovery_preferences
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
);

drop policy if exists member_discovery_preferences_select_own on public.member_discovery_preferences;
create policy member_discovery_preferences_select_own on public.member_discovery_preferences
for select to authenticated
using (
  (select auth.uid()) = user_id
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
);

drop policy if exists member_discovery_preferences_update_own on public.member_discovery_preferences;
create policy member_discovery_preferences_update_own on public.member_discovery_preferences
for update to authenticated
using (
  (select auth.uid()) = user_id
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
)
with check (
  (select auth.uid()) = user_id
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
);

drop policy if exists spotlight_submissions_member_insert on public.spotlight_submissions;
create policy spotlight_submissions_member_insert on public.spotlight_submissions
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
);

drop policy if exists announcement_comments_create on public.announcement_comments;
create policy announcement_comments_create on public.announcement_comments
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
  and exists (
    select 1 from public.community_announcements a
    where a.id = announcement_comments.announcement_id
      and a.status = 'published'
      and (a.expires_at is null or a.expires_at > now())
  )
);

drop policy if exists announcement_comments_update_own on public.announcement_comments;
create policy announcement_comments_update_own on public.announcement_comments
for update to authenticated
using (
  author_id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
)
with check (
  author_id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
);

drop policy if exists announcement_reactions_insert on public.announcement_reactions;
create policy announcement_reactions_insert on public.announcement_reactions
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
  and exists (
    select 1 from public.community_announcements a
    where a.id = announcement_reactions.announcement_id
      and a.status = 'published'
      and (a.expires_at is null or a.expires_at > now())
  )
);

drop policy if exists announcement_reactions_update on public.announcement_reactions;
create policy announcement_reactions_update on public.announcement_reactions
for update to authenticated
using (
  user_id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
)
with check (
  user_id = (select auth.uid())
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
  and exists (
    select 1 from public.community_announcements a
    where a.id = announcement_reactions.announcement_id
      and a.status = 'published'
      and (a.expires_at is null or a.expires_at > now())
  )
);

drop policy if exists "Members manage their own web push subscriptions" on public.web_push_subscriptions;
create policy "Members manage their own web push subscriptions" on public.web_push_subscriptions
for all to authenticated
using (
  (select auth.uid()) = user_id
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
)
with check (
  (select auth.uid()) = user_id
  and private.has_active_auth_user((select auth.uid()))
  and private.has_active_profile((select auth.uid()))
);


create or replace function public.is_platform_admin_account(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin(p_user_id);
$$;

revoke all on function public.is_platform_admin_account(uuid) from public, anon, authenticated;
grant execute on function public.is_platform_admin_account(uuid) to service_role;

create or replace function public.delete_account_profile_data(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sessions integer := 0;
  v_discovery integer := 0;
  v_submissions integer := 0;
  v_push integer := 0;
  v_activity integer := 0;
  v_announcement_comments integer := 0;
  v_announcement_reactions integer := 0;
  v_announcements integer := 0;
  v_products integer := 0;
  v_campaigns integer := 0;
  v_profiles integer := 0;
begin
  if p_user_id is null then
    raise exception 'A valid account identifier is required';
  end if;

  if private.is_platform_admin(p_user_id) then
    raise exception 'Platform administrator accounts are protected';
  end if;

  -- Revoke all refresh sessions before removing the member's data.
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics v_sessions = row_count;

  delete from public.member_discovery_preferences where user_id = p_user_id;
  get diagnostics v_discovery = row_count;

  delete from public.spotlight_submissions where user_id = p_user_id;
  get diagnostics v_submissions = row_count;

  delete from public.web_push_subscriptions where user_id = p_user_id;
  get diagnostics v_push = row_count;

  delete from public.community_activity where actor_id = p_user_id;
  get diagnostics v_activity = row_count;

  delete from public.announcement_comments where author_id = p_user_id;
  get diagnostics v_announcement_comments = row_count;

  delete from public.announcement_reactions where user_id = p_user_id;
  get diagnostics v_announcement_reactions = row_count;

  delete from public.community_announcements where created_by = p_user_id;
  get diagnostics v_announcements = row_count;

  delete from public.premium_products where created_by = p_user_id;
  get diagnostics v_products = row_count;

  delete from public.ad_campaigns where created_by = p_user_id;
  get diagnostics v_campaigns = row_count;

  -- This removes the member's profile and cascades its posts, stories, comments,
  -- social connections, groups, messages, calls, notifications and related rows.
  delete from public.profiles where id = p_user_id;
  get diagnostics v_profiles = row_count;

  return jsonb_build_object(
    'auth_sessions', v_sessions,
    'member_discovery_preferences', v_discovery,
    'spotlight_submissions', v_submissions,
    'web_push_subscriptions', v_push,
    'community_activity', v_activity,
    'announcement_comments', v_announcement_comments,
    'announcement_reactions', v_announcement_reactions,
    'community_announcements', v_announcements,
    'premium_products', v_products,
    'ad_campaigns', v_campaigns,
    'profiles', v_profiles
  );
end;
$$;

revoke all on function public.delete_account_profile_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_account_profile_data(uuid) to service_role;
