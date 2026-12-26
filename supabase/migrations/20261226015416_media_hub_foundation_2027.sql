-- PNSD Media Hub · expansión de esquema 2027
-- Esta migración es aditiva: conserva tablas y registros preexistentes.
-- Requiere el esquema base de PNSD Media Hub y sus roles/permisos iniciales.

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  timezone text not null default 'America/Panama',
  locale text not null default 'es-PA',
  logo_url text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.organizations(name,slug)
values ('Parroquia Nuestra Señora de los Dolores','pnsd')
on conflict (slug) do nothing;

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists email text,
  add column if not exists specialties text[] not null default '{}',
  add column if not exists availability text,
  add column if not exists joined_at date,
  add column if not exists notes text;

alter table public.events
  add column if not exists end_date date,
  add column if not exists end_time time,
  add column if not exists priority text default 'Normal',
  add column if not exists notes text,
  add column if not exists visibility text default 'Equipo',
  add column if not exists source text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.campaigns
  add column if not exists objective text,
  add column if not exists owner_id uuid references public.profiles(id) on delete set null,
  add column if not exists priority text default 'Normal',
  add column if not exists updated_at timestamptz not null default now();

alter table public.productions
  add column if not exists objective text,
  add column if not exists team_notes text,
  add column if not exists started_at date,
  add column if not exists updated_at timestamptz not null default now();

alter table public.tasks
  add column if not exists description text,
  add column if not exists event_id uuid references public.events(id) on delete set null,
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists completed_at timestamptz,
  add column if not exists checklist jsonb not null default '[]'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

alter table public.deliverables
  add column if not exists description text,
  add column if not exists deliverable_type text,
  add column if not exists completed_at timestamptz,
  add column if not exists approval_status text default 'No requerida',
  add column if not exists notes text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.deliverable_links
  add column if not exists provider text default 'Enlace personalizado',
  add column if not exists description text,
  add column if not exists added_by uuid references public.profiles(id) on delete set null,
  add column if not exists access_notes text;

