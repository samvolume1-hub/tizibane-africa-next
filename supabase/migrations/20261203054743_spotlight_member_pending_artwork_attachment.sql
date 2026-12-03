-- Permit members to attach their uploaded artwork to their own pending submission.
-- The trigger keeps every review-owned and submission-content field immutable in this phase.

drop policy if exists spotlight_submissions_member_attach_artwork on public.spotlight_submissions;
create policy spotlight_submissions_member_attach_artwork
  on public.spotlight_submissions for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending');

create or replace function private.guard_spotlight_submission_member_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if auth.uid() is null or private.is_platform_admin(auth.uid()) then
    return new;
  end if;

  if old.user_id is distinct from auth.uid() then
    raise exception 'Members may only update their own Spotlight submissions';
  end if;

  -- First-time uploads: the only permitted pending -> pending mutation is attaching
  -- paths for files already uploaded under this member/submission storage folder.
  if old.status = 'pending' and new.status = 'pending' then
    if new.id is distinct from old.id
      or new.user_id is distinct from old.user_id
      or new.created_at is distinct from old.created_at
      or new.category is distinct from old.category
      or new.title is distinct from old.title
      or new.public_url is distinct from old.public_url
      or new.note is distinct from old.note
      or new.admin_note is distinct from old.admin_note
      or new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Members may only attach artwork to an unchanged pending submission';
    end if;
    return new;
  end if;

  -- Requested changes: members may revise content and artwork, but cannot alter
  -- the submission identity or any reviewer-owned fields.
  if old.status <> 'request_changes'
    or new.status <> 'pending'
    or new.id is distinct from old.id
    or new.user_id is distinct from old.user_id
    or new.created_at is distinct from old.created_at
    or new.admin_note is distinct from ''
    or new.reviewed_by is not null
    or new.reviewed_at is not null then
    raise exception 'Members may only resubmit their own submission without changing review-owned fields';
  end if;

  return new;
end;
$function$;
revoke all on function private.guard_spotlight_submission_member_update() from public, anon, authenticated;
