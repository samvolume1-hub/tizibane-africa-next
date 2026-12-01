alter table public.member_discovery_preferences
  add column if not exists interests_discoverable boolean not null default false;

create index if not exists idx_posts_created_at_desc
  on public.posts (created_at desc);

create or replace function private.get_member_discovery_candidates()
returns table (
  member_id uuid,
  mutual_connections integer,
  discoverable_interests text[]
)
language sql
stable
security definer
set search_path = ''
as $function$
  with caller as (
    select (select auth.uid()) as id
  ),
  viewer as (
    select
      coalesce(dp.interests, '{}'::text[]) as interests,
      p.location
    from caller c
    left join public.member_discovery_preferences dp on dp.user_id = c.id
    left join public.profiles p on p.id = c.id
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
  ),
  ranked_candidates as (
    select
      p.id as member_id,
      coalesce(mc.mutual_connections, 0)::integer as mutual_connections,
      case
        when coalesce(dp.interests_discoverable, false) then coalesce(dp.interests, '{}'::text[])
        else '{}'::text[]
      end as discoverable_interests,
      (
        coalesce(mc.mutual_connections, 0) * 8
        + (
          select count(*)::integer
          from unnest(
            case
              when coalesce(dp.interests_discoverable, false) then coalesce(dp.interests, '{}'::text[])
              else '{}'::text[]
            end
          ) as candidate_interest(interest)
          where candidate_interest.interest = any(v.interests)
        ) * 5
        + case
            when nullif(trim(coalesce(v.location, '')), '') is not null
             and lower(trim(coalesce(p.location, ''))) = lower(trim(v.location))
            then 3 else 0
          end
      ) as relevance_score,
      p.created_at
    from public.profiles p
    cross join caller c
    cross join viewer v
    left join mutual_counts mc on mc.candidate_id = p.id
    left join public.member_discovery_preferences dp on dp.user_id = p.id
    where c.id is not null
      and p.id <> c.id
      and private.can_view_profile(p.id)
      and not private.is_blocked_between(c.id, p.id)
  )
  select
    rc.member_id,
    rc.mutual_connections,
    rc.discoverable_interests
  from ranked_candidates rc
  order by rc.relevance_score desc, rc.created_at desc, rc.member_id
  limit 100;
$function$;

revoke all on function private.get_member_discovery_candidates() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.get_member_discovery_candidates() to authenticated;

create or replace function public.get_member_discovery_candidates()
returns table (
  member_id uuid,
  mutual_connections integer,
  discoverable_interests text[]
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select * from private.get_member_discovery_candidates();
$function$;

revoke all on function public.get_member_discovery_candidates() from public, anon;
grant execute on function public.get_member_discovery_candidates() to authenticated;

create or replace function public.get_post_discovery_signals(p_post_ids uuid[])
returns table (
  post_id uuid,
  reaction_count bigint,
  comment_count bigint,
  member_reacted boolean,
  member_commented boolean
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    p.id as post_id,
    (
      select count(*)
      from public.post_reactions r
      where r.post_id = p.id
    ) as reaction_count,
    (
      select count(*)
      from public.comments c
      where c.post_id = p.id
    ) as comment_count,
    exists (
      select 1
      from public.post_reactions r
      where r.post_id = p.id
        and r.user_id = (select auth.uid())
    ) as member_reacted,
    exists (
      select 1
      from public.comments c
      where c.post_id = p.id
        and c.author_id = (select auth.uid())
    ) as member_commented
  from public.posts p
  where (select auth.uid()) is not null
    and p_post_ids is not null
    and cardinality(p_post_ids) between 1 and 500
    and p.id = any(p_post_ids);
$function$;

revoke all on function public.get_post_discovery_signals(uuid[]) from public, anon;
grant execute on function public.get_post_discovery_signals(uuid[]) to authenticated;
