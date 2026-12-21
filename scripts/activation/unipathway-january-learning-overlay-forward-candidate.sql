-- REVIEW CANDIDATE ONLY — not an applied or tracked migration.
-- Narrow January learning overlay, not the platform-wide institutional overlay.
-- Requires separate approval, backup, and rehearsal using the confirmed hosted schema.
-- Does not replace existing tenant and role policies or enable any release gate.
BEGIN;
DO $preflight$
DECLARE x text;
BEGIN
 IF to_regprocedure('unipathway_identity.session_approved()') IS NULL THEN
  RAISE EXCEPTION 'Institutional session verification required';
 END IF;
 IF NOT has_function_privilege('authenticated','unipathway_identity.session_approved()','EXECUTE') THEN
  RAISE EXCEPTION 'Institutional session verification unavailable to authenticated role';
 END IF;
 FOREACH x IN ARRAY ARRAY['unipathway_lessons','unipathway_lesson_revisions','unipathway_lesson_progress'] LOOP
  IF NOT EXISTS (
   SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND c.relname=x AND c.relkind IN ('r','p') AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'Existing RLS required on %',x; END IF;
  -- Fail closed on any collision. The operator must reconcile the existing
  -- policy instead of replacing it or claiming a full institutional overlay.
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=x AND policyname='unipathway_approved_mfa_session') THEN
   RAISE EXCEPTION 'Existing policy on %: reconcile before applying',x;
  END IF;
 END LOOP;
 IF to_regclass('unipathway_january_pack.gates') IS NULL THEN
  RAISE EXCEPTION 'January review foundation required';
 END IF;
 IF EXISTS (SELECT 1 FROM unipathway_january_pack.gates WHERE enabled) THEN
  RAISE EXCEPTION 'All January publication gates must remain disabled';
 END IF;
 FOREACH x IN ARRAY ARRAY['unipathway_lessons','unipathway_lesson_revisions','unipathway_lesson_progress'] LOOP
  EXECUTE format('CREATE POLICY unipathway_approved_mfa_session ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT unipathway_identity.session_approved())) WITH CHECK ((SELECT unipathway_identity.session_approved()))',x);
 END LOOP;
END;
$preflight$;
COMMIT;
-- Next separately run the existing January pack session-forward candidate
-- after confirming these three restrictive policies and enabled triggers.
-- Do not enable a publication gate or provision genuine staff.
