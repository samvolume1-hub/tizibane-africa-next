-- Home-only member recommendations. The existing shared discovery RPC remains unchanged.
-- The private ranked helper exposes the full scored set only inside the private schema;
-- the public invoker wrapper returns the exact top 12 profiles required by Home.

create or replace function private.get_home_member_discovery_ranked_candidates()
returns table (
  member_id uuid,
  display_name text,
  handle text,
  bio text,
  location text,
  avatar_path text,
  initials text,
  avatar_color text,
  relevance_score numeric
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
      p.location,
      p.bio
    from caller c
    left join public.member_discovery_preferences dp on dp.user_id = c.id
    left join public.profiles p on p.id = c.id
  ),
  my_connections as (
    select
      case when f.requester_id = c.id then f.recipient_id else f.requester_id end as friend_id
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
  interest_keywords(interest, keyword) as (
    values
      ('Music', 'music'), ('Music', 'song'), ('Music', 'songs'), ('Music', 'artist'), ('Music', 'album'), ('Music', 'concert'), ('Music', 'musician'), ('Music', 'singing'), ('Music', 'singer'),
      ('Sports', 'sport'), ('Sports', 'sports'), ('Sports', 'football'), ('Sports', 'soccer'), ('Sports', 'basketball'), ('Sports', 'athletics'), ('Sports', 'match'), ('Sports', 'team'), ('Sports', 'player'), ('Sports', 'cricket'), ('Sports', 'tennis'),
      ('Business & Entrepreneurship', 'business'), ('Business & Entrepreneurship', 'entrepreneur'), ('Business & Entrepreneurship', 'startup'), ('Business & Entrepreneurship', 'company'), ('Business & Entrepreneurship', 'market'), ('Business & Entrepreneurship', 'trade'), ('Business & Entrepreneurship', 'trading'), ('Business & Entrepreneurship', 'investment'), ('Business & Entrepreneurship', 'investing'), ('Business & Entrepreneurship', 'sales'), ('Business & Entrepreneurship', 'finance'),
      ('Politics & Current Affairs', 'politics'), ('Politics & Current Affairs', 'political'), ('Politics & Current Affairs', 'government'), ('Politics & Current Affairs', 'election'), ('Politics & Current Affairs', 'president'), ('Politics & Current Affairs', 'policy'), ('Politics & Current Affairs', 'parliament'), ('Politics & Current Affairs', 'minister'), ('Politics & Current Affairs', 'governance'),
      ('Technology', 'technology'), ('Technology', 'tech'), ('Technology', 'software'), ('Technology', 'coding'), ('Technology', 'programming'), ('Technology', 'computer'), ('Technology', 'developer'), ('Technology', 'app'), ('Technology', 'digital'),
      ('Education & Learning', 'education'), ('Education & Learning', 'learning'), ('Education & Learning', 'school'), ('Education & Learning', 'university'), ('Education & Learning', 'course'), ('Education & Learning', 'study'), ('Education & Learning', 'student'), ('Education & Learning', 'teaching'), ('Education & Learning', 'training'),
      ('Arts & Culture', 'art'), ('Arts & Culture', 'culture'), ('Arts & Culture', 'dance'), ('Arts & Culture', 'film'), ('Arts & Culture', 'movie'), ('Arts & Culture', 'theatre'), ('Arts & Culture', 'fashion'), ('Arts & Culture', 'design'), ('Arts & Culture', 'heritage'),
      ('Community & Local Events', 'community'), ('Community & Local Events', 'event'), ('Community & Local Events', 'festival'), ('Community & Local Events', 'volunteer'), ('Community & Local Events', 'charity'), ('Community & Local Events', 'local'), ('Community & Local Events', 'gathering'),
      ('Health & Wellness', 'health'), ('Health & Wellness', 'wellness'), ('Health & Wellness', 'fitness'), ('Health & Wellness', 'nutrition'), ('Health & Wellness', 'mental'), ('Health & Wellness', 'exercise'), ('Health & Wellness', 'medical'),
      ('Travel & Tourism', 'travel'), ('Travel & Tourism', 'tourism'), ('Travel & Tourism', 'tourist'), ('Travel & Tourism', 'hotel'), ('Travel & Tourism', 'destination'), ('Travel & Tourism', 'trip'), ('Travel & Tourism', 'tour'),
      ('Agriculture', 'agriculture'), ('Agriculture', 'farming'), ('Agriculture', 'farmer'), ('Agriculture', 'crops'), ('Agriculture', 'livestock'), ('Agriculture', 'agro'), ('Agriculture', 'harvest'),
      ('Gaming', 'gaming'), ('Gaming', 'game'), ('Gaming', 'games'), ('Gaming', 'esports'), ('Gaming', 'console'), ('Gaming', 'gamer'),
      ('Food & Cooking', 'food'), ('Food & Cooking', 'cooking'), ('Food & Cooking', 'recipe'), ('Food & Cooking', 'restaurant'), ('Food & Cooking', 'cuisine'), ('Food & Cooking', 'chef'),
      ('Fashion & Beauty', 'fashion'), ('Fashion & Beauty', 'beauty'), ('Fashion & Beauty', 'clothing'), ('Fashion & Beauty', 'style'), ('Fashion & Beauty', 'makeup'),
      ('Relationships & Family', 'family'), ('Relationships & Family', 'parenting'), ('Relationships & Family', 'relationship'), ('Relationships & Family', 'marriage'), ('Relationships & Family', 'children')
  ),
  ignored_words(word) as (
    select unnest(array[
      'about','after','again','also','and','are','because','been','being','but','can','could','did','does','for','from','have','here','how','into','its','just','like','more','most','not','our','out','over','same','some','than','that','the','their','them','then','there','these','they','this','those','through','too','very','was','were','what','when','where','which','who','will','with','would','you','your'
    ]::text[])
  ),
  candidate_profiles as (
    select
      p.id as member_id,
      p.display_name,
      p.handle,
      p.bio,
      p.location,
      p.avatar_path,
      p.initials,
      p.avatar_color,
      coalesce(mc.mutual_connections, 0)::integer as mutual_connections,
      case
        when coalesce(dp.interests_discoverable, false) then coalesce(dp.interests, '{}'::text[])
        else '{}'::text[]
      end as discoverable_interests
    from public.profiles p
    cross join caller c
    left join mutual_counts mc on mc.candidate_id = p.id
    left join public.member_discovery_preferences dp on dp.user_id = p.id
    where c.id is not null
      and p.id <> c.id
      and private.can_view_profile(p.id)
      and not private.is_blocked_between(c.id, p.id)
      and not exists (
        select 1 from public.friendships f
        where (
          (f.requester_id = c.id and f.recipient_id = p.id)
          or (f.requester_id = p.id and f.recipient_id = c.id)
        )
          and f.status in ('accepted'::public.friendship_status, 'pending'::public.friendship_status)
      )
      and not exists (
        select 1 from public.follows f
        where f.follower_id = c.id and f.followed_id = p.id
      )
      and not exists (
        select 1 from public.member_preferences mp
        where mp.owner_id = c.id and mp.member_id = p.id and mp.muted = true
      )
  ),
  candidate_words as (
    select distinct cp.member_id, word.word
    from candidate_profiles cp
    cross join lateral regexp_split_to_table(lower(coalesce(cp.bio, '')), '[^a-z0-9]+') as word(word)
    where length(word.word) >= 3
      and not exists (select 1 from ignored_words iw where iw.word = word.word)
  ),
  viewer_words as (
    select distinct word.word
    from viewer v
    cross join lateral regexp_split_to_table(lower(coalesce(v.bio, '')), '[^a-z0-9]+') as word(word)
    where length(word.word) >= 3
      and not exists (select 1 from ignored_words iw where iw.word = word.word)
  ),
  scored_candidates as (
    select
      cp.*,
      (
        cp.mutual_connections * 8
        + (
          select count(*)::numeric * 5
          from unnest((select interests from viewer)) as selected(interest)
          where selected.interest = any(cp.discoverable_interests)
            and exists (select 1 from interest_keywords ik where ik.interest = selected.interest)
        )
        + (
          select count(*)::numeric * 2
          from unnest((select interests from viewer)) as selected(interest)
          where exists (
            select 1
            from interest_keywords ik
            join candidate_words cw on cw.member_id = cp.member_id and cw.word = ik.keyword
            where ik.interest = selected.interest
          )
        )
        + case
            when char_length(trim(coalesce((select location from viewer), ''))) >= 2
             and lower(trim(coalesce(cp.location, ''))) = lower(trim((select location from viewer)))
            then 3 else 0
          end
        + least((
            select count(*)::numeric
            from candidate_words cw
            join viewer_words vw on vw.word = cw.word
            where cw.member_id = cp.member_id
          ), 6) * 0.5
      )::numeric as relevance_score
    from candidate_profiles cp
  )
  select
    sc.member_id,
    sc.display_name,
    sc.handle,
    sc.bio,
    sc.location,
    sc.avatar_path,
    sc.initials,
    sc.avatar_color,
    sc.relevance_score
  from scored_candidates sc
  order by sc.relevance_score desc,
    sc.display_name collate "en-US-x-icu" asc,
    sc.member_id asc;
$function$;

revoke all on function private.get_home_member_discovery_ranked_candidates() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.get_home_member_discovery_ranked_candidates() to authenticated;

create or replace function public.get_home_member_discovery_suggestions()
returns table (
  id uuid,
  display_name text,
  handle text,
  bio text,
  location text,
  avatar_path text,
  initials text,
  avatar_color text,
  relevance_score numeric
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    ranked.member_id,
    ranked.display_name,
    ranked.handle,
    ranked.bio,
    ranked.location,
    ranked.avatar_path,
    ranked.initials,
    ranked.avatar_color,
    ranked.relevance_score
  from private.get_home_member_discovery_ranked_candidates() ranked
  order by ranked.relevance_score desc,
    ranked.display_name collate "en-US-x-icu" asc,
    ranked.member_id asc
  limit 12;
$function$;

revoke all on function public.get_home_member_discovery_suggestions() from public, anon;
grant execute on function public.get_home_member_discovery_suggestions() to authenticated;
