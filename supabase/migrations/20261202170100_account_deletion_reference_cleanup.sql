-- Remove cross-member references to content that disappears with a member profile.
-- Conversation-level unread counters are only removed when the whole conversation
-- is deleted; counters in shared conversations are retained.

create or replace function private.cleanup_account_content_references()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Other members' activity feed entries must not point at posts being removed.
  delete from public.community_activity a
  where a.target_type = 'post'
    and a.target_id in (
      select p.id from public.posts p where p.author_id = old.id
    );

  -- Notifications about this member's posts and sent messages become stale.
  delete from public.notifications n
  where n.actor_id = old.id
    or n.subject_id = old.id
    or n.subject_id in (
      select p.id from public.posts p where p.author_id = old.id
    )
    or n.subject_id in (
      select f.id from public.friendships f
      where f.requester_id = old.id or f.recipient_id = old.id
    )
    or n.subject_id in (
      select c.id
      from public.conversations c
      where c.created_by = old.id
         or c.group_id in (select g.id from public.groups g where g.owner_id = old.id)
    )
    or n.message_id in (
      select m.id from public.messages m where m.sender_id = old.id
    );

  -- Remove unread aggregates only for conversations that will be cascaded
  -- because the departing member created the conversation or owned its group.
  delete from public.conversation_unread_counts u
  where u.conversation_id in (
    select c.id
    from public.conversations c
    where c.created_by = old.id
       or c.group_id in (select g.id from public.groups g where g.owner_id = old.id)
  );

  return old;
end;
$$;

revoke all on function private.cleanup_account_content_references() from public, anon, authenticated;
grant execute on function private.cleanup_account_content_references() to service_role;

drop trigger if exists cleanup_account_content_references_before_profile_delete on public.profiles;
create trigger cleanup_account_content_references_before_profile_delete
before delete on public.profiles
for each row execute function private.cleanup_account_content_references();

comment on function private.cleanup_account_content_references() is
  'Deletes orphaned activity/notification references and unread aggregates for conversations cascaded with a deleted profile.';
