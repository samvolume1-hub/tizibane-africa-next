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
create unique index if not exists account_deletion_jobs_one_active_per_target_idx
  on private.account_deletion_jobs (target_user_id)
  where status in ('queued', 'running', 'retryable_error');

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


create or replace function public.begin_account_deletion_job(
  p_target_user_id uuid,
  p_requested_by uuid,
  p_request_type text,
  p_reason text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_id uuid;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_target_user_id is null or p_requested_by is null
     or p_request_type not in ('self_service', 'administrator') then
    raise exception 'Invalid deletion job request';
  end if;

  select id into v_job_id
  from private.account_deletion_jobs
  where target_user_id = p_target_user_id
    and status in ('queued', 'running', 'retryable_error')
  order by created_at desc
  limit 1
  for update;

  if v_job_id is null then
    insert into private.account_deletion_jobs
      (target_user_id, requested_by, request_type, reason, status, stage, attempt_count)
    values
      (p_target_user_id, p_requested_by, p_request_type, left(coalesce(p_reason, ''), 1000), 'queued', 'queued', 1)
    returning id into v_job_id;
  else
    update private.account_deletion_jobs
    set status = 'running', attempt_count = attempt_count + 1,
        requested_by = p_requested_by, request_type = p_request_type,
        reason = left(coalesce(p_reason, ''), 1000),
        last_error = null, updated_at = now()
    where id = v_job_id;
  end if;

  insert into private.account_deletion_audit
    (job_id, requested_by, target_user_id, request_type, reason, outcome, stage)
  select id, p_requested_by, p_target_user_id, p_request_type,
         left(coalesce(p_reason, ''), 1000), 'started', stage
  from private.account_deletion_jobs where id = v_job_id;

  return v_job_id;
end;
$$;

create or replace function public.update_account_deletion_job(
  p_job_id uuid,
  p_stage text,
  p_status text,
  p_storage_removed integer default null,
  p_storage_objects jsonb default null,
  p_database_report jsonb default null,
  p_verification_report jsonb default null,
  p_error text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job private.account_deletion_jobs%rowtype;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if (p_stage is not null and p_stage not in ('queued', 'revoked', 'storage_cleaned', 'database_cleaned', 'verified', 'auth_deleted', 'completed'))
     or p_status not in ('queued', 'running', 'retryable_error', 'completed', 'blocked') then
    raise exception 'Invalid deletion job transition';
  end if;

  update private.account_deletion_jobs
  set stage = coalesce(p_stage, stage), status = p_status,
      storage_removed = coalesce(p_storage_removed, storage_removed),
      storage_objects = coalesce(p_storage_objects, storage_objects),
      database_report = coalesce(p_database_report, database_report),
      verification_report = coalesce(p_verification_report, verification_report),
      last_error = case when p_error is null then null else left(p_error, 2000) end,
      updated_at = now(),
      completed_at = case when p_status = 'completed' then now() else completed_at end
  where id = p_job_id
  returning * into v_job;

  if not found then raise exception 'Deletion job not found'; end if;

  insert into private.account_deletion_audit
    (job_id, requested_by, target_user_id, request_type, reason, outcome, stage, details)
  values (
    v_job.id, v_job.requested_by, v_job.target_user_id, v_job.request_type,
    v_job.reason,
    case when p_status = 'completed' then 'completed'
         when p_status = 'blocked' then 'blocked'
         when p_status = 'retryable_error' then 'retryable_error'
         else 'started' end,
    v_job.stage,
    jsonb_build_object(
      'storage_removed', v_job.storage_removed,
      'last_error', v_job.last_error,
      'attempt_count', v_job.attempt_count
    )
  );
end;
$$;

revoke all on function public.begin_account_deletion_job(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.update_account_deletion_job(uuid, text, text, integer, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.begin_account_deletion_job(uuid, uuid, text, text) to service_role;
grant execute on function public.update_account_deletion_job(uuid, text, text, integer, jsonb, jsonb, jsonb, text) to service_role;


-- Lock writes immediately when a deletion job is opened, including requests whose
-- access token remains cryptographically valid after refresh-session revocation.
create or replace function private.has_active_auth_user(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $active_auth_user$
  select exists (select 1 from auth.users where id = p_user_id)
    and exists (
      select 1 from auth.sessions s
      where s.user_id = p_user_id
        and s.id::text = (select auth.jwt() ->> 'session_id')
    )
    and not exists (
      select 1 from private.account_deletion_jobs j
      where j.target_user_id = p_user_id
        and j.status in ('queued', 'running', 'retryable_error')
    );
$active_auth_user$;

create or replace function private.has_active_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $active_profile$
  select exists (select 1 from public.profiles where id = p_user_id)
    and not exists (
      select 1 from private.account_deletion_jobs j
      where j.target_user_id = p_user_id
        and j.status in ('queued', 'running', 'retryable_error')
    );
$active_profile$;

revoke all on function private.has_active_auth_user(uuid) from public, anon;
revoke all on function private.has_active_profile(uuid) from public, anon;
grant execute on function private.has_active_auth_user(uuid) to authenticated, service_role;
grant execute on function private.has_active_profile(uuid) to authenticated, service_role;

create or replace function public.revoke_account_sessions(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_user_id is null then raise exception 'A valid account identifier is required'; end if;
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.revoke_account_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_account_sessions(uuid) to service_role;


-- Recover the narrow crash window where Auth deletion succeeded but the final
-- job-state write did not. Only verified jobs with no remaining Auth user qualify.
create or replace function public.reconcile_deleted_account_jobs()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job record;
  v_reconciled integer := 0;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required';
  end if;

  for v_job in
    select j.*
    from private.account_deletion_jobs j
    where j.stage = 'verified'
      and j.status in ('running', 'retryable_error')
      and not exists (select 1 from auth.users u where u.id = j.target_user_id)
      and coalesce((j.verification_report ->> 'storage_objects_remaining')::integer, 1) = 0
      and coalesce(jsonb_array_length(j.verification_report -> 'remaining_records'), 1) = 0
    for update
  loop
    update private.account_deletion_jobs
    set stage = 'completed', status = 'completed',
        completed_at = coalesce(completed_at, now()), updated_at = now(),
        last_error = null
    where id = v_job.id;

    insert into private.account_deletion_audit
      (job_id, requested_by, target_user_id, request_type, reason, outcome, stage, details)
    values
      (v_job.id, v_job.requested_by, v_job.target_user_id, v_job.request_type,
       v_job.reason, 'completed', 'completed',
       jsonb_build_object('reconciled_after_auth_deletion', true));

    v_reconciled := v_reconciled + 1;
  end loop;
  return v_reconciled;
end;
$$;

revoke all on function public.reconcile_deleted_account_jobs() from public, anon, authenticated;
grant execute on function public.reconcile_deleted_account_jobs() to service_role;
