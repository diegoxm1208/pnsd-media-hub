-- PNSD Media Hub: private strike tracking and monthly priest report.
create table if not exists public.strikes (
  id uuid primary key default gen_random_uuid(),
  subject_profile_id uuid references public.profiles(id) on delete restrict,
  manual_name text,
  subject_name_snapshot text not null,
  category text not null check (category in (
    'Publicación sin autorización',
    'Aprobación no comunicada al equipo',
    'Uso de canales no oficiales',
    'Incumplimiento del flujo de aprobación',
    'Difusión de material sin aprobación',
    'Omisión de comunicación interna',
    'Uso inadecuado de marca o identidad',
    'Otro'
  )),
  severity text not null default 'Moderada' check (severity in ('Leve','Moderada','Grave')),
  title text not null,
  description text not null,
  expected_process text,
  incident_at timestamptz not null default now(),
  platform text,
  evidence_url text,
  status text not null default 'Abierto' check (status in ('Abierto','En revisión','Atendido','Cerrado','Anulado')),
  resolution_notes text,
  resolved_at timestamptz,
  acknowledged_at timestamptz,
  acknowledged_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint strikes_subject_source_check check (
    (subject_profile_id is not null and manual_name is null)
    or
    (subject_profile_id is null and manual_name is not null and length(btrim(manual_name)) > 0)
  )
);

create index if not exists strikes_subject_pending_idx
  on public.strikes(subject_profile_id, incident_at desc)
  where acknowledged_at is null and status <> 'Anulado';
create index if not exists strikes_incident_at_idx on public.strikes(incident_at desc);
create index if not exists strikes_status_idx on public.strikes(status);

create table if not exists public.monthly_strike_reports (
  report_month date primary key,
  period_end date not null,
  generated_at timestamptz not null default now(),
  total_strikes integer not null default 0,
  people_affected integer not null default 0,
  open_cases integer not null default 0,
  closed_cases integer not null default 0,
  annulled_cases integer not null default 0,
  manual_entries integer not null default 0,
  no_incidents boolean not null default true,
  summary jsonb not null default '{}'::jsonb,
  constraint monthly_strike_reports_month_start check (extract(day from report_month) = 1)
);

create table if not exists public.monthly_strike_report_items (
  id uuid primary key default gen_random_uuid(),
  report_month date not null references public.monthly_strike_reports(report_month) on delete cascade,
  strike_id uuid references public.strikes(id) on delete set null,
  subject_name text not null,
  category text not null,
  severity text not null,
  title text not null,
  description text not null,
  expected_process text,
  incident_at timestamptz not null,
  platform text,
  evidence_url text,
  status text not null,
  resolution_notes text,
  sort_order integer not null default 0
);
create index if not exists monthly_strike_report_items_month_idx
  on public.monthly_strike_report_items(report_month, sort_order, incident_at);

create table if not exists public.monthly_strike_report_views (
  report_month date not null references public.monthly_strike_reports(report_month) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key(report_month, user_id)
);

alter table public.strikes enable row level security;
alter table public.monthly_strike_reports enable row level security;
alter table public.monthly_strike_report_items enable row level security;
alter table public.monthly_strike_report_views enable row level security;

grant select, insert, update, delete on public.strikes to authenticated;
revoke select on table public.strikes from authenticated;
grant select (
  id, subject_profile_id, subject_name_snapshot, category, severity,
  title, description, expected_process, incident_at, platform, evidence_url,
  status, resolution_notes, resolved_at, acknowledged_at, created_at, updated_at
) on table public.strikes to authenticated;
grant select on public.monthly_strike_reports to authenticated;
grant select on public.monthly_strike_report_items to authenticated;
grant select, insert on public.monthly_strike_report_views to authenticated;

drop policy if exists strikes_read_self_or_manager on public.strikes;
create policy strikes_read_self_or_manager on public.strikes
for select to authenticated
using (
  private.has_perm('strikes.administrar')
  or exists (
    select 1 from public.profiles p
    where p.id = strikes.subject_profile_id
      and p.user_id = (select auth.uid())
  )
);

