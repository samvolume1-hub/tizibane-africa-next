-- Route-bound, read-only guest access for the five TIZIBANE destinations.
-- Guest identities are Supabase anonymous users; they are never member accounts.
-- Every exposed public table and Storage object remains inaccessible directly to guests.
-- Guest data is returned only by narrowly scoped, server-owned read functions.

create table if not exists private.guest_access_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  destination text not null check (destination in ('spotlight', 'explore', 'business', 'groups', 'funzone')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

alter table private.guest_access_sessions enable row level security;
revoke all on table private.guest_access_sessions from public, anon, authenticated;

create or replace function private.guest_has_destination(p_destination text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    auth.uid() is not null
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and exists (
      select 1
      from private.guest_access_sessions s
      where s.user_id = (select auth.uid())
        and s.destination = p_destination
        and s.expires_at > pg_catalog.now()
    );
$function$;

revoke all on function private.guest_has_destination(text) from public, anon;
grant execute on function private.guest_has_destination(text) to authenticated;

create or replace function private.create_guest_access_session(p_destination text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_destination text;
begin
  if (select auth.uid()) is null
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) is not true then
    raise exception 'A Supabase anonymous session is required';
  end if;

  if p_destination is null
    or p_destination not in ('spotlight', 'explore', 'business', 'groups', 'funzone') then
    raise exception 'Unsupported guest destination';
  end if;

  insert into private.guest_access_sessions (user_id, destination, created_at, expires_at)
  values ((select auth.uid()), p_destination, pg_catalog.now(), pg_catalog.now() + interval '2 hours')
  on conflict (user_id) do update
    set destination = excluded.destination,
        created_at = excluded.created_at,
        expires_at = excluded.expires_at
    where private.guest_access_sessions.expires_at <= pg_catalog.now();

  select s.destination into v_destination
  from private.guest_access_sessions s
  where s.user_id = (select auth.uid());

  return v_destination;
end;
$function$;

revoke all on function private.create_guest_access_session(text) from public, anon;
grant execute on function private.create_guest_access_session(text) to authenticated;

create or replace function public.create_guest_access_session(p_destination text)
returns text
language sql
volatile
security invoker
set search_path = ''
as $function$
  select private.create_guest_access_session(p_destination);
$function$;

revoke all on function public.create_guest_access_session(text) from public, anon;
grant execute on function public.create_guest_access_session(text) to authenticated;

create or replace function public.guest_session_allows(p_destination text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.guest_has_destination(p_destination);
$function$;

revoke all on function public.guest_session_allows(text) from public, anon;
grant execute on function public.guest_session_allows(text) to authenticated;

-- Spotlight: approved community submissions and published, unexpired official posts only.
create or replace function private.guest_read_spotlight()
returns table (
  id uuid,
  title text,
  category text,
  summary text,
  destination_url text,
  published_at timestamptz,
  content_type text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select *
  from (
    select r.id, r.title, r.category, r.body as summary, r.source_url as destination_url,
      coalesce(r.published_at, r.created_at) as published_at, 'official'::text as content_type
    from public.spotlight_company_reviews r
    where private.guest_has_destination('spotlight')
      and r.status = 'published'
      and (r.expires_at is null or r.expires_at > pg_catalog.now())

    union all

    select s.id, s.title, s.category, s.note as summary, s.public_url as destination_url,
      s.created_at as published_at, 'community'::text as content_type
    from public.spotlight_submissions s
    where private.guest_has_destination('spotlight')
      and s.status = 'approved'
  ) approved_spotlight
  order by published_at desc
  limit 40;
$function$;

-- Explore: only public profiles belonging to permanent TIZIBANE accounts.
-- Private identifiers, cover/avatar storage paths and member discovery signals are omitted.
create or replace function private.guest_read_explore()
returns table (
  handle text,
  display_name text,
  bio text,
  location text,
  initials text,
  avatar_color text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.handle, p.display_name, p.bio, p.location, p.initials, p.avatar_color
  from public.profiles p
  join auth.users u on u.id = p.id
  where private.guest_has_destination('explore')
    and p.visibility = 'public'
    and coalesce(u.is_anonymous, false) = false
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= pg_catalog.now())
  order by p.created_at desc
  limit 48;
$function$;

-- Business: paid, published and unexpired listings only.
-- Seller phone numbers, email addresses and private image paths are not exposed to guests.
create or replace function private.guest_read_business()
returns table (
  id uuid,
  product_name text,
  category text,
  description text,
  price_zmw numeric,
  seller_label text,
  seller_location text,
  is_featured boolean,
  published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id, p.product_name, p.category, p.description, p.price_zmw,
    case when p.seller_type = 'business'
      then coalesce(nullif(p.business_name, ''), 'Local business')
      else 'Community seller'
    end as seller_label,
    p.seller_location, p.is_featured, p.published_at
  from public.premium_products p
  where private.guest_has_destination('business')
    and p.status = 'published'
    and p.payment_status = 'paid'
    and (p.expires_at is null or p.expires_at > pg_catalog.now())
  order by p.is_featured desc, p.published_at desc nulls last
  limit 40;
$function$;

-- Groups: public group summaries only; no owner, member, moderation or join data.
create or replace function private.guest_read_groups()
returns table (
  name text,
  description text,
  category text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select g.name, g.description, g.category, g.created_at
  from public.groups g
  where private.guest_has_destination('groups')
    and g.visibility = 'public'
  order by g.created_at desc
  limit 40;
$function$;

-- Funzone: upcoming public activities only; no RSVP, attendee or organizer data.
create or replace function private.guest_read_funzone()
returns table (
  name text,
  description text,
  category text,
  location text,
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select e.name, e.description, e.category, e.location, e.starts_at, e.ends_at
  from public.events e
  where private.guest_has_destination('funzone')
    and e.is_public = true
    and e.ends_at >= pg_catalog.now()
  order by e.starts_at
  limit 40;
$function$;

revoke all on function private.guest_read_spotlight() from public, anon;
revoke all on function private.guest_read_explore() from public, anon;
revoke all on function private.guest_read_business() from public, anon;
revoke all on function private.guest_read_groups() from public, anon;
revoke all on function private.guest_read_funzone() from public, anon;
grant execute on function private.guest_read_spotlight() to authenticated;
grant execute on function private.guest_read_explore() to authenticated;
grant execute on function private.guest_read_business() to authenticated;
grant execute on function private.guest_read_groups() to authenticated;
grant execute on function private.guest_read_funzone() to authenticated;

-- PostgREST exposes only these safe, route-checked projections to the guest session.
create or replace function public.guest_read_spotlight()
returns table (id uuid, title text, category text, summary text, destination_url text, published_at timestamptz, content_type text)
language sql stable security invoker set search_path = ''
as $function$ select * from private.guest_read_spotlight(); $function$;

create or replace function public.guest_read_explore()
returns table (handle text, display_name text, bio text, location text, initials text, avatar_color text)
language sql stable security invoker set search_path = ''
as $function$ select * from private.guest_read_explore(); $function$;

create or replace function public.guest_read_business()
returns table (id uuid, product_name text, category text, description text, price_zmw numeric, seller_label text, seller_location text, is_featured boolean, published_at timestamptz)
language sql stable security invoker set search_path = ''
as $function$ select * from private.guest_read_business(); $function$;

create or replace function public.guest_read_groups()
returns table (name text, description text, category text, created_at timestamptz)
language sql stable security invoker set search_path = ''
as $function$ select * from private.guest_read_groups(); $function$;

create or replace function public.guest_read_funzone()
returns table (name text, description text, category text, location text, starts_at timestamptz, ends_at timestamptz)
language sql stable security invoker set search_path = ''
as $function$ select * from private.guest_read_funzone(); $function$;

revoke all on function public.guest_read_spotlight() from public, anon;
revoke all on function public.guest_read_explore() from public, anon;
revoke all on function public.guest_read_business() from public, anon;
revoke all on function public.guest_read_groups() from public, anon;
revoke all on function public.guest_read_funzone() from public, anon;
grant execute on function public.guest_read_spotlight() to authenticated;
grant execute on function public.guest_read_explore() to authenticated;
grant execute on function public.guest_read_business() to authenticated;
grant execute on function public.guest_read_groups() to authenticated;
grant execute on function public.guest_read_funzone() to authenticated;

-- Anonymous clients receive no table-wide privileges on application tables.
-- Re-grant only the safe columns used by existing approved public Spotlight pages.
-- Public artwork reads remain available through the existing approved Storage policy.
DO $guest_anon_privileges$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT n.nspname AS schema_name, c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'storage')
      AND c.relkind IN ('r', 'p')
  LOOP
    IF t.schema_name = 'public' THEN
      EXECUTE pg_catalog.format(
        'REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLE %I.%I FROM anon',
        t.schema_name, t.table_name
      );
    ELSE
      EXECUTE pg_catalog.format(
        'REVOKE INSERT, UPDATE, DELETE ON TABLE %I.%I FROM anon',
        t.schema_name, t.table_name
      );
    END IF;
  END LOOP;
END;
$guest_anon_privileges$;

-- Remove pre-existing column-level INSERT / UPDATE grants as well; table-level
-- REVOKE alone does not cancel PostgreSQL column grants.
DO $guest_anon_column_writes$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT n.nspname AS schema_name,
           c.relname AS table_name,
           string_agg(pg_catalog.quote_ident(a.attname), ', ' ORDER BY a.attnum) AS columns
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname IN ('public', 'storage')
      AND c.relkind IN ('r', 'p')
      AND a.attnum > 0
      AND NOT a.attisdropped
    GROUP BY n.nspname, c.relname
  LOOP
    EXECUTE pg_catalog.format(
      'REVOKE INSERT (%s) ON TABLE %I.%I FROM anon',
      t.columns, t.schema_name, t.table_name
    );
    EXECUTE pg_catalog.format(
      'REVOKE UPDATE (%s) ON TABLE %I.%I FROM anon',
      t.columns, t.schema_name, t.table_name
    );
  END LOOP;
END;
$guest_anon_column_writes$;


GRANT SELECT (id, title, category, body, image_paths, status, expires_at)
  ON public.spotlight_company_reviews TO anon;
GRANT SELECT (id, category, title, public_url, note, image_paths, created_at, status)
  ON public.spotlight_submissions TO anon;

-- Bucket metadata is not part of the public guest experience.
REVOKE SELECT ON storage.buckets, storage.buckets_analytics FROM anon;

-- Restrictive policies are ANDed with the existing member policies.
-- Permanent users are unchanged; anonymous users cannot read or mutate base tables.
do $guest_rls$
declare
  t record;
begin
  for t in
    select n.nspname as schema_name, c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'storage')
      and c.relkind in ('r', 'p')
      and c.relrowsecurity
  loop
    execute pg_catalog.format(
      'drop policy if exists guest_access_member_only on %I.%I',
      t.schema_name, t.table_name
    );
    execute pg_catalog.format(
      'create policy guest_access_member_only on %I.%I as restrictive for all to authenticated using (coalesce((select (auth.jwt() ->> ''is_anonymous'')::boolean), false) = false) with check (coalesce((select (auth.jwt() ->> ''is_anonymous'')::boolean), false) = false)',
      t.schema_name, t.table_name
    );
  end loop;
end;
$guest_rls$;

-- The same restrictive member-only policy above also covers every Storage table.

-- This existing view is used for member unread counts. It is owner-executed,
-- so explicitly exclude anonymous identities and remove the unauthenticated grant.
CREATE OR REPLACE VIEW public.conversation_unread_counts AS
SELECT cm.conversation_id,
       count(m.id)::integer AS unread_count
FROM public.conversation_members cm
LEFT JOIN public.messages m
  ON m.conversation_id = cm.conversation_id
 AND m.sender_id <> cm.user_id
 AND m.created_at > COALESCE(cm.last_read_at, '1970-01-01 00:00:00+00'::timestamptz)
WHERE cm.user_id = (SELECT auth.uid())
  AND COALESCE((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
GROUP BY cm.conversation_id;

REVOKE SELECT ON public.conversation_unread_counts FROM anon;

comment on table private.guest_access_sessions is
  'Short-lived route-bound guest sessions. Only private security-definer functions may read or write this table.';
