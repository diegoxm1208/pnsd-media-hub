grant select, update on table public.profiles to service_role;
grant select on table public.user_role_assignments to service_role;
grant usage on schema private to service_role;
grant execute on function private.has_perm(text) to service_role;
