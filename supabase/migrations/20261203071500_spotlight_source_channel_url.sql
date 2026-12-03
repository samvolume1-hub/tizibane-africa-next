-- Optional verified channel URL for source-platform Subscribe/Follow actions.
alter table public.spotlight_company_reviews
  add column if not exists source_channel_url text;

-- Permit the platform administrator to enumerate only official Spotlight artwork
-- so deletion can discover orphaned files in the selected post's UUID folder.
drop policy if exists spotlight_official_images_admin_list on storage.objects;
create policy spotlight_official_images_admin_list
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'spotlight-official'
    and private.is_platform_admin((select auth.uid()))
  );

-- Generic notification/activity rows are not cascade-linked to official posts.
-- Allow administrators to clean only records carrying the dedicated official
-- Spotlight marker; unrelated community records remain outside these policies.
drop policy if exists notifications_admin_delete_official_spotlight on public.notifications;
create policy notifications_admin_delete_official_spotlight
  on public.notifications
  for delete
  to authenticated
  using (
    private.is_platform_admin((select auth.uid()))
    and (
      kind = 'official_spotlight'
      or metadata ? 'spotlight_company_review_id'
    )
  );

drop policy if exists community_activity_admin_delete_official_spotlight on public.community_activity;
create policy community_activity_admin_delete_official_spotlight
  on public.community_activity
  for delete
  to authenticated
  using (
    private.is_platform_admin((select auth.uid()))
    and target_type = 'official_spotlight'
  );
