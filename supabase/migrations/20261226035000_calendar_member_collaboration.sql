-- Let all active PNSD Media Hub members collaborate on parish and liturgical calendar entries.
-- Membership is validated centrally through private.is_member().

drop policy if exists events_member_read on public.events;
drop policy if exists events_member_insert on public.events;
drop policy if exists events_member_update on public.events;

create policy events_member_read on public.events
  for select to authenticated
  using (private.is_member());

create policy events_member_insert on public.events
  for insert to authenticated
  with check (private.is_member());

create policy events_member_update on public.events
  for update to authenticated
  using (private.is_member())
  with check (private.is_member());

-- Keep existing administrator control while allowing active members to add sections.
drop policy if exists liturgical_sections_member_insert on public.liturgical_sections;
create policy liturgical_sections_member_insert on public.liturgical_sections
  for insert to authenticated
  with check (private.is_member());

-- Active members may create and update celebrations.
-- Deletion remains restricted to calendar administrators.
drop policy if exists liturgical_celebrations_admin_write on public.liturgical_celebrations;
drop policy if exists liturgical_celebrations_member_insert on public.liturgical_celebrations;
drop policy if exists liturgical_celebrations_member_update on public.liturgical_celebrations;

create policy liturgical_celebrations_member_insert on public.liturgical_celebrations
  for insert to authenticated
  with check (private.is_member());

create policy liturgical_celebrations_member_update on public.liturgical_celebrations
  for update to authenticated
  using (private.is_member())
  with check (private.is_member());

create policy liturgical_celebrations_admin_delete on public.liturgical_celebrations
  for delete to authenticated
  using (private.has_perm('calendario.administrar'));
