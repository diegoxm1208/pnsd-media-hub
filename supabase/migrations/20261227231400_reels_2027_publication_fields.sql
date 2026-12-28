-- Editorial production fields for the 2027 parish Reels calendar.
-- Additive and safe to re-run; existing publication records are preserved.
alter table public.publications
  add column if not exists source_id text,
  add column if not exists scheduled_date date,
  add column if not exists target_platforms text[] not null default '{}',
  add column if not exists editorial_data jsonb not null default '{}'::jsonb;

alter table public.campaigns
  add column if not exists editorial_framework jsonb not null default '{}'::jsonb;

create unique index if not exists publications_source_id_uidx
  on public.publications(source_id) where source_id is not null;
create index if not exists publications_scheduled_date_idx
  on public.publications(scheduled_date) where archived_at is null;

comment on column public.publications.editorial_data is
  'Complete editorial and production brief imported from the annual Reels plan; editable by authorized team members.';
comment on column public.publications.source_id is
  'Stable source JSON identifier used for idempotent imports.';
comment on column public.campaigns.editorial_framework is
  'Global hooks methodology, production guide, publishing strategy and calendar notes.';
