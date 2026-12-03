-- Consolidate the administrator and member update rules into one RLS policy.
-- The member trigger remains the field-level boundary for pending uploads and resubmission.

drop policy if exists spotlight_submissions_admin_update on public.spotlight_submissions;
drop policy if exists spotlight_submissions_member_attach_artwork on public.spotlight_submissions;
drop policy if exists spotlight_submissions_member_resubmit on public.spotlight_submissions;

create policy spotlight_submissions_authorized_update
  on public.spotlight_submissions for update to authenticated
  using (
    private.is_platform_admin((select auth.uid()))
    or (
      user_id = (select auth.uid())
      and status in ('pending','request_changes')
    )
  )
  with check (
    private.is_platform_admin((select auth.uid()))
    or (
      user_id = (select auth.uid())
      and status = 'pending'
    )
  );
