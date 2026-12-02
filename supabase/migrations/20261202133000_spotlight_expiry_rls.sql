-- Keep expired official Spotlight features out of direct Supabase Data API reads.
-- The application feed already applies this expiry rule; RLS must enforce it too.
drop policy if exists spotlight_company_reviews_public_read on public.spotlight_company_reviews;
create policy spotlight_company_reviews_public_read
  on public.spotlight_company_reviews
  for select
  to anon
  using (
    status = 'published'
    and (expires_at is null or expires_at > now())
  );

drop policy if exists spotlight_company_reviews_authenticated_read on public.spotlight_company_reviews;
create policy spotlight_company_reviews_authenticated_read
  on public.spotlight_company_reviews
  for select
  to authenticated
  using (
    (
      status = 'published'
      and (expires_at is null or expires_at > now())
    )
    or private.is_platform_admin((select auth.uid()))
  );
