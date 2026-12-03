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

alter table public.notifications
  drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
  check (kind = any (array[
    'friend_request','friend_accepted','friend_declined','message','reaction','comment',
    'group','event','business_ad','trending_post','follow','event_attendance',
    'group_join_request','group_join_approved','group_join_declined',
    'spotlight_new','spotlight_updated','spotlight_digest',
    'spotlight_submission_approved','spotlight_submission_changes_requested','spotlight_submission_rejected'
  ]));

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
-- Prevent members from changing reviewer-owned fields or reassigning a submission while resubmitting.
create or replace function private.guard_spotlight_submission_member_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if auth.uid() is not null and not private.is_platform_admin(auth.uid()) then
    if old.user_id is distinct from auth.uid()
      or old.status <> 'request_changes'
      or new.status <> 'pending'
      or new.id is distinct from old.id
      or new.user_id is distinct from old.user_id
      or new.created_at is distinct from old.created_at
      or coalesce(new.admin_note, '') <> ''
      or new.reviewed_by is not null
      or new.reviewed_at is not null then
      raise exception 'Members may only resubmit their own submission without changing review-owned fields';
    end if;
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_spotlight_submission_member_update() from public, anon, authenticated;
drop trigger if exists spotlight_submission_guard_member_update on public.spotlight_submissions;
create trigger spotlight_submission_guard_member_update
  before update on public.spotlight_submissions
  for each row execute function private.guard_spotlight_submission_member_update();

-- Enforce the artwork object limit even when a client bypasses the application upload route.
-- A resubmission may temporarily hold four old plus four replacement objects until cleanup completes.
create or replace function private.can_upload_spotlight_submission_artwork(p_submission_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_submission_id uuid;
  v_status text;
  v_object_count bigint;
begin
  if v_user_id is null
    or p_submission_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'spotlight-submissions'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and lower(storage.extension(name)) = any (array['jpg','jpeg','png','webp'])
    and exists (
      select 1 from public.spotlight_submissions s
      where s.id::text = (storage.foldername(name))[2]
        and s.user_id = (select auth.uid())
        and s.status in ('pending','request_changes')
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
        where s.id::text = (storage.foldername(name))[2]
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
        and (
          exists (
            select 1 from public.spotlight_submissions s
            where s.id::text = (storage.foldername(name))[2]
              and s.user_id = (select auth.uid())
              and s.status in ('pending','request_changes')
          )
          or not exists (
            select 1 from public.spotlight_submissions s
            where s.id::text = (storage.foldername(name))[2]
              and s.user_id = (select auth.uid())
          )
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
    if v_path is null
      or left(v_path, length(v_prefix)) <> v_prefix
      or v_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9_-]+[.](jpg|jpeg|png|webp)$' then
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


-- Spotlight review decisions are transactional alerts, not the scheduled editorial news digest.
create or replace function private.queue_web_push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.kind in ('spotlight_new','spotlight_updated','spotlight_digest') then return new; end if;
  if not exists (select 1 from public.web_push_subscriptions s where s.user_id = new.recipient_id) then return new; end if;
  insert into private.web_push_queue(notification_id,recipient_id,actor_id,kind,metadata)
  values (new.id,new.recipient_id,new.actor_id,new.kind,coalesce(new.metadata,'{}'::jsonb))
  on conflict (notification_id) do nothing;
  return new;
end;
$function$;
 then
    return false;
  end if;

  v_submission_id := p_submission_id::uuid;
  perform pg_advisory_xact_lock(hashtextextended(v_submission_id::text, 0));

  select s.status into v_status
  from public.spotlight_submissions s
  where s.id = v_submission_id and s.user_id = v_user_id;

  if v_status is null or v_status not in ('pending', 'request_changes') then return false; end if;

  select count(*) into v_object_count
  from storage.objects o
  where o.bucket_id = 'spotlight-submissions'
    and (storage.foldername(o.name))[1] = v_user_id::text
    and (storage.foldername(o.name))[2] = v_submission_id::text;

  return v_object_count < case when v_status = 'request_changes' then 8 else 4 end;
end;
$function$;
revoke all on function private.can_upload_spotlight_submission_artwork(text) from public, anon;
grant execute on function private.can_upload_spotlight_submission_artwork(text) to authenticated;

create policy spotlight_submissions_artwork_upload_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'spotlight-submissions'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and lower(storage.extension(name)) = any (array['jpg','jpeg','png','webp'])
    and private.can_upload_spotlight_submission_artwork((storage.foldername(name))[2])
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
        where s.id::text = (storage.foldername(name))[2]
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
          where s.id::text = (storage.foldername(name))[2]
            and s.user_id = (select auth.uid())
            and s.status in ('pending','request_changes')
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
    if v_path is null
      or left(v_path, length(v_prefix)) <> v_prefix
      or v_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9_-]+[.](jpg|jpeg|png|webp)$' then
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


-- Spotlight review decisions are transactional alerts, not the scheduled editorial news digest.
create or replace function private.queue_web_push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.kind in ('spotlight_new','spotlight_updated','spotlight_digest') then return new; end if;
  if not exists (select 1 from public.web_push_subscriptions s where s.user_id = new.recipient_id) then return new; end if;
  insert into private.web_push_queue(notification_id,recipient_id,actor_id,kind,metadata)
  values (new.id,new.recipient_id,new.actor_id,new.kind,coalesce(new.metadata,'{}'::jsonb))
  on conflict (notification_id) do nothing;
  return new;
end;
$function$;
