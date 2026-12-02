-- Secure account deletion: explicit cleanup for user-owned rows without profile cascades.
-- Official TIZIBANE Spotlight records and storage are intentionally excluded.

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
