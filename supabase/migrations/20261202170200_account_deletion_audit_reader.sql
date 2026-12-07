-- Administrator-only audit reader. The underlying audit table remains private
-- and is queried only through a service-role Edge Function after admin auth.
create or replace function public.get_account_deletion_audit(p_limit integer default 50)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(to_jsonb(a) order by a.created_at desc),
    '[]'::jsonb
  )
  from (
    select id, job_id, requested_by, target_user_id, request_type,
           reason, outcome, stage, details, created_at
    from private.account_deletion_audit
    order by created_at desc, id desc
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
  ) a;
$$;

revoke all on function public.get_account_deletion_audit(integer) from public, anon, authenticated;
grant execute on function public.get_account_deletion_audit(integer) to service_role;
