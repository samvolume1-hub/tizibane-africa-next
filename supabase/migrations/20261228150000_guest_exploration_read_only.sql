-- Public guest exploration is deliberately read-only and limited to content
-- that each member or publisher has explicitly made public.
-- Existing authenticated policies are unchanged.

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.events enable row level security;
alter table public.premium_products enable row level security;

drop policy if exists profiles_guest_public_read on public.profiles;
create policy profiles_guest_public_read
  on public.profiles for select to anon
  using (visibility::text = 'public');

drop policy if exists groups_guest_public_read on public.groups;
create policy groups_guest_public_read
  on public.groups for select to anon
  using (visibility::text = 'public');

drop policy if exists events_guest_public_read on public.events;
create policy events_guest_public_read
  on public.events for select to anon
  using (is_public = true);

drop policy if exists premium_products_guest_public_read on public.premium_products;
create policy premium_products_guest_public_read
  on public.premium_products for select to anon
  using (
    status = 'published'
    and payment_status = 'paid'
    and (expires_at is null or expires_at > now())
  );

-- Column-level grants keep private fields out of the anonymous Data API.
-- Guest pages must always request these explicit columns (never select *).
grant select (id, handle, display_name, avatar_color, initials, created_at)
  on table public.profiles to anon;

grant select (id, name, description, category, created_at)
  on table public.groups to anon;

grant select (id, name, description, category, location, starts_at, ends_at)
  on table public.events to anon;

grant select (
  id, seller_type, product_name, category, description, price_zmw,
  seller_name, business_name, seller_location, is_featured, published_at
) on table public.premium_products to anon;

-- No anon policies or grants are added for posts, comments, reactions,
-- messages, friendships, group membership, event attendance, or account data.
