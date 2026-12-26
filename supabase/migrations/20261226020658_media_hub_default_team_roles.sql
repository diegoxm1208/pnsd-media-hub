-- Completa los perfiles operativos definidos en la especificación.
-- Estos roles nuevos no reciben permisos globales por defecto.
insert into public.roles(name)
select role_name
from (values
  ('Coordinador'),
  ('Diseñador'),
  ('Fotógrafo'),
  ('Videógrafo'),
  ('Editor'),
  ('Community manager'),
  ('Revisor pastoral')
) as defaults(role_name)
where not exists (
  select 1 from public.roles r where lower(r.name)=lower(defaults.role_name)
);