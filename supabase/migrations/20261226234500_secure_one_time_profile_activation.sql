alter table public.profiles
 add column if not exists activation_code_hash text,
 add column if not exists activation_code_expires_at timestamptz;

create or replace function public.claim_profile_with_activation_code(p_profile_id uuid,p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path=public,auth
as $$
declare
 v_user_id uuid := auth.uid();
 v_email text;
 v_username text;
 v_updated uuid;
begin
 if v_user_id is null or p_code_hash is null or length(p_code_hash)<>64 then return false; end if;
 select email into v_email from auth.users where id=v_user_id;
 if v_email is null or split_part(lower(v_email),'@',2)<>'accounts.pnsd.invalid' then return false; end if;
 v_username := split_part(lower(v_email),'@',1);
 if v_username !~ '^[a-z0-9][a-z0-9._-]{2,23}$' then return false; end if;
 if exists(select 1 from public.profiles where user_id=v_user_id) then return false; end if;
 update public.profiles
 set user_id=v_user_id,username=v_username,status='activo',
     activation_code_hash=null,activation_code_expires_at=null,updated_at=now()
 where id=p_profile_id and user_id is null and activation_code_hash=p_code_hash
   and activation_code_expires_at>now() and status in ('invitado','activo','inactivo')
 returning id into v_updated;
 if v_updated is null then return false; end if;
 delete from public.profile_link_requests where profile_id=v_updated and requester_user_id=v_user_id;
 return true;
end;
$$;
revoke all on function public.claim_profile_with_activation_code(uuid,text) from public;
grant execute on function public.claim_profile_with_activation_code(uuid,text) to authenticated;
