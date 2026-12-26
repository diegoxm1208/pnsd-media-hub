-- Let a signed-in PNSD account claim one unlinked, non-privileged team profile.
-- New account creation is performed by the server-side create-account Edge Function.
create or replace function public.claim_profile_from_account(p_profile_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_username text;
  v_rows integer;
begin
  if v_user_id is null or p_profile_id is null then return false; end if;

  select u.email into v_email
  from auth.users u
  where u.id = v_user_id;

  if v_email is null
     or split_part(lower(v_email), '@', 2) <> 'accounts.pnsd.invalid' then
    return false;
  end if;

  v_username := split_part(lower(v_email), '@', 1);
  if v_username !~ '^[a-z0-9][a-z0-9._-]{2,23}$' then return false; end if;

  if exists (select 1 from public.profiles p where p.user_id = v_user_id) then
    return false;
  end if;

  update public.profiles p
  set user_id = v_user_id,
      username = v_username,
      status = 'activo',
      activation_code_hash = null,
      activation_code_expires_at = null,
      updated_at = now()
  where p.id = p_profile_id
    and p.user_id is null
    and p.username is null
    and p.status in ('invitado', 'activo', 'inactivo')
    and not exists (
      select 1 from public.user_role_assignments ura
      where ura.profile_id = p.id
    );

  get diagnostics v_rows = row_count;
  return v_rows = 1;
exception when unique_violation then
  return false;
end;
$$;

revoke all on function public.claim_profile_from_account(uuid) from public, anon;
grant execute on function public.claim_profile_from_account(uuid) to authenticated;

drop function if exists public.claim_profile_with_activation_code(uuid, text);