drop policy if exists strikes_manager_insert on public.strikes;
create policy strikes_manager_insert on public.strikes
for insert to authenticated
with check (private.has_perm('strikes.administrar'));

drop policy if exists strikes_manager_update on public.strikes;
create policy strikes_manager_update on public.strikes
for update to authenticated
using (private.has_perm('strikes.administrar'))
with check (private.has_perm('strikes.administrar'));

drop policy if exists strikes_superadmin_delete on public.strikes;
create policy strikes_superadmin_delete on public.strikes
for delete to authenticated
using (private.has_perm('strikes.eliminar'));

drop policy if exists monthly_strike_reports_member_read on public.monthly_strike_reports;
create policy monthly_strike_reports_member_read on public.monthly_strike_reports
for select to authenticated
using (private.is_member());

drop policy if exists monthly_strike_report_items_manager_read on public.monthly_strike_report_items;
create policy monthly_strike_report_items_manager_read on public.monthly_strike_report_items
for select to authenticated
using (private.has_perm('strikes.reportes'));

drop policy if exists monthly_strike_report_views_owner_read on public.monthly_strike_report_views;
create policy monthly_strike_report_views_owner_read on public.monthly_strike_report_views
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists monthly_strike_report_views_owner_insert on public.monthly_strike_report_views;
create policy monthly_strike_report_views_owner_insert on public.monthly_strike_report_views
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and private.is_member()
);

create or replace function private.acknowledge_my_strike(p_strike_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
begin
  if (select auth.uid()) is null then
    return false;
  end if;

  select p.id into v_profile_id
  from public.profiles p
  where p.user_id = (select auth.uid())
    and p.status = 'activo'
  limit 1;

  if v_profile_id is null then
    return false;
  end if;

  update public.strikes s
  set acknowledged_at = coalesce(s.acknowledged_at, now()),
      acknowledged_by = v_profile_id,
      updated_at = now()
  where s.id = p_strike_id
    and s.subject_profile_id = v_profile_id
    and s.status <> 'Anulado';

  return found;
end;
$$;
revoke all on function private.acknowledge_my_strike(uuid) from public, anon, authenticated;
grant execute on function private.acknowledge_my_strike(uuid) to authenticated;

create or replace function public.acknowledge_my_strike(p_strike_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.acknowledge_my_strike(p_strike_id)
$$;
revoke all on function public.acknowledge_my_strike(uuid) from public, anon;
grant execute on function public.acknowledge_my_strike(uuid) to authenticated;

create or replace function private.create_monthly_strike_report(p_month date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_month::timestamp)::date;
  v_end date := (date_trunc('month', p_month::timestamp) + interval '1 month - 1 day')::date;
  v_total integer := 0;
  v_people integer := 0;
  v_open integer := 0;
  v_closed integer := 0;
  v_annulled integer := 0;
  v_manual integer := 0;
  v_summary jsonb := '{}'::jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_month::text, 0));

  if exists (
    select 1 from public.monthly_strike_reports r
    where r.report_month = v_month
  ) then
    return;
  end if;

  select
    count(*) filter (where s.status <> 'Anulado')::integer,
    count(distinct case
      when s.status <> 'Anulado' and s.subject_profile_id is not null then s.subject_profile_id::text
      when s.status <> 'Anulado' then 'manual:' || lower(btrim(s.manual_name))
      else null end)::integer,
    count(*) filter (where s.status in ('Abierto','En revisión'))::integer,
    count(*) filter (where s.status in ('Atendido','Cerrado'))::integer,
    count(*) filter (where s.status = 'Anulado')::integer,
    count(*) filter (where s.status <> 'Anulado' and s.subject_profile_id is null)::integer
  into v_total, v_people, v_open, v_closed, v_annulled, v_manual
  from public.strikes s
  where s.incident_at >= (v_month::timestamp at time zone 'America/Panama')
    and s.incident_at < ((v_end + 1)::timestamp at time zone 'America/Panama');

  select jsonb_build_object(
    'by_category', coalesce((
      select jsonb_object_agg(x.category, x.amount)
      from (
        select s.category, count(*)::integer as amount
        from public.strikes s
        where s.status <> 'Anulado'
          and s.incident_at >= (v_month::timestamp at time zone 'America/Panama')
          and s.incident_at < ((v_end + 1)::timestamp at time zone 'America/Panama')
        group by s.category
      ) x
    ), '{}'::jsonb),
    'by_severity', coalesce((
      select jsonb_object_agg(x.severity, x.amount)
      from (
        select s.severity, count(*)::integer as amount
        from public.strikes s
        where s.status <> 'Anulado'
          and s.incident_at >= (v_month::timestamp at time zone 'America/Panama')
          and s.incident_at < ((v_end + 1)::timestamp at time zone 'America/Panama')
        group by s.severity
      ) x
    ), '{}'::jsonb),
    'by_status', coalesce((
      select jsonb_object_agg(x.status, x.amount)
      from (
        select s.status, count(*)::integer as amount
        from public.strikes s
        where s.incident_at >= (v_month::timestamp at time zone 'America/Panama')
          and s.incident_at < ((v_end + 1)::timestamp at time zone 'America/Panama')
        group by s.status
      ) x
    ), '{}'::jsonb),
    'period_start', v_month,
    'period_end', v_end,
    'no_incidents', v_total = 0
  )
  into v_summary;

  insert into public.monthly_strike_reports(
    report_month, period_end, total_strikes, people_affected,
    open_cases, closed_cases, annulled_cases, manual_entries,
    no_incidents, summary
  ) values (
    v_month, v_end, v_total, v_people, v_open, v_closed, v_annulled,
    v_manual, v_total = 0, v_summary
  );

  insert into public.monthly_strike_report_items(
    report_month, strike_id, subject_name, category, severity,
    title, description, expected_process, incident_at, platform,
    evidence_url, status, resolution_notes, sort_order
  )
  select
    v_month, s.id, s.subject_name_snapshot, s.category, s.severity,
    s.title, s.description, s.expected_process, s.incident_at, s.platform,
    s.evidence_url, s.status, s.resolution_notes,
    row_number() over (order by s.incident_at, s.created_at)::integer
  from public.strikes s
  where s.status <> 'Anulado'
    and s.incident_at >= (v_month::timestamp at time zone 'America/Panama')
    and s.incident_at < ((v_end + 1)::timestamp at time zone 'America/Panama');
