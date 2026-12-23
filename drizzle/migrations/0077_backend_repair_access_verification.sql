-- Final access layer for the newly ported private back-office records only.
-- Existing source role policies stay intact; an approved institutional session is additionally required.
CREATE POLICY "Institutional session required for commission claims" ON public.university_commission_claims AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for commission history" ON public.university_commission_claim_events AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for accreditation" ON public.unipathway_accreditation_cases AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for accreditation history" ON public.unipathway_accreditation_events AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for curriculum reviews" ON public.unipathway_curriculum_reviews AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for curriculum units" ON public.unipathway_curriculum_units AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for fund programmes" ON public.unipathway_foundation_programmes AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for sponsorships" ON public.unipathway_foundation_sponsorships AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for scholarship cases" ON public.unipathway_foundation_scholarship_cases AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "Institutional session required for scholarship reviews" ON public.unipathway_foundation_case_reviews AS RESTRICTIVE FOR ALL TO authenticated
 USING ((select public.unipathway_institutional_access()) IS TRUE) WITH CHECK ((select public.unipathway_institutional_access()) IS TRUE);

-- Support the composite private request foreign key without changing any permission.
CREATE INDEX requests_learner_fk_idx ON january_planning.requests(centre,account,learner);

-- No user identity is supplied or assumed. These are installation checks, not account operations.
DO $verify$
DECLARE f text; t text; d text;
BEGIN
 FOREACH f IN ARRAY ARRAY[
 'public.january_planner(text,text,jsonb)',
 'public.january_tutor_search(text,integer,jsonb)',
 'public.january_tutor_notes(uuid,text)',
 'public.prepare_unipathway_account_invitation(text,text,text,uuid,jsonb)',
 'public.get_uni_payment_recovery(uuid,text)'] LOOP
  IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('service_role',f,'EXECUTE')
   OR NOT has_function_privilege('authenticated',f,'EXECUTE')
  THEN RAISE EXCEPTION 'Incorrect authenticated routine grant: %',f; END IF;
 END LOOP;
 FOREACH f IN ARRAY ARRAY[
 'public.complete_unipathway_account_invitation(uuid,uuid,boolean)',
 'public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean)',
 'public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)',
 'public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz)',
 'public.close_unipathway_unpaid_checkout(uuid,text,text,text,text)',
 'public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)'] LOOP
  IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE')
   OR NOT has_function_privilege('service_role',f,'EXECUTE')
  THEN RAISE EXCEPTION 'Incorrect service routine grant: %',f; END IF;
 END LOOP;
 FOREACH t IN ARRAY ARRAY['january_planning.learners','january_planning.requests','january_planning.notes'] LOOP
  IF has_table_privilege('anon',t,'SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated',t,'SELECT,INSERT,UPDATE,DELETE')
   OR has_table_privilege('service_role',t,'SELECT,INSERT,UPDATE,DELETE')
  THEN RAISE EXCEPTION 'Private planning table is exposed: %',t; END IF;
 END LOOP;
 FOREACH t IN ARRAY ARRAY['university_commission_claims','university_commission_claim_events','unipathway_accreditation_cases',
 'unipathway_accreditation_events','unipathway_curriculum_reviews','unipathway_curriculum_units',
 'unipathway_foundation_programmes','unipathway_foundation_sponsorships','unipathway_foundation_scholarship_cases','unipathway_foundation_case_reviews'] LOOP
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid=('public.'||t)::regclass)
   OR NOT EXISTS(SELECT 1 FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t AND p.permissive='RESTRICTIVE'
     AND p.qual LIKE '%unipathway_institutional_access%')
   OR has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE')
  THEN RAISE EXCEPTION 'Private back-office access check failed: %',t; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.unipathway_account_invitations'::regclass
   AND 'security_invoker=true'=ANY(reloptions))
 THEN RAISE EXCEPTION 'Invitation view must use invoker permissions'; END IF;
 SELECT pg_get_functiondef('public.complete_unipathway_account_invitation(uuid,uuid,boolean)'::regprocedure) INTO d;
 IF position('v.expires_at<=now()' in d)=0 OR position('Inviter is no longer authorised' in d)=0
 THEN RAISE EXCEPTION 'Completion expiry and inviter checks are missing'; END IF;
 IF EXISTS(SELECT 1 FROM pg_constraint c WHERE c.contype='f' AND c.confrelid='auth.users'::regclass
   AND c.conrelid IN ('public.unipathway_staff_invitations'::regclass,'public.university_commission_claims'::regclass,
   'public.university_commission_claim_events'::regclass,'public.unipathway_accreditation_cases'::regclass,
   'public.unipathway_accreditation_events'::regclass,'public.unipathway_curriculum_reviews'::regclass,
   'public.unipathway_curriculum_units'::regclass,'public.unipathway_foundation_programmes'::regclass,
   'public.unipathway_foundation_sponsorships'::regclass,'public.unipathway_foundation_scholarship_cases'::regclass,
   'public.unipathway_foundation_case_reviews'::regclass,'public.unipathway_stripe_receipts'::regclass,
   'public.unipathway_payment_attempts'::regclass,'public.action_items'::regclass))
 THEN RAISE EXCEPTION 'New auth.users foreign key found'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_curriculum_reviews'::regclass
   AND tgname='aa_school_draft_guard' AND tgenabled='O')
 THEN RAISE EXCEPTION 'Curriculum private draft guard is missing'; END IF;
END $verify$;