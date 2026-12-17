-- Run once after review as the schema owner. Replace the placeholder with the active centre UUID.
-- Provision three NEW dedicated logins externally. Never put credentials in this script.
do $bind$
declare
  centre uuid := 'REPLACE_CENTRE_UUID';
  account name;
begin
  if not exists(select 1 from public.tenants where id=centre and status::text='active')
    then raise exception 'Active campus required'; end if;
  foreach account in array array['jhelum_monitor','jhelum_radius','jhelum_media'] loop
    if not exists (
      select 1 from pg_roles r where r.rolname=account and r.rolcanlogin
      and not (r.rolsuper or r.rolcreaterole or r.rolcreatedb or r.rolreplication or r.rolbypassrls)
      and not exists(select 1 from pg_auth_members m where r.oid in (m.member,m.roleid))
      and not has_schema_privilege(r.oid,'campus_access','USAGE')
    ) then raise exception 'Expected fresh isolated login %',account; end if;
    insert into campus_access.connectors(login,tenant) values(account,centre);
    execute format('grant usage on schema campus_access to %I',account);
  end loop;
  grant execute on function campus_access.report(text,text) to jhelum_monitor;
  grant execute on function campus_access.admit(text,text,text),campus_access.stop_lease(uuid,text) to jhelum_radius;
  grant execute on function campus_access.may_stream(uuid,uuid,text,text) to jhelum_media;
end $bind$;
