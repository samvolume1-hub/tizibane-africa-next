-- Member-submitted Spotlight artwork: private while pending, visible after admin approval.
alter table public.spotlight_submissions
  add column if not exists image_paths text[] not null default '{}';

alter table public.spotlight_submissions
  drop constraint if exists spotlight_submissions_status_check;
alter table public.spotlight_submissions
  add constraint spotlight_submissions_status_check
  check (status in ('pending','approved','rejected','request_changes'));

alter table public.spotlight_submissions
  add constraint spotlight_submissions_image_paths_check
  check (cardinality(image_paths) <= 4 and array_position(image_paths, ''::text) is null);

grant delete, update on public.spotlight_submissions to authenticated;
drop policy if exists spotlight_submissions_member_resubmit on public.spotlight_submissions;
create policy spotlight_submissions_member_resubmit
  on public.spotlight_submissions for update to authenticated
  using (user_id = (select auth.uid()) and status = 'request_changes')
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );
drop policy if exists spotlight_submissions_member_delete_pending on public.spotlight_submissions;
create policy spotlight_submissions_member_delete_pending
  on public.spotlight_submissions for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'pending');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spotlight-submissions', 'spotlight-submissions', false, 1048576,
  array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = 1048576,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists spotlight_submissions_artwork_upload_owner on storage.objects;
create policy spotlight_submissions_artwork_upload_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'spotlight-submissions'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and lower(storage.extension(name)) = any (array['jpg','jpeg','png','webp'])
    and exists (
      select 1 from public.spotlight_submissions s
      where s.id = ((storage.foldername(name))[2])::uuid
        and s.user_id = (select auth.uid())
        and s.status = 'pending'
    )
  );

drop policy if exists spotlight_submissions_artwork_read_authorized on storage.objects;
create policy spotlight_submissions_artwork_read_authorized
  on storage.objects for select to authenticated
  using (
    bucket_id = 'spotlight-submissions'
    and (
      private.is_platform_admin((select auth.uid()))
      or exists (
        select 1 from public.spotlight_submissions s
        where s.id = ((storage.foldername(name))[2])::uuid
          and s.image_paths @> array[storage.objects.name]
          and (s.user_id = (select auth.uid()) or s.status = 'approved')
      )
    )
  );

drop policy if exists spotlight_submissions_artwork_delete_authorized on storage.objects;
create policy spotlight_submissions_artwork_delete_authorized
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'spotlight-submissions'
    and (
      private.is_platform_admin((select auth.uid()))
      or (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and exists (
          select 1 from public.spotlight_submissions s
          where s.id = ((storage.foldername(name))[2])::uuid
            and s.user_id = (select auth.uid())
            and s.status = 'pending'
        )
      )
    )
  );

create or replace function private.validate_spotlight_submission_image_paths()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_path text;
  v_prefix text := new.user_id::text || '/' || new.id::text || '/';
begin
  if cardinality(new.image_paths) > 4 then
    raise exception 'A Spotlight submission can contain no more than four images';
  end if;
  foreach v_path in array new.image_paths loop
    if v_path is null or left(v_path, length(v_prefix)) <> v_prefix
      or v_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9_-]+[.](jpg|jpeg|png|webp)
create or replace function private.notify_spotlight_submission_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_kind text;
  v_body text;
begin
  if old.status is not distinct from new.status then return new; end if;
  if new.status = 'approved' then
    v_kind := 'spotlight_submission_approved';
    v_body := 'Your Spotlight submission has been reviewed and approved by the TIZIBANE Africa team. Your work is now published in Community Spotlight and ready to be discovered. Thank you for sharing your creativity with us.';
  elsif new.status = 'request_changes' then
    v_kind := 'spotlight_submission_changes_requested';
    v_body := 'Thank you for sharing your work with TIZIBANE. Our review team has requested a few changes before it can be considered for publication. Please review the note on your submission and update your work.';
  elsif new.status = 'rejected' then
    v_kind := 'spotlight_submission_rejected';
    v_body := 'Thank you for submitting your work to TIZIBANE Spotlight. After review, we are unable to approve this submission for publication at this time. Please see the review note for further information.';
  else
    return new;
  end if;

  insert into public.notifications (recipient_id, actor_id, kind, subject_id, metadata)
  values (
    new.user_id,
    new.reviewed_by,
    v_kind,
    new.id,
    jsonb_build_object('title', new.title, 'body', v_body, 'url', '/home/connect#submit-review')
  );
  return new;
end;
$function$;

revoke all on function private.notify_spotlight_submission_status() from public, anon, authenticated;
drop trigger if exists spotlight_submission_status_notification on public.spotlight_submissions;
create trigger spotlight_submission_status_notification
  after update of status on public.spotlight_submissions
  for each row
  when (old.status is distinct from new.status)
  execute function private.notify_spotlight_submission_status();
 then
      raise exception 'Spotlight artwork path does not belong to this submission';
    end if;
  end loop;
  return new;
end;
$function$;
revoke all on function private.validate_spotlight_submission_image_paths() from public, anon, authenticated;
drop trigger if exists spotlight_submission_validate_image_paths on public.spotlight_submissions;
create trigger spotlight_submission_validate_image_paths
  before insert or update of image_paths, user_id on public.spotlight_submissions
  for each row execute function private.validate_spotlight_submission_image_paths();

-- Status transitions create one in-app notification for the submitting member.
create or replace function private.notify_spotlight_submission_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_kind text;
  v_body text;
begin
  if old.status is not distinct from new.status then return new; end if;
  if new.status = 'approved' then
    v_kind := 'spotlight_submission_approved';
    v_body := 'Your Spotlight submission has been reviewed and approved by the TIZIBANE Africa team. Your work is now published in Community Spotlight and ready to be discovered. Thank you for sharing your creativity with us.';
  elsif new.status = 'request_changes' then
    v_kind := 'spotlight_submission_changes_requested';
    v_body := 'Thank you for sharing your work with TIZIBANE. Our review team has requested a few changes before it can be considered for publication. Please review the note on your submission and update your work.';
  elsif new.status = 'rejected' then
    v_kind := 'spotlight_submission_rejected';
    v_body := 'Thank you for submitting your work to TIZIBANE Spotlight. After review, we are unable to approve this submission for publication at this time. Please see the review note for further information.';
  else
    return new;
  end if;

  insert into public.notifications (recipient_id, actor_id, kind, subject_id, metadata)
  values (
    new.user_id,
    new.reviewed_by,
    v_kind,
    new.id,
    jsonb_build_object('title', new.title, 'body', v_body, 'url', '/home/connect#submit-review')
  );
  return new;
end;
$function$;

revoke all on function private.notify_spotlight_submission_status() from public, anon, authenticated;
drop trigger if exists spotlight_submission_status_notification on public.spotlight_submissions;
create trigger spotlight_submission_status_notification
  after update of status on public.spotlight_submissions
  for each row
  when (old.status is distinct from new.status)
  execute function private.notify_spotlight_submission_status();