end;
$$;
revoke all on function private.create_monthly_strike_report(date) from public, anon, authenticated;

create or replace function public.generate_monthly_strike_report()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Panama')::date;
  v_last_day date;
begin
  v_last_day := (date_trunc('month', v_today::timestamp) + interval '1 month - 1 day')::date;
  if v_today <> v_last_day then
    return;
  end if;
  perform private.create_monthly_strike_report(date_trunc('month', v_today::timestamp)::date);
end;
$$;
revoke all on function public.generate_monthly_strike_report() from public, anon, authenticated;

drop trigger if exists strikes_audit on public.strikes;
create trigger strikes_audit
after insert or update or delete on public.strikes
for each row execute function public.audit();

insert into public.permissions(code)
values ('strikes.administrar'), ('strikes.eliminar'), ('strikes.reportes')
on conflict (code) do nothing;

insert into public.role_permissions(role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where p.code in ('strikes.administrar','strikes.reportes')
  and r.name in ('Administrador','Director de medios','Superadministrador')
on conflict do nothing;

insert into public.role_permissions(role_id, permission_code)
select r.id, p.code
from public.roles r
join public.permissions p on p.code = 'strikes.eliminar'
where r.name = 'Superadministrador'
on conflict do nothing;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
select cron.schedule(
  'pnsd-monthly-strike-report',
  '59 4 * * *',
  'select public.generate_monthly_strike_report()'
);

do $$
declare t text;
begin
  foreach t in array array['strikes','monthly_strike_reports']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname='supabase_realtime' and schemaname='public' and tablename=t
    ) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;
