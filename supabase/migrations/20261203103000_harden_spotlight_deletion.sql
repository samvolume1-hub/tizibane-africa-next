-- Harden administrator deletion audit and make submission-reference cleanup atomic.
-- Storage cleanup remains an external staged step; this RPC atomically removes review
-- notifications and the exact unchanged submission row after that cleanup succeeds.

drop policy if exists admin_content_deletion_audit_admin_only on public.admin_content_deletion_audit;
create policy admin_content_deletion_audit_select_admin
  on public.admin_content_deletion_audit for select to authenticated
  using (private.is_platform_admin((select auth.uid())));
create policy admin_content_deletion_audit_insert_admin
  on public.admin_content_deletion_audit for insert to authenticated
  with check (
    private.is_platform_admin((select auth.uid()))
    and actor_id = (select auth.uid())
  );
create policy admin_content_deletion_audit_update_admin
  on public.admin_content_deletion_audit for update to authenticated
  using (private.is_platform_admin((select auth.uid())))
  with check (private.is_platform_admin((select auth.uid())));

revoke delete on public.admin_content_deletion_audit from authenticated;

create or replace function public.admin_delete_spotlight_submission(
  p_submission_id uuid,
  p_expected_updated_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
begin
  if (select auth.uid()) is null
    or not private.is_platform_admin((select auth.uid())) then
    raise exception 'Administrator access required';
  end if;

  select s.user_id into v_user_id
  from public.spotlight_submissions s
  where s.id = p_submission_id
    and s.updated_at = p_expected_updated_at
  for update;

  if v_user_id is null then
    raise exception 'Submission changed or no longer exists; refresh before retrying';
  end if;

  delete from public.notifications n
  where n.recipient_id = v_user_id
    and n.subject_id = p_submission_id
    and n.kind in (
      'spotlight_submission_approved',
      'spotlight_submission_changes_requested',
      'spotlight_submission_rejected'
    );

  delete from public.spotlight_submissions s
  where s.id = p_submission_id
    and s.updated_at = p_expected_updated_at;

  if not found then
    raise exception 'Submission changed during deletion; no database records were removed';
  end if;
end;
$function$;

revoke all on function public.admin_delete_spotlight_submission(uuid, timestamptz) from public, anon;
grant execute on function public.admin_delete_spotlight_submission(uuid, timestamptz) to authenticated;
