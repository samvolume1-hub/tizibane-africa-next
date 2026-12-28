-- Preserve row identity on authenticated updates. RLS checks who may update a row,
-- while these guards prevent an authorised row owner from moving that row to a
-- different user, conversation, call, or post.
create or replace function private.prevent_social_identity_reassignment()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if tg_table_name = 'messages' then
    if new.id is distinct from old.id
      or new.conversation_id is distinct from old.conversation_id
      or new.sender_id is distinct from old.sender_id
      or new.created_at is distinct from old.created_at
      or new.edited_at is distinct from old.edited_at then
      raise exception 'Message identity and conversation cannot be changed'
        using errcode = '42501';
    end if;
  elsif tg_table_name = 'friendships' then
    if new.id is distinct from old.id
      or new.requester_id is distinct from old.requester_id
      or new.recipient_id is distinct from old.recipient_id
      or new.created_at is distinct from old.created_at then
      raise exception 'Friendship participants and identity cannot be changed'
        using errcode = '42501';
    end if;
  elsif tg_table_name = 'post_reactions' then
    if new.post_id is distinct from old.post_id
      or new.user_id is distinct from old.user_id
      or new.created_at is distinct from old.created_at then
      raise exception 'A reaction cannot be moved to another post or user'
        using errcode = '42501';
    end if;
  elsif tg_table_name = 'call_sessions' then
    if new.id is distinct from old.id
      or new.conversation_id is distinct from old.conversation_id
      or new.started_by is distinct from old.started_by
      or new.room_name is distinct from old.room_name
      or new.call_type is distinct from old.call_type
      or new.created_at is distinct from old.created_at then
      raise exception 'Call identity and room details cannot be changed'
        using errcode = '42501';
    end if;
  elsif tg_table_name = 'call_participants' then
    if new.call_id is distinct from old.call_id
      or new.conversation_id is distinct from old.conversation_id
      or new.user_id is distinct from old.user_id
      or new.invited_by is distinct from old.invited_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Call participant identity and invitation cannot be changed'
        using errcode = '42501';
    end if;
  else
    raise exception 'Unsupported social identity guard table'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

revoke all on function private.prevent_social_identity_reassignment() from public, anon, authenticated;

drop trigger if exists messages_identity_guard on public.messages;
create trigger messages_identity_guard
before update on public.messages
for each row execute function private.prevent_social_identity_reassignment();

drop trigger if exists friendships_identity_guard on public.friendships;
create trigger friendships_identity_guard
before update on public.friendships
for each row execute function private.prevent_social_identity_reassignment();

drop trigger if exists post_reactions_identity_guard on public.post_reactions;
create trigger post_reactions_identity_guard
before update on public.post_reactions
for each row execute function private.prevent_social_identity_reassignment();

drop trigger if exists call_sessions_identity_guard on public.call_sessions;
create trigger call_sessions_identity_guard
before update on public.call_sessions
for each row execute function private.prevent_social_identity_reassignment();

drop trigger if exists call_participants_identity_guard on public.call_participants;
create trigger call_participants_identity_guard
before update on public.call_participants
for each row execute function private.prevent_social_identity_reassignment();
