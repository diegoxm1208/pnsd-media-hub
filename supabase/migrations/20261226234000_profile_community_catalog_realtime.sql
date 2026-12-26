-- PNSD Media Hub: catálogo parroquial y sincronización en tiempo real.
insert into public.pastorals(name)
values
 ('Pastoral de Medios'),('Pastoral Social'),('Pastoral de la Salud'),('Pastoral Familiar'),
 ('Pastoral Juvenil'),('Pastoral Litúrgica'),('Infancia Misionera'),('Catequesis Familiar'),
 ('Catequesis de Adultos'),('Monaguillos'),('Lectores'),('Coro')
on conflict (name) do nothing;

insert into public.chapels(name)
values
 ('Sede parroquial – Nuevo Emperador'),
 ('Santa Ana y San Joaquín – Huilé'),
 ('Santa Clara de Asís – Santa Clara'),
 ('Medalla Milagrosa – La Gloria'),
 ('San Judas Tadeo – Brisas del Golf'),
 ('Sagrado Corazón de Jesús – Nuevo Guararé'),
 ('Nuestra Señora de Fátima – Valle del Sol'),
 ('Santo Domingo Savio – Ciudad del Futuro'),
 ('San José Obrero – San José'),
 ('Don Bosco – Cerro Tigre'),
 ('Nuestra Señora de los Dolores – Chapala'),
 ('Colinas de la Paz – Templo Ecuménico'),
 ('Virgen del Carmen – Las Villas')
on conflict (name) do nothing;

insert into public.user_communities(profile_id,pastoral_id)
select p.id,pa.id from public.profiles p
cross join public.pastorals pa
where pa.name='Pastoral de Medios' and pa.archived_at is null
and not exists(select 1 from public.user_communities uc where uc.profile_id=p.id and uc.pastoral_id=pa.id);

create or replace function public.assign_default_media_pastoral()
returns trigger language plpgsql security definer set search_path=public
as $$
declare media_id uuid;
begin
 select id into media_id from public.pastorals where name='Pastoral de Medios' and archived_at is null limit 1;
 if media_id is not null then
  insert into public.user_communities(profile_id,pastoral_id)
  select new.id,media_id
  where not exists(select 1 from public.user_communities uc where uc.profile_id=new.id and uc.pastoral_id=media_id);
 end if;
 return new;
end;
$$;
drop trigger if exists profiles_default_media_pastoral on public.profiles;
create trigger profiles_default_media_pastoral after insert on public.profiles
for each row execute function public.assign_default_media_pastoral();

do $$
declare t text;
begin
 foreach t in array array['profiles','profile_private_details','profile_link_requests','user_communities','user_role_assignments','pastorals','chapels','tasks','task_assignments','events','requests','productions','publications','campaigns','notifications']
 loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
   execute format('alter publication supabase_realtime add table public.%I',t);
  end if;
 end loop;
end $$;
