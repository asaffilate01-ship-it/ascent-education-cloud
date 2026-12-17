-- Preserve the service and owner grants, existing policies, and authenticated reads.
revoke all privileges on table public.unipathway_cctv_cameras from public, anon;
revoke truncate on table public.unipathway_cctv_cameras from authenticated;
do $verify$
begin
 if has_table_privilege('anon','public.unipathway_cctv_cameras','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 or has_table_privilege('authenticated','public.unipathway_cctv_cameras','INSERT,UPDATE,DELETE,TRUNCATE')
 or not has_table_privilege('authenticated','public.unipathway_cctv_cameras','SELECT')
 or not exists(select 1 from pg_class where oid='public.unipathway_cctv_cameras'::regclass and relrowsecurity)
 then raise exception 'Unexpected camera grants or missing RLS'; end if;
end $verify$;
