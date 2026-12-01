create or replace function private.get_member_discovery_signals()
returns table (member_id uuid, mutual_connections integer)
language sql
stable
security definer
set search_path = ''
as $function$
  with caller as (
    select (select auth.uid()) as id
  ),
  my_connections as (
    select case when f.requester_id = c.id then f.recipient_id else f.requester_id end as friend_id
    from public.friendships f
    cross join caller c
    where c.id is not null
      and f.status = 'accepted'::public.friendship_status
      and (f.requester_id = c.id or f.recipient_id = c.id)
      and private.can_view_profile(
        case when f.requester_id = c.id then f.recipient_id else f.requester_id end
      )
      and not private.is_blocked_between(
        c.id,
        case when f.requester_id = c.id then f.recipient_id else f.requester_id end
      )
  ),
  candidate_connections as (
    select
      p.id as candidate_id,
      case when f.requester_id = p.id then f.recipient_id else f.requester_id end as friend_id
    from public.profiles p
    join public.friendships f
      on (f.requester_id = p.id or f.recipient_id = p.id)
     and f.status = 'accepted'::public.friendship_status
    cross join caller c
    where c.id is not null
      and p.id <> c.id
      and private.can_view_profile(p.id)
      and private.can_view_profile(
        case when f.requester_id = p.id then f.recipient_id else f.requester_id end
      )
      and not private.is_blocked_between(c.id, p.id)
      and not exists (
        select 1
        from public.blocked_users b
        where (b.blocker_id = p.id and b.blocked_id = case when f.requester_id = p.id then f.recipient_id else f.requester_id end)
           or (b.blocker_id = case when f.requester_id = p.id then f.recipient_id else f.requester_id end and b.blocked_id = p.id)
      )
  ),
  mutual_counts as (
    select cc.candidate_id, count(distinct cc.friend_id)::integer as mutual_connections
    from candidate_connections cc
    join my_connections mc on mc.friend_id = cc.friend_id
    group by cc.candidate_id
  )
  select p.id, coalesce(mc.mutual_connections, 0)
  from public.profiles p
  cross join caller c
  left join mutual_counts mc on mc.candidate_id = p.id
  where c.id is not null
    and p.id <> c.id
    and private.can_view_profile(p.id)
    and not private.is_blocked_between(c.id, p.id)
  order by coalesce(mc.mutual_connections, 0) desc, p.created_at desc, p.id
  limit 1000;
$function$;
revoke all on function private.get_member_discovery_signals() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.get_member_discovery_signals() to authenticated;

create or replace function public.get_member_discovery_signals()
returns table (member_id uuid, mutual_connections integer)
language sql
stable
security invoker
set search_path = ''
as $function$
  select * from private.get_member_discovery_signals();
$function$;

revoke all on function public.get_member_discovery_signals() from public, anon;
grant execute on function public.get_member_discovery_signals() to authenticated;
