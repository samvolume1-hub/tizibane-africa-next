-- Durable, retryable account deletion orchestration and protected audit history.
-- This migration is intentionally committed to the feature branch only. It is not
-- applied to the production Supabase project as part of repository work.

create schema if not exists private;

create table if not exists private.account_deletion_jobs (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null,
  requested_by uuid not null,
  request_type text not null check (request_type in ('self_service', 'administrator')),
  reason text not null default '',
  status text not null default 'queued'
    check (status in ('queued', 'running', 'retryable_error', 'completed', 'blocked')),
  stage text not null default 'queued'
    check (stage in ('queued', 'revoked', 'storage_cleaned', 'database_cleaned', 'verified', 'auth_deleted', 'completed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  storage_removed integer not null default 0 check (storage_removed >= 0),
  storage_objects jsonb not null default '[]'::jsonb check (jsonb_typeof(storage_objects) = 'array'),
  database_report jsonb not null default '{}'::jsonb check (jsonb_typeof(database_report) = 'object'),
  verification_report jsonb not null default '{}'::jsonb check (jsonb_typeof(verification_report) = 'object'),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists account_deletion_jobs_target_created_idx
  on private.account_deletion_jobs (target_user_id, created_at desc);
create index if not exists account_deletion_jobs_status_updated_idx
  on private.account_deletion_jobs (status, updated_at);

create table if not exists private.account_deletion_audit (
  id bigint generated always as identity primary key,
  job_id uuid not null,
  requested_by uuid not null,
  target_user_id uuid not null,
  request_type text not null check (request_type in ('self_service', 'administrator')),
  reason text not null default '',
  outcome text not null check (outcome in ('started', 'retryable_error', 'blocked', 'completed')),
  stage text not null,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists account_deletion_audit_target_created_idx
  on private.account_deletion_audit (target_user_id, created_at desc);
create index if not exists account_deletion_audit_actor_created_idx
  on private.account_deletion_audit (requested_by, created_at desc);

alter table private.account_deletion_jobs enable row level security;
alter table private.account_deletion_audit enable row level security;
revoke all on private.account_deletion_jobs from public, anon, authenticated;
revoke all on private.account_deletion_audit from public, anon, authenticated;
grant all on private.account_deletion_jobs to service_role;
grant select, insert on private.account_deletion_audit to service_role;
revoke update, delete, truncate on private.account_deletion_audit from service_role;

-- Preserve moderation evidence when the reporter leaves. The reporter identity is
-- anonymized; target_user_id and post_id already use ON DELETE SET NULL.
alter table public.safety_reports
  alter column reporter_id drop not null;

alter table public.safety_reports
  drop constraint if exists safety_reports_reporter_id_fkey;

alter table public.safety_reports
  add constraint safety_reports_reporter_id_fkey
  foreign key (reporter_id) references public.profiles(id) on delete set null;

comment on table private.account_deletion_jobs is
  'Service-role-only durable state for resumable, idempotent account deletion.';
comment on table private.account_deletion_audit is
  'Append-only service-role audit trail for self-service and administrator account deletion.';
