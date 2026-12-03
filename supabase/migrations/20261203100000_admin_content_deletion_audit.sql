-- Durable, administrator-only audit trail for destructive content controls.
create table if not exists public.admin_content_deletion_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  content_type text not null check (content_type in ('spotlight_submission','spotlight_official')),
  content_id uuid not null,
  content_title text not null,
  content_status text not null,
  storage_bucket text not null,
  storage_paths text[] not null default '{}',
  outcome text not null check (outcome in ('started','storage_failed','notification_cleanup_failed','database_failed','completed')),
  details text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists admin_content_deletion_audit_created_at_idx
  on public.admin_content_deletion_audit (created_at desc);
alter table public.admin_content_deletion_audit enable row level security;
revoke all on public.admin_content_deletion_audit from anon, authenticated;
grant select, insert, update on public.admin_content_deletion_audit to authenticated;
drop policy if exists admin_content_deletion_audit_admin_only on public.admin_content_deletion_audit;
create policy admin_content_deletion_audit_admin_only on public.admin_content_deletion_audit
  for all to authenticated
  using (private.is_platform_admin((select auth.uid())))
  with check (private.is_platform_admin((select auth.uid())));
