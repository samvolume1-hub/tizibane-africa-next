-- Account deletion Storage inventory without exposing the internal storage schema.
-- This function can only be executed by the Supabase service role.
create or replace function public.list_account_storage_objects(
  p_user_id uuid,
  p_referenced_paths jsonb default '[]'::jsonb
)
returns table (bucket_id text, name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    raise exception 'A valid account identifier is required';
  end if;

  if p_referenced_paths is null or jsonb_typeof(p_referenced_paths) <> 'array' then
    raise exception 'Referenced Storage paths must be supplied as a JSON array';
  end if;

  return query
  select o.bucket_id, o.name
  from storage.objects as o
  where o.bucket_id in ('community-photos', 'premium-marketplace')
    and (
      o.owner_id::text = p_user_id::text
      or (
        (o.owner_id is null or o.owner_id::text = p_user_id::text)
        and (
          o.name like p_user_id::text || '/%'
          or exists (
            select 1
            from jsonb_to_recordset(p_referenced_paths) as candidate(bucket_id text, name text)
            where candidate.bucket_id = o.bucket_id
              and candidate.name = o.name
          )
        )
      )
    )
  order by o.bucket_id, o.name;
end;
$$;

revoke all on function public.list_account_storage_objects(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.list_account_storage_objects(uuid, jsonb) to service_role;
