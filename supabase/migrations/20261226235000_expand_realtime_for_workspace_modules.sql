do $$
declare t text;
begin
 foreach t in array array['inbox_items','assets','deliverables','deliverable_links','event_series','liturgical_celebrations','liturgical_sections','liturgical_seasons','reviews','production_templates','production_template_items','media_drop_links']
 loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
   execute format('alter publication supabase_realtime add table public.%I',t);
  end if;
 end loop;
end $$;
