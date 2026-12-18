-- Run as the application table owner. No row or policy changes.
-- Managed platform owners may require a separate default-privilege change.
do $repair$
declare t record;
begin
  for t in select c.oid,c.relname from pg_class c
    where c.relnamespace='public'::regnamespace and c.relkind in ('r','p')
      and (has_table_privilege('anon',c.oid,'TRUNCATE')
        or has_table_privilege('authenticated',c.oid,'TRUNCATE'))
    order by c.oid
  loop
    execute format('revoke truncate on table public.%I from public, anon, authenticated',t.relname);
    if has_table_privilege('anon',t.oid,'TRUNCATE')
       or has_table_privilege('authenticated',t.oid,'TRUNCATE')
    then raise exception 'Inherited or owner privilege still present on %',t.relname;
    end if;
  end loop;
  alter default privileges in schema public revoke truncate on tables from public, anon, authenticated;
end $repair$;