alter table public.requests
  add column if not exists requester_name text,
  add column if not exists requester_contact text,
  add column if not exists category text,
  add column if not exists priority text default 'Normal',
  add column if not exists resolution_notes text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.assets
  add column if not exists resource_type text default 'Enlace',
  add column if not exists provider text default 'Personalizado',
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists tags text[] not null default '{}',
  add column if not exists visibility text default 'Equipo',
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.event_series (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  recurrence_rule jsonb not null default '{}'::jsonb,
  starts_on date,
  ends_on date,
  timezone text not null default 'America/Panama',
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.events add column if not exists series_id uuid references public.event_series(id) on delete set null;

create table if not exists public.liturgical_rules (
  id uuid primary key default gen_random_uuid(),
  rule_key text not null,
  title text not null,
  rule_type text not null,
  rule_data jsonb not null default '{}'::jsonb,
  liturgical_color text,
  season text,
  version text not null default '1',
  valid_from_year integer,
  valid_to_year integer,
  source_name text,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(rule_key,version)
);

create table if not exists public.liturgical_exceptions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  rule_id uuid references public.liturgical_rules(id) on delete set null,
  celebration_date date,
  title text not null,
  reason text,
  override_data jsonb not null default '{}'::jsonb,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.production_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  category text,
  default_priority text default 'Normal',
  approval_required boolean not null default false,
  active boolean not null default true,
  archived_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.production_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.production_templates(id) on delete cascade,
  name text not null,
  deliverable_type text,
  description text,
  due_offset_days integer,
  sort_order integer not null default 0,
  approval_required boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.task_assignments (
  task_id uuid not null references public.tasks(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete restrict,
  assignment_role text not null default 'Responsable',
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.profiles(id) on delete set null,
  primary key(task_id,profile_id)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references public.deliverables(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  status text not null default 'Pendiente',
  comments text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  title text,
  source text not null default 'Manual',
  original_text text,
  original_filename text,
  original_mime_type text,
  original_storage_path text,
  status text not null default 'Recibido',
  extracted_data jsonb not null default '{}'::jsonb,
  confidence jsonb not null default '{}'::jsonb,
  missing_fields text[] not null default '{}',
  ambiguities text[] not null default '{}',
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  converted_event_id uuid references public.events(id) on delete set null,
  converted_request_id uuid references public.requests(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inbox_extractions (
  id uuid primary key default gen_random_uuid(),
  inbox_item_id uuid not null references public.inbox_items(id) on delete cascade,
  provider text not null,
  model text,
  extracted_data jsonb not null default '{}'::jsonb,
  confidence jsonb not null default '{}'::jsonb,
  raw_response jsonb,
  status text not null default 'Pendiente de revisión',
  created_at timestamptz not null default now()
);

create table if not exists public.publications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  platform text not null,
  format text,
  scheduled_at timestamptz,
  production_id uuid references public.productions(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  design_status text default 'Pendiente',
  copy_status text default 'Pendiente',
  approval_status text default 'No requerida',
  publication_status text default 'Planificada',
  owner_id uuid references public.profiles(id) on delete set null,
  published_url text,
  notes text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  category text not null default 'General',
  action_url text,
  read_at timestamptz,
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app boolean not null default true,
  web_push boolean not null default false,
  whatsapp boolean not null default false,
  quiet_hours_start time,
  quiet_hours_end time,
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications(id) on delete set null,
  channel text not null,
  provider text,
  provider_message_id text,
  status text not null default 'Pendiente',
  error_message text,
  attempted_at timestamptz not null default now(),
  delivered_at timestamptz,
  idempotency_key text unique
);

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  label text not null,
  status text not null default 'No configurada',
  public_config jsonb not null default '{}'::jsonb,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider,label)
);

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  description text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  entity text not null,
  entity_id text,
  action text not null,
  before_data jsonb,
  after_data jsonb,
  origin text not null default 'Aplicación',
  at timestamptz not null default now()
);

create table if not exists public.deleted_records (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  record_id text not null,
  snapshot jsonb not null,
  deleted_by uuid,
  deleted_at timestamptz not null default now(),
  restored_by uuid,
  restored_at timestamptz,
  restore_notes text
);

create table if not exists public.bulk_operations (
  id uuid primary key default gen_random_uuid(),
  operation text not null,
  entity text not null,
  selected_ids uuid[] not null default '{}',
  preview jsonb not null default '{}'::jsonb,
  status text not null default 'Preparada',
  reason text,
  performed_by uuid,
  performed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.media_drop_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  event_id uuid references public.events(id) on delete set null,
  label text not null,
  expires_at timestamptz not null,
  max_files integer not null default 20 check(max_files > 0 and max_files <= 500),
  max_file_size_bytes bigint not null default 52428800 check(max_file_size_bytes > 0 and max_file_size_bytes <= 1073741824),
  created_by uuid references public.profiles(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

insert into public.permissions(code) values
  ('calendario.administrar'),('producciones.administrar'),('solicitudes.administrar'),
  ('biblioteca.administrar'),('inbox.administrar'),('publicaciones.administrar'),
  ('notificaciones.administrar'),('integraciones.administrar'),('sistema.administrar')
on conflict (code) do nothing;

insert into public.role_permissions(role_id,permission_code)
select r.id,p.code
from public.roles r cross join public.permissions p
where r.name in ('Superadministrador','Administrador','Director de medios')
  and p.code in ('calendario.administrar','producciones.administrar','solicitudes.administrar',
                 'biblioteca.administrar','inbox.administrar','publicaciones.administrar')
on conflict do nothing;

insert into public.production_templates(name,description,category,approval_required)
values
  ('Celebración litúrgica','Piezas esenciales para informar de una celebración.','Litúrgico',true),
  ('Retiro juvenil','Campaña, inscripción y cobertura de un retiro.','Pastoral juvenil',true),
  ('Fiesta patronal','Identidad y contenidos para la fiesta patronal.','Parroquial',true),
  ('Semana Santa','Planificación editorial y cobertura de Semana Santa.','Litúrgico',true),
  ('Adviento y Navidad','Contenido de temporada de Adviento y Navidad.','Litúrgico',true)
on conflict (name) do nothing;

insert into public.production_template_items(template_id,name,deliverable_type,due_offset_days,sort_order,approval_required)
select t.id,x.name,x.kind,x.offset_days,x.position,x.needs_approval
from public.production_templates t
join (values
  ('Celebración litúrgica','Flyer oficial','Flyer',-10,1,true),
  ('Celebración litúrgica','Historia','Historia de Instagram',-7,2,false),
  ('Celebración litúrgica','Copy','Copy',-7,3,true),
  ('Celebración litúrgica','Revisión de información','Otro',-5,4,true),
  ('Celebración litúrgica','Programación','Otro',-2,5,false),
  ('Retiro juvenil','Identidad visual','Identidad gráfica',-45,1,true),
  ('Retiro juvenil','Flyer','Flyer',-30,2,true),
  ('Retiro juvenil','Formulario de inscripción','Otro',-28,3,false),
  ('Retiro juvenil','Cobertura fotográfica','Fotografías',0,4,false),
  ('Retiro juvenil','Video resumen','Video',2,5,false),
  ('Fiesta patronal','Identidad de campaña','Identidad gráfica',-60,1,true),
  ('Fiesta patronal','Programa','Programa',-45,2,true),
  ('Fiesta patronal','Invitaciones','Invitación',-35,3,true),
  ('Fiesta patronal','Cobertura','Fotografías',0,4,false),
  ('Fiesta patronal','Reels','Reel',2,5,false),
  ('Semana Santa','Identidad visual','Identidad gráfica',-60,1,true),
  ('Semana Santa','Programación','Programa',-45,2,true),
  ('Semana Santa','Flyers','Flyer',-30,3,true),
  ('Semana Santa','Cobertura de celebraciones','Fotografías',0,4,false),
  ('Semana Santa','Resumen audiovisual','Video',3,5,false),
  ('Adviento y Navidad','Identidad de temporada','Identidad gráfica',-45,1,true),
  ('Adviento y Navidad','Domingos de Adviento','Flyer',-30,2,true),
  ('Adviento y Navidad','Posadas','Flyer',-20,3,true),
  ('Adviento y Navidad','Nochebuena','Cobertura',0,4,false),
  ('Adviento y Navidad','Recapitulación','Video',3,5,false)
) as x(template_name,name,kind,offset_days,position,needs_approval)
  on x.template_name=t.name
where not exists (
  select 1 from public.production_template_items i where i.template_id=t.id and i.name=x.name
);
