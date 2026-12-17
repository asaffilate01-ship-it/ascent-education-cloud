-- Read-only inspection for an operator. All flags must be true before pilot review.
with identity_rpc as (
 select to_regprocedure('public.unipathway_institutional_access()') as id
), protected_tables as (
 select oid,relrowsecurity from pg_class where relnamespace='campus_access'::regnamespace and relkind in ('r','p')
), endpoints as (
 select oid,proname from pg_proc where pronamespace='public'::regnamespace and left(proname,7)='campus_'
)
select coalesce(has_function_privilege('authenticated',id,'execute') and not has_function_privilege('anon',id,'execute')
 and has_function_privilege('authenticated','unipathway_identity.session_approved()','execute')
 and exists(select from pg_proc where oid=id and not prosecdef and prorettype='boolean'::regtype),false) as identity_ready,
 (select count(*)=11 and bool_and(relrowsecurity and not has_table_privilege('anon',oid,'select,insert,update,delete,truncate')
 and not has_table_privilege('authenticated',oid,'select,insert,update,delete,truncate')) from protected_tables) as tables_restricted,
 (select count(*)=8 and count(distinct proname)=8 and bool_and(proname::text in ('campus_guest','campus_overview','campus_floor','campus_screen','campus_manage','campus_view_allowed','campus_control','campus_camera') and not has_function_privilege('anon',oid,'execute')) from endpoints) as endpoints_restricted,
 (select relrowsecurity and not has_table_privilege('anon',oid,'select,insert,update,delete,truncate,references,trigger')
 and not has_table_privilege('authenticated',oid,'insert,update,delete,truncate') and has_table_privilege('authenticated',oid,'select')
 from pg_class where oid='public.unipathway_cctv_cameras'::regclass) as camera_restricted,
 (select count(*)=1 and bool_and(writes_enabled is false and owner_reads_enabled is false) from unipathway_site_ops.gate) as gates_closed
from identity_rpc;
