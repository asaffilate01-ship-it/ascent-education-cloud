-- Managed forward specification only; do not execute via raw hosted SQL.
-- Exact hosted discrepancy: anon has EXECUTE on the internal void seed helper.
-- Preserve its existing service/owner access and installed tenant-init trigger.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $preflight$
DECLARE seed pg_catalog.pg_proc; init pg_catalog.pg_proc;
BEGIN
 SELECT * INTO seed FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.seed_unipathway_launch_gates(uuid)');
 IF NOT FOUND OR NOT seed.prosecdef OR seed.prokind<>'f' OR seed.prorettype<>'void'::regtype OR seed.provolatile<>'v'
 THEN RAISE EXCEPTION 'Expected internal readiness seed routine missing or changed'; END IF;
 SELECT * INTO init FROM pg_catalog.pg_proc WHERE oid=pg_catalog.to_regprocedure('public.initialise_unipathway_launch_gates()');
 IF NOT FOUND OR NOT init.prosecdef OR init.prorettype<>'trigger'::regtype OR init.proowner<>seed.proowner
 OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_trigger t WHERE t.tgfoid=init.oid AND t.tgrelid=pg_catalog.to_regclass('public.tenants') AND NOT t.tgisinternal AND t.tgenabled IN ('O','A') AND t.tgname='initialise_unipathway_launch_gates')
 THEN RAISE EXCEPTION 'Existing owned tenant-init trigger must be reviewed'; END IF;
 IF NOT pg_catalog.has_function_privilege('service_role',seed.oid,'EXECUTE')
 THEN RAISE EXCEPTION 'Expected existing service access requires manual reconciliation'; END IF;
END $preflight$;
-- PUBLIC revocation alone does not remove an explicit grant to anon.
-- Neither readiness data nor the function body is changed.
REVOKE EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) FROM PUBLIC,anon,authenticated;
DO $verify$
DECLARE seed_oid oid:=pg_catalog.to_regprocedure('public.seed_unipathway_launch_gates(uuid)');
BEGIN
 IF pg_catalog.has_function_privilege('anon',seed_oid,'EXECUTE')
 OR pg_catalog.has_function_privilege('authenticated',seed_oid,'EXECUTE')
 OR NOT pg_catalog.has_function_privilege('service_role',seed_oid,'EXECUTE')
 THEN RAISE EXCEPTION 'Unexpected inherited seed privileges; manual review required'; END IF;
END $verify$;
COMMIT;
