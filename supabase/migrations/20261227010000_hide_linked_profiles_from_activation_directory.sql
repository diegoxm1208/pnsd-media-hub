create or replace function private.refresh_profile_directory(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare person public.profiles%rowtype;
begin
  select * into person from public.profiles where id = p_profile_id;

  if not found or person.status = 'archivado' or person.user_id is not null then
    delete from public.profile_directory where id = p_profile_id;
    return;
  end if;

  insert into public.profile_directory(id,first_name,last_name,avatar_url,apostolados,capillas)
  values (
    person.id, person.first_name, person.last_name, person.avatar_url,
    coalesce((
      select array_agg(distinct pa.name order by pa.name)
      from public.user_communities uc
      join public.pastorals pa on pa.id = uc.pastoral_id
      where uc.profile_id = person.id and pa.archived_at is null
    ), array[]::text[]),
    coalesce((
      select array_agg(distinct c.name order by c.name)
      from public.user_communities uc
      join public.chapels c on c.id = uc.chapel_id
      where uc.profile_id = person.id and c.archived_at is null
    ), array[]::text[])
  )
  on conflict (id) do update set
    first_name=excluded.first_name,last_name=excluded.last_name,avatar_url=excluded.avatar_url,
    apostolados=excluded.apostolados,capillas=excluded.capillas;
end;
$function$;

drop trigger if exists sync_profile_directory_profile on public.profiles;
create trigger sync_profile_directory_profile
after insert or update of first_name, last_name, status, avatar_url, user_id
on public.profiles
for each row execute function private.sync_profile_directory_profile_trigger();

select private.refresh_profile_directory(id) from public.profiles;
