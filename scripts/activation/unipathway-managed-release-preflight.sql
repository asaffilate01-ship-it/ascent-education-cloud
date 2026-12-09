-- Metadata-only preflight; never an installation command.
-- Run ONLY in confirmed Lovable UNIPATHWAY project 2c97a03a-f146-4ff5-a22b-3765cf2f538f.
-- A tenant slug match cannot authenticate the project or prove release readiness.
WITH expected(step,kind,object_name) AS (VALUES
 ('readiness-seed-grant','service_function','public.seed_unipathway_launch_gates(uuid)'),
 ('identity','private_table','unipathway_identity.approved_accounts'),
 ('identity','auth_function','public.unipathway_institutional_access()'),
 ('identity','auth_hook','unipathway_identity.institutional_token_hook(jsonb)'),
 ('identity-overlay','marker','institutional_mfa_overlay'),
 ('employer-privacy','rls_table','public.unipathway_employer_applications'),
 ('employer-privacy','auth_function','public.get_uni_employer_privacy_release(uuid,text)'),
 ('employer-privacy','marker','employer_withdrawal_exclusion'),
 ('stripe-ledger','private_table','public.unipathway_stripe_receipts'),
 ('stripe-ledger','service_function','public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean)'),
 ('payment-attempts','private_table','public.unipathway_payment_attempts'),
 ('payment-attempts','service_function','public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)'),
 ('payment-attempts','service_function','public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)'),
 ('payment-recovery','auth_function','public.get_uni_payment_recovery(uuid,text)'),
 ('multi-rail','rls_table','public.education_orders'),
 ('multi-rail','rls_table','public.education_payment_allocations'),
 ('multi-rail','rls_table','public.education_payment_transactions'),
 ('multi-rail','rls_table','public.payment_reconciliation_events'),
 ('agent-ledger','rls_table','public.centre_fee_settlements'),
 ('agent-ledger','rls_table','public.centre_fee_commission_lines'),
 ('agent-ledger','service_function','public.accrue_centre_fee_commission(uuid)'),
 ('agent-network','private_table','uni_agent_network.gates'),
 ('agent-network','private_table','uni_agent_network.referrals'),
 ('agent-network','auth_function','public.get_uni_agent_network(uuid,text)'),
 ('agent-governance','private_table','uni_agent_network.finance_gates'),
 ('agent-governance','private_table','uni_agent_network.subagent_links'),
 ('agent-governance','service_function','public.reconcile_uni_agent_tuition_receipt(uuid,uuid,text,text)'),
 ('agent-statements','private_table','uni_agent_network.statement_gates'),
 ('agent-statements','auth_function','public.get_uni_agent_commission_statement(uuid,text,date)'),
 ('stemcoach','private_table','public.stemcoach_centre_links'),
 ('stemcoach','auth_function','public.get_my_stemcoach_centre_link()'),
 ('whatsapp','private_table','uni_whatsapp_inbox.gates'),
 ('whatsapp','private_table','uni_whatsapp_inbox.events'),
 ('whatsapp','auth_function','public.get_uni_whatsapp_inbox(uuid,text)'),
 ('whatsapp','service_function','public.ingest_uni_whatsapp_events(uuid,text,jsonb)'),
 ('public-jobs','private_table','uni_public_jobs.posts'),
 ('public-jobs','private_table','uni_public_jobs.gates'),
 ('public-jobs','public_function','public.get_uni_public_vacancies()'),
 ('public-jobs','auth_function','public.get_uni_public_vacancy_review(uuid)'),
 ('workforce','private_table','uni_workforce.projects'),
 ('workforce','private_table','uni_workforce.events'),
 ('workforce','auth_function','public.get_uni_workforce_projects(uuid,text)')
), checks AS (
 SELECT e.step,e.object_name,
 CASE WHEN c.oid IS NULL THEN 'missing'
 WHEN c.relkind NOT IN ('r','p') OR NOT c.relrowsecurity THEN 'review_required'
 WHEN e.kind='private_table' AND (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) THEN 'review_required'
 ELSE 'present_metadata_only' END AS status
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(CASE WHEN e.kind IN ('private_table','rls_table') THEN e.object_name END)
 WHERE e.kind IN ('private_table','rls_table')
 UNION ALL
 SELECT e.step,e.object_name,
 CASE WHEN p.oid IS NULL THEN 'missing'
 WHEN e.kind='auth_function' AND (NOT has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 WHEN e.kind='service_function' AND (NOT has_function_privilege('service_role',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 WHEN e.kind='auth_hook' AND (NOT has_function_privilege('supabase_auth_admin',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 WHEN e.kind='public_function' AND (NOT has_function_privilege('authenticated',p.oid,'EXECUTE') OR NOT has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 ELSE 'present_metadata_only' END
 FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(CASE WHEN e.kind IN ('auth_function','service_function','auth_hook','public_function') THEN e.object_name END)
 WHERE e.kind IN ('auth_function','service_function','auth_hook','public_function')
 UNION ALL
 SELECT e.step,e.object_name,
 CASE WHEN e.object_name='institutional_mfa_overlay' AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname IN ('public','storage') AND policyname='unipathway_approved_mfa_session' AND permissive='RESTRICTIVE') THEN 'present_metadata_only'
 WHEN e.object_name='employer_withdrawal_exclusion' AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='unipathway_employer_applications' AND policyname LIKE 'Verified employers read%' AND position('withdrawn' IN qual)>0) THEN 'present_metadata_only'
 ELSE 'missing' END
 FROM expected e WHERE e.kind='marker'
)
SELECT jsonb_build_object('version','unipathway-managed-release-v2','checked_at',statement_timestamp(),'tenant_slug_count',(SELECT count(*)::int FROM public.tenants WHERE slug='unipathway'),'checks',coalesce(jsonb_agg(to_jsonb(checks) ORDER BY step,object_name),'[]'::jsonb)) AS report FROM checks;
