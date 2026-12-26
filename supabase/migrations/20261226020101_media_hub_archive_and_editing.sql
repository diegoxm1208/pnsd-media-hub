-- Campos de archivado para los módulos de recepción y publicación.
alter table public.inbox_items add column if not exists archived_at timestamptz;
alter table public.publications add column if not exists archived_at timestamptz;