-- PNSD Media Hub · seguridad, RLS, auditoría e índices
-- Las funciones definer quedan en un esquema privado sin exposición a anon.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.has_perm(p text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles pr
    join public.user_role_assignments a on a.profile_id = pr.id
    join public.role_permissions rp on rp.role_id = a.role_id
    where pr.user_id = (select auth.uid())
      and pr.status = 'activo'
      and rp.permission_code = p
  );
$$;

create or replace function private.is_member()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where user_id = (select auth.uid()) and status = 'activo'
  );
$$;

revoke all on function private.has_perm(text) from public, anon;
revoke all on function private.is_member() from public, anon;
grant execute on function private.has_perm(text) to authenticated;
grant execute on function private.is_member() to authenticated;

create or replace function public.has_perm(p text)
returns boolean
language sql stable security invoker
set search_path = ''
as $$ select private.has_perm(p) $$;

create or replace function public.is_member()
returns boolean
language sql stable security invoker
set search_path = ''
as $$ select private.is_member() $$;

revoke all on function public.has_perm(text) from public, anon;
revoke all on function public.is_member() from public, anon;
grant execute on function public.has_perm(text) to authenticated;
grant execute on function public.is_member() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'organizations','event_series','liturgical_rules','liturgical_exceptions',
    'production_templates','production_template_items','task_assignments','reviews',
    'inbox_items','inbox_extractions','publications','notifications',
    'notification_preferences','notification_delivery_logs','integrations',
    'system_settings','activity_logs','deleted_records','bulk_operations','media_drop_links'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  end loop;
end $$;

create policy organizations_member_read on public.organizations for select to authenticated using (private.is_member());
create policy organizations_admin_insert on public.organizations for insert to authenticated with check (private.has_perm('sistema.administrar'));
create policy organizations_admin_update on public.organizations for update to authenticated using (private.has_perm('sistema.administrar')) with check (private.has_perm('sistema.administrar'));
create policy organizations_admin_delete on public.organizations for delete to authenticated using (private.has_perm('sistema.administrar'));

create policy event_series_member_read on public.event_series for select to authenticated using (private.is_member());
create policy event_series_admin_insert on public.event_series for insert to authenticated with check (private.has_perm('calendario.administrar'));
create policy event_series_admin_update on public.event_series for update to authenticated using (private.has_perm('calendario.administrar')) with check (private.has_perm('calendario.administrar'));
create policy event_series_admin_delete on public.event_series for delete to authenticated using (private.has_perm('calendario.administrar'));

create policy liturgical_rules_member_read on public.liturgical_rules for select to authenticated using (private.is_member());
create policy liturgical_rules_admin_insert on public.liturgical_rules for insert to authenticated with check (private.has_perm('calendario.administrar'));
create policy liturgical_rules_admin_update on public.liturgical_rules for update to authenticated using (private.has_perm('calendario.administrar')) with check (private.has_perm('calendario.administrar'));
create policy liturgical_rules_admin_delete on public.liturgical_rules for delete to authenticated using (private.has_perm('calendario.administrar'));

create policy liturgical_exceptions_member_read on public.liturgical_exceptions for select to authenticated using (private.is_member());
create policy liturgical_exceptions_admin_insert on public.liturgical_exceptions for insert to authenticated with check (private.has_perm('calendario.administrar'));
create policy liturgical_exceptions_admin_update on public.liturgical_exceptions for update to authenticated using (private.has_perm('calendario.administrar')) with check (private.has_perm('calendario.administrar'));
create policy liturgical_exceptions_admin_delete on public.liturgical_exceptions for delete to authenticated using (private.has_perm('calendario.administrar'));

create policy production_templates_member_read on public.production_templates for select to authenticated using (private.is_member());
create policy production_templates_admin_insert on public.production_templates for insert to authenticated with check (private.has_perm('producciones.administrar'));
create policy production_templates_admin_update on public.production_templates for update to authenticated using (private.has_perm('producciones.administrar')) with check (private.has_perm('producciones.administrar'));
create policy production_templates_admin_delete on public.production_templates for delete to authenticated using (private.has_perm('producciones.administrar'));

create policy production_template_items_member_read on public.production_template_items for select to authenticated using (private.is_member());
create policy production_template_items_admin_insert on public.production_template_items for insert to authenticated with check (private.has_perm('producciones.administrar'));
create policy production_template_items_admin_update on public.production_template_items for update to authenticated using (private.has_perm('producciones.administrar')) with check (private.has_perm('producciones.administrar'));
create policy production_template_items_admin_delete on public.production_template_items for delete to authenticated using (private.has_perm('producciones.administrar'));

create policy task_assignments_member_read on public.task_assignments for select to authenticated using (private.is_member());
create policy task_assignments_admin_insert on public.task_assignments for insert to authenticated with check (private.has_perm('operacion.administrar'));
create policy task_assignments_admin_update on public.task_assignments for update to authenticated using (private.has_perm('operacion.administrar')) with check (private.has_perm('operacion.administrar'));
create policy task_assignments_admin_delete on public.task_assignments for delete to authenticated using (private.has_perm('operacion.administrar'));

create policy reviews_member_read on public.reviews for select to authenticated using (private.is_member());
create policy reviews_admin_insert on public.reviews for insert to authenticated with check (private.has_perm('operacion.administrar'));
create policy reviews_admin_update on public.reviews for update to authenticated using (private.has_perm('operacion.administrar')) with check (private.has_perm('operacion.administrar'));
create policy reviews_admin_delete on public.reviews for delete to authenticated using (private.has_perm('operacion.administrar'));

create policy inbox_member_read on public.inbox_items for select to authenticated using (private.is_member());
create policy inbox_member_insert on public.inbox_items for insert to authenticated with check (private.is_member());
create policy inbox_admin_update on public.inbox_items for update to authenticated using (private.has_perm('inbox.administrar')) with check (private.has_perm('inbox.administrar'));
create policy inbox_admin_delete on public.inbox_items for delete to authenticated using (private.has_perm('inbox.administrar'));

create policy inbox_extractions_member_read on public.inbox_extractions for select to authenticated using (private.is_member());
create policy inbox_extractions_admin_insert on public.inbox_extractions for insert to authenticated with check (private.has_perm('inbox.administrar'));
create policy inbox_extractions_admin_update on public.inbox_extractions for update to authenticated using (private.has_perm('inbox.administrar')) with check (private.has_perm('inbox.administrar'));
create policy inbox_extractions_admin_delete on public.inbox_extractions for delete to authenticated using (private.has_perm('inbox.administrar'));

create policy publications_member_read on public.publications for select to authenticated using (private.is_member());
create policy publications_admin_insert on public.publications for insert to authenticated with check (private.has_perm('publicaciones.administrar'));
create policy publications_admin_update on public.publications for update to authenticated using (private.has_perm('publicaciones.administrar')) with check (private.has_perm('publicaciones.administrar'));
create policy publications_admin_delete on public.publications for delete to authenticated using (private.has_perm('publicaciones.administrar'));

create policy notifications_owner_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_owner_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_admin_insert on public.notifications for insert to authenticated with check (private.has_perm('notificaciones.administrar'));
create policy notifications_admin_delete on public.notifications for delete to authenticated using (private.has_perm('notificaciones.administrar'));

create policy notification_preferences_owner_all on public.notification_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy notification_delivery_logs_admin_read on public.notification_delivery_logs for select to authenticated using (private.has_perm('notificaciones.administrar'));
create policy notification_delivery_logs_admin_insert on public.notification_delivery_logs for insert to authenticated with check (private.has_perm('notificaciones.administrar'));
create policy notification_delivery_logs_admin_update on public.notification_delivery_logs for update to authenticated using (private.has_perm('notificaciones.administrar')) with check (private.has_perm('notificaciones.administrar'));

create policy integrations_admin_read on public.integrations for select to authenticated using (private.has_perm('integraciones.administrar'));
create policy integrations_admin_insert on public.integrations for insert to authenticated with check (private.has_perm('integraciones.administrar'));
create policy integrations_admin_update on public.integrations for update to authenticated using (private.has_perm('integraciones.administrar')) with check (private.has_perm('integraciones.administrar'));
create policy integrations_admin_delete on public.integrations for delete to authenticated using (private.has_perm('integraciones.administrar'));

create policy system_settings_member_read on public.system_settings for select to authenticated using (private.is_member());
create policy system_settings_admin_insert on public.system_settings for insert to authenticated with check (private.has_perm('sistema.administrar'));
create policy system_settings_admin_update on public.system_settings for update to authenticated using (private.has_perm('sistema.administrar')) with check (private.has_perm('sistema.administrar'));
create policy system_settings_admin_delete on public.system_settings for delete to authenticated using (private.has_perm('sistema.administrar'));

create policy activity_logs_admin_read on public.activity_logs for select to authenticated using (private.has_perm('auditoria.ver'));

create policy deleted_records_admin_read on public.deleted_records for select to authenticated using (private.has_perm('sistema.administrar'));
create policy deleted_records_admin_insert on public.deleted_records for insert to authenticated with check (private.has_perm('sistema.administrar'));
create policy deleted_records_admin_update on public.deleted_records for update to authenticated using (private.has_perm('sistema.administrar')) with check (private.has_perm('sistema.administrar'));
create policy deleted_records_admin_delete on public.deleted_records for delete to authenticated using (private.has_perm('sistema.administrar'));

create policy bulk_operations_admin_all on public.bulk_operations for all to authenticated using (private.has_perm('sistema.administrar')) with check (private.has_perm('sistema.administrar'));
create policy media_drop_admin_all on public.media_drop_links for all to authenticated using (private.has_perm('operacion.administrar')) with check (private.has_perm('operacion.administrar'));

create index if not exists events_start_date_idx on public.events(start_date);
create index if not exists events_status_idx on public.events(status);
create index if not exists events_chapel_id_idx on public.events(chapel_id);
create index if not exists events_pastoral_id_idx on public.events(pastoral_id);
create index if not exists events_series_id_idx on public.events(series_id);
create index if not exists productions_event_id_idx on public.productions(event_id);
create index if not exists productions_campaign_id_idx on public.productions(campaign_id);
create index if not exists productions_owner_id_idx on public.productions(owner_id);
create index if not exists tasks_production_id_idx on public.tasks(production_id);
create index if not exists tasks_owner_id_idx on public.tasks(owner_id);
create index if not exists tasks_event_id_idx on public.tasks(event_id);
create index if not exists tasks_due_date_idx on public.tasks(due_date);
create index if not exists deliverables_production_id_idx on public.deliverables(production_id);
create index if not exists deliverables_owner_id_idx on public.deliverables(owner_id);
create index if not exists deliverable_links_deliverable_id_idx on public.deliverable_links(deliverable_id);
create index if not exists campaigns_owner_id_idx on public.campaigns(owner_id);
create index if not exists user_contacts_profile_id_idx on public.user_contacts(profile_id);
create index if not exists user_communities_profile_id_idx on public.user_communities(profile_id);
create index if not exists user_communities_chapel_id_idx on public.user_communities(chapel_id);
create index if not exists user_communities_pastoral_id_idx on public.user_communities(pastoral_id);
create index if not exists user_role_assignments_role_id_idx on public.user_role_assignments(role_id);
create index if not exists role_permissions_permission_code_idx on public.role_permissions(permission_code);
create index if not exists task_assignments_profile_id_idx on public.task_assignments(profile_id);
create index if not exists reviews_reviewer_id_idx on public.reviews(reviewer_id);
create index if not exists reviews_deliverable_id_idx on public.reviews(deliverable_id);
create index if not exists inbox_items_created_at_idx on public.inbox_items(created_at desc);
create index if not exists inbox_items_status_idx on public.inbox_items(status);
create index if not exists inbox_extractions_item_id_idx on public.inbox_extractions(inbox_item_id);
create index if not exists publications_scheduled_at_idx on public.publications(scheduled_at);
create index if not exists publications_owner_id_idx on public.publications(owner_id);
create index if not exists notifications_user_unread_idx on public.notifications(user_id,created_at desc) where read_at is null;
create index if not exists notification_logs_notification_id_idx on public.notification_delivery_logs(notification_id);
create index if not exists activity_logs_entity_idx on public.activity_logs(entity,entity_id,at desc);
create index if not exists deleted_records_entity_idx on public.deleted_records(entity,deleted_at desc);
create index if not exists media_drop_links_event_id_idx on public.media_drop_links(event_id);

create or replace function public.log_media_hub_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  row_id text;
  change_action text;
begin
  if tg_op = 'INSERT' then
    new_row := to_jsonb(new);
    row_id := new_row ->> 'id';
    change_action := 'CREATE';
  elsif tg_op = 'UPDATE' then
    old_row := to_jsonb(old);
    new_row := to_jsonb(new);
    row_id := coalesce(new_row ->> 'id',old_row ->> 'id');
    change_action := 'UPDATE';
  else
    old_row := to_jsonb(old);
    row_id := old_row ->> 'id';
    change_action := 'DELETE';
  end if;
  insert into public.activity_logs(actor,entity,entity_id,action,before_data,after_data)
  values (auth.uid(),tg_table_name,row_id,change_action,old_row,new_row);
  return coalesce(new,old);
end;
$$;

revoke execute on function public.log_media_hub_change() from public,anon,authenticated;

drop trigger if exists audit_events on public.events;
create trigger audit_events after insert or update or delete on public.events for each row execute function public.log_media_hub_change();
drop trigger if exists audit_campaigns on public.campaigns;
create trigger audit_campaigns after insert or update or delete on public.campaigns for each row execute function public.log_media_hub_change();
drop trigger if exists audit_productions on public.productions;
create trigger audit_productions after insert or update or delete on public.productions for each row execute function public.log_media_hub_change();
drop trigger if exists audit_tasks on public.tasks;
create trigger audit_tasks after insert or update or delete on public.tasks for each row execute function public.log_media_hub_change();
drop trigger if exists audit_deliverables on public.deliverables;
create trigger audit_deliverables after insert or update or delete on public.deliverables for each row execute function public.log_media_hub_change();
drop trigger if exists audit_requests on public.requests;
create trigger audit_requests after insert or update or delete on public.requests for each row execute function public.log_media_hub_change();
