-- Official TIZIBANE Spotlight: four-image carousels and automatic expiry.
alter table public.spotlight_company_reviews
  add column if not exists image_paths text[] not null default '{}',
  add column if not exists expires_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.spotlight_company_reviews'::regclass
      and conname = 'spotlight_company_reviews_image_paths_limit'
  ) then
    alter table public.spotlight_company_reviews
      add constraint spotlight_company_reviews_image_paths_limit
      check (cardinality(image_paths) <= 4 and array_position(image_paths, '') is null);
  end if;
end $$;

create index if not exists spotlight_company_reviews_expiry_idx
  on public.spotlight_company_reviews (expires_at)
  where status = 'published' and expires_at is not null;

-- Dedicated public-read bucket: only administrators can upload or delete.
-- The bucket limit is enforced by Storage, not just by the browser.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'spotlight-official',
  'spotlight-official',
  true,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists spotlight_official_images_admin_upload on storage.objects;
create policy spotlight_official_images_admin_upload
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'spotlight-official'
    and private.is_platform_admin((select auth.uid()))
  );

drop policy if exists spotlight_official_images_admin_delete on storage.objects;
create policy spotlight_official_images_admin_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'spotlight-official'
    and private.is_platform_admin((select auth.uid()))
  );
