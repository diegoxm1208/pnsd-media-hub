-- Concede al Superadministrador control de ajustes e integraciones globales.
-- Los administradores operativos pueden gestionar notificaciones internas.
insert into public.role_permissions(role_id,permission_code)
select r.id,p.code
from public.roles r
join public.permissions p on p.code in ('integraciones.administrar','sistema.administrar','notificaciones.administrar')
where r.name='Superadministrador'
on conflict do nothing;

insert into public.role_permissions(role_id,permission_code)
select r.id,p.code
from public.roles r
join public.permissions p on p.code='notificaciones.administrar'
where r.name in ('Administrador','Director de medios')
on conflict do nothing;