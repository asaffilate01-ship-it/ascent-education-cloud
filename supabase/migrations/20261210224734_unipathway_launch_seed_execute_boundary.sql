-- Additive tracked migration: generated filename from Supabase CLI 2.84.2
-- (prepare workflow 48665930732). This equivalent preserves existing service
-- access, including clean historical schemas where service has no direct grant.
-- On the inspected hosted project service access was already present.
-- No table data, function body, owner or trigger is rewritten.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $repair$
DECLARE seed pg_catalog.pg_proc; init pg_catalog.pg_proc; service_before boolean;
BEGIN
 SELECT * INTO seed FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.seed_unipathway_launch_gates(uuid)');
 IF NOT FOUND OR NOT seed.prosecdef OR seed.prokind<>'f' OR seed.prorettype<>'void'::regtype OR seed.provolatile<>'v'
 THEN RAISE EXCEPTION 'Expected internal readiness seed routine missing or changed'; END IF;
 SELECT * INTO init FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.initialise_unipathway_launch_gates()');
 IF NOT FOUND OR NOT init.prosecdef OR init.prorettype<>'trigger'::regtype OR init.proowner<>seed.proowner
 OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_trigger t WHERE t.tgfoid=init.oid AND t.tgrelid=pg_catalog.to_regclass('public.tenants') AND NOT t.tgisinternal AND t.tgenabled IN ('O','A') AND t.tgname='initialise_unipathway_launch_gates')
 THEN RAISE EXCEPTION 'Existing owned tenant-init trigger must be reviewed'; END IF;
 service_before:=pg_catalog.has_function_privilege('service_role',seed.oid,'EXECUTE');
 EXECUTE 'REVOKE EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) FROM PUBLIC,anon,authenticated';
 IF pg_catalog.has_function_privilege('anon',seed.oid,'EXECUTE')
 OR pg_catalog.has_function_privilege('authenticated',seed.oid,'EXECUTE')
 OR pg_catalog.has_function_privilege('service_role',seed.oid,'EXECUTE') IS DISTINCT FROM service_before
 THEN RAISE EXCEPTION 'Unexpected inherited seed privileges or service access change; manual review required'; END IF;
END $repair$;
COMMIT;
