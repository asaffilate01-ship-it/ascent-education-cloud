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
 ('workforce','auth_function','public.get_uni_workforce_projects(uuid,text)'),
 ('franchise-foundation','franchise_append_table','public.uni_franchise_plans'),
 ('franchise-foundation','franchise_append_table','public.uni_franchise_evidence'),
 ('franchise-foundation','franchise_append_table','public.uni_franchise_reviews'),
 ('franchise-foundation','franchise_append_table','public.uni_franchise_monthly_returns'),
 ('franchise-foundation','franchise_append_table','public.uni_franchise_return_reviews'),
 ('franchise-foundation','franchise_append_table','public.uni_franchise_commercial_records'),
 ('franchise-foundation','franchise_private_function','unipathway_franchise_private.is_hq()'),
 ('franchise-foundation','franchise_private_function','unipathway_franchise_private.is_centre_director(uuid)'),
 ('franchise-access','franchise_mfa_table','public.uni_franchise_plans'),
 ('franchise-access','franchise_mfa_table','public.uni_franchise_evidence'),
 ('franchise-access','franchise_mfa_table','public.uni_franchise_reviews'),
 ('franchise-access','franchise_mfa_table','public.uni_franchise_monthly_returns'),
 ('franchise-access','franchise_mfa_table','public.uni_franchise_return_reviews'),
 ('franchise-access','franchise_mfa_table','public.uni_franchise_commercial_records'),
 ('franchise-receipts','franchise_private_function','unipathway_franchise_private.receipt_review(uuid,date)'),
 ('franchise-receipts','franchise_invoker_function','public.get_uni_franchise_receipt_review(uuid,date)'),
 ('franchise-services','franchise_read_mfa_table','public.uni_franchise_service_requests'),
 ('franchise-services','franchise_read_mfa_table','public.uni_franchise_service_reviews'),
 ('franchise-services','franchise_private_function','unipathway_franchise_private.service_programmes(uuid,uuid)'),
 ('franchise-services','franchise_private_function','unipathway_franchise_private.submit_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text)'),
 ('franchise-services','franchise_private_function','unipathway_franchise_private.review_service_request(uuid,uuid,uuid,text,bigint,text)'),
 ('franchise-services','franchise_invoker_function','public.get_uni_franchise_service_programmes(uuid,uuid)'),
 ('franchise-services','franchise_invoker_function','public.submit_uni_franchise_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text)'),
 ('franchise-services','franchise_invoker_function','public.review_uni_franchise_service_request(uuid,uuid,uuid,text,bigint,text)'),
 ('franchise-delivery','franchise_append_mfa_table','public.uni_franchise_service_acceptances'),
 ('franchise-delivery','franchise_append_mfa_table','public.uni_franchise_service_deliveries'),
 ('franchise-delivery','franchise_append_mfa_table','public.uni_franchise_delivery_reviews'),
 ('campaign-drafts','franchise_append_mfa_table','public.uni_campaign_drafts'),
 ('campaign-drafts','franchise_append_mfa_table','public.uni_campaign_reviews'),
 ('campaign-drafts','franchise_private_function','uni_campaign_private.has_centre_role(uuid,text)'),
 ('franchise-evidence-vault','private_table','unipathway_franchise_private.document_gates'),
 ('franchise-evidence-vault','franchise_append_mfa_table','public.uni_franchise_documents'),
 ('franchise-evidence-vault','franchise_append_mfa_table','public.uni_franchise_document_submissions'),
 ('franchise-evidence-vault','franchise_append_mfa_table','public.uni_franchise_document_reviews'),
 ('franchise-evidence-vault','franchise_append_mfa_table','public.uni_franchise_document_withdrawals'),
 ('franchise-evidence-vault','franchise_read_mfa_table','public.uni_franchise_document_scans'),
 ('franchise-evidence-vault','franchise_private_function','unipathway_franchise_private.document_gate(uuid)'),
 ('franchise-evidence-vault','franchise_private_function','unipathway_franchise_private.document_scope(uuid,uuid,uuid)'),
 ('franchise-evidence-vault','franchise_private_function','unipathway_franchise_private.document_uploadable(text)'),
 ('franchise-evidence-vault','franchise_private_function','unipathway_franchise_private.document_stored(uuid,uuid,uuid)'),
 ('franchise-evidence-vault','franchise_private_function','unipathway_franchise_private.document_clean(uuid,uuid,uuid)'),
 ('franchise-evidence-vault','franchise_private_function','unipathway_franchise_private.document_downloadable(text)'),
 ('franchise-evidence-vault','franchise_invoker_function','unipathway_franchise_private.document_current_plan(uuid,uuid)'),
 ('franchise-evidence-vault','franchise_invoker_function','public.get_uni_franchise_document_gate(uuid)'),
 ('franchise-evidence-vault','marker','franchise_vault_storage_boundary'),
 ('franchise-evidence-vault','marker','franchise_vault_reservation_trigger'),
 ('franchise-scanner','scanner_private_function','unipathway_franchise_private.scan_queue(uuid,integer)'),
 ('franchise-scanner','scanner_private_function','unipathway_franchise_private.record_scan(uuid,uuid,uuid,uuid,text,text,text,text)'),
 ('franchise-scanner','scanner_invoker_function','public.get_uni_franchise_scan_queue(uuid,integer)'),
 ('franchise-scanner','scanner_invoker_function','public.record_uni_franchise_scan(uuid,uuid,uuid,uuid,text,text,text,text)'),
 ('franchise-scanner','marker','franchise_scan_attestation_boundary'),
 ('january-pack-review','private_table','unipathway_january_pack.targets'),
 ('january-pack-review','private_table','unipathway_january_pack.gates'),
 ('january-pack-review','private_table','unipathway_january_pack.reviews'),
 ('january-pack-review','private_table','unipathway_january_pack.module_approvals'),
 ('january-pack-review','review_private_function','unipathway_january_pack.readiness(uuid,uuid)'),
 ('january-pack-review','review_private_function','unipathway_january_pack.publish(uuid,uuid,uuid,integer,text)'),
 ('january-pack-review','review_invoker_function','public.get_unipathway_january_pack_review(uuid,uuid)'),
 ('january-pack-review','review_invoker_function','public.publish_unipathway_january_pack(uuid,uuid,uuid,integer,text)'),
 ('january-pack-review','marker','january_pack_revision_boundary'),
 ('january-pack-review','marker','january_pack_approved_session_boundary'),
 ('private-community','private_table','unipathway_community.gates'),
 ('private-community','private_table','unipathway_community.moderation'),
 ('private-community','private_table','public.forum_threads'),
 ('private-community','private_table','public.forum_replies'),
 ('private-community','review_private_function','unipathway_community.read_space(uuid,text,uuid,uuid)'),
 ('private-community','review_private_function','unipathway_community.act(uuid,text,uuid,text,uuid,uuid,text,text)'),
 ('private-community','review_invoker_function','public.get_uni_community_space(uuid,text,uuid,uuid)'),
 ('private-community','review_invoker_function','public.act_uni_community_space(uuid,text,uuid,text,uuid,uuid,text,text)'),
 ('private-community','marker','private_community_scope_boundary')
), checks AS (
 SELECT e.step,e.object_name,
 CASE WHEN c.oid IS NULL THEN 'missing'
 WHEN c.relkind NOT IN ('r','p') OR NOT c.relrowsecurity THEN 'review_required'
 WHEN e.kind IN ('franchise_append_table','franchise_append_mfa_table') AND (has_table_privilege('authenticated',c.oid,'INSERT') OR EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attname IN ('id','created_by','created_at','reviewed_by','reviewed_at','charge_minor','royalty_minor','agent_minor','physical_eligible_minor','online_eligible_minor','object_path','scanned_at') AND has_column_privilege('authenticated',c.oid,a.attnum,'INSERT')) OR NOT has_table_privilege('authenticated',c.oid,'SELECT') OR NOT has_any_column_privilege('authenticated',c.oid,'INSERT') OR has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege('authenticated',c.oid,'UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege('authenticated',c.oid,'UPDATE,REFERENCES')) THEN 'review_required'
 WHEN e.kind='franchise_read_mfa_table' AND (NOT has_table_privilege('authenticated',c.oid,'SELECT') OR has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege('authenticated',c.oid,'INSERT,UPDATE,REFERENCES')) THEN 'review_required'
 WHEN e.kind IN ('franchise_mfa_table','franchise_read_mfa_table','franchise_append_mfa_table') AND NOT EXISTS(SELECT 1 FROM pg_policies pol JOIN pg_namespace n ON n.nspname=pol.schemaname WHERE n.oid=c.relnamespace AND pol.tablename=c.relname AND pol.policyname='unipathway_approved_mfa_session' AND pol.permissive='RESTRICTIVE' AND pol.cmd='ALL' AND 'authenticated'=ANY(pol.roles) AND position('unipathway_identity.session_approved' IN pol.qual)>0 AND position('unipathway_identity.session_approved' IN pol.with_check)>0) THEN 'review_required'
 WHEN e.kind='private_table' AND (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_any_column_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,REFERENCES')) THEN 'review_required'
 ELSE 'present_metadata_only' END AS status
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(CASE WHEN e.kind IN ('private_table','rls_table','franchise_append_table','franchise_mfa_table','franchise_read_mfa_table','franchise_append_mfa_table') THEN e.object_name END)
 WHERE e.kind IN ('private_table','rls_table','franchise_append_table','franchise_mfa_table','franchise_read_mfa_table','franchise_append_mfa_table')
 UNION ALL
 SELECT e.step,e.object_name,
 CASE WHEN p.oid IS NULL THEN 'missing'
 WHEN e.kind IN ('franchise_private_function','franchise_invoker_function','review_private_function','review_invoker_function') AND (NOT has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE') OR p.prosecdef IS DISTINCT FROM (e.kind IN ('franchise_private_function','review_private_function')) OR NOT EXISTS(SELECT 1 FROM unnest(coalesce(p.proconfig,ARRAY[]::text[])) conf WHERE conf IN ('search_path=','search_path=""'))) THEN 'review_required'
 WHEN e.kind='auth_function' AND (NOT has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 WHEN e.kind IN ('scanner_private_function','scanner_invoker_function') AND (NOT has_function_privilege('service_role',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE') OR p.prosecdef IS DISTINCT FROM (e.kind='scanner_private_function') OR NOT EXISTS(SELECT 1 FROM unnest(coalesce(p.proconfig,ARRAY[]::text[])) conf WHERE conf IN ('search_path=','search_path=""'))) THEN 'review_required'
 WHEN e.kind='service_function' AND (NOT has_function_privilege('service_role',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 WHEN e.kind='auth_hook' AND (NOT has_function_privilege('supabase_auth_admin',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 WHEN e.kind='public_function' AND (NOT has_function_privilege('authenticated',p.oid,'EXECUTE') OR NOT has_function_privilege('anon',p.oid,'EXECUTE')) THEN 'review_required'
 ELSE 'present_metadata_only' END
 FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(CASE WHEN e.kind IN ('auth_function','service_function','auth_hook','public_function','franchise_private_function','franchise_invoker_function','scanner_private_function','scanner_invoker_function','review_private_function','review_invoker_function') THEN e.object_name END)
 WHERE e.kind IN ('auth_function','service_function','auth_hook','public_function','franchise_private_function','franchise_invoker_function','scanner_private_function','scanner_invoker_function','review_private_function','review_invoker_function')
 UNION ALL
 SELECT e.step,e.object_name,
 CASE WHEN e.object_name='institutional_mfa_overlay' AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname IN ('public','storage') AND policyname='unipathway_approved_mfa_session' AND permissive='RESTRICTIVE') THEN 'present_metadata_only'
 WHEN e.object_name='employer_withdrawal_exclusion' AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='unipathway_employer_applications' AND policyname LIKE 'Verified employers read%' AND position('withdrawn' IN qual)>0) THEN 'present_metadata_only'
 WHEN e.object_name='franchise_vault_storage_boundary' AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='uni_franchise_documents' AND column_name='declared_sha256' AND is_nullable='NO' AND data_type='text') AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='uni_franchise_document_scans' AND column_name='content_sha256' AND is_nullable='NO' AND data_type='text') AND EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('unipathway_franchise_private.document_clean(uuid,uuid,uuid)') AND position('c.content_sha256=d.declared_sha256' IN p.prosrc)>0) AND EXISTS(SELECT 1 FROM storage.buckets b WHERE b.id='uni-franchise-evidence' AND b.public=false AND b.file_size_limit=10485760 AND b.allowed_mime_types=ARRAY['application/pdf']::text[]) AND (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND permissive='RESTRICTIVE' AND policyname IN ('franchise_vault_upload_boundary','franchise_vault_download_boundary','franchise_vault_no_overwrite','franchise_vault_no_delete','franchise_vault_no_anon'))=5 AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='franchise_vault_download_boundary' AND position('allow_any_operation' IN qual)>0 AND position('document_downloadable' IN qual)>0) THEN 'present_metadata_only'
 WHEN e.object_name='franchise_vault_storage_boundary' AND EXISTS(SELECT 1 FROM storage.buckets WHERE id='uni-franchise-evidence') THEN 'review_required'
 WHEN e.object_name='franchise_vault_reservation_trigger' AND EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid=to_regclass('public.uni_franchise_documents') AND t.tgname='franchise_document_reservation_limit' AND t.tgenabled IN ('O','A') AND NOT t.tgisinternal AND t.tgfoid=to_regprocedure('unipathway_franchise_private.document_reservation_limit()')) THEN 'present_metadata_only'
 WHEN e.object_name='franchise_scan_attestation_boundary' AND to_regclass('public.uni_franchise_document_scans') IS NOT NULL AND NOT has_table_privilege('service_role',to_regclass('public.uni_franchise_document_scans'),'INSERT,UPDATE,DELETE,TRUNCATE') AND NOT has_any_column_privilege('service_role',to_regclass('public.uni_franchise_document_scans'),'INSERT,UPDATE,REFERENCES') AND to_regprocedure('public.record_uni_franchise_scan(uuid,uuid,uuid,uuid,text,text,text,text)') IS NOT NULL THEN 'present_metadata_only'
 WHEN e.object_name='franchise_scan_attestation_boundary' AND to_regclass('public.uni_franchise_document_scans') IS NOT NULL THEN 'review_required'
 WHEN e.object_name='franchise_vault_reservation_trigger' AND to_regclass('public.uni_franchise_documents') IS NOT NULL THEN 'review_required'
 WHEN e.object_name='january_pack_revision_boundary' AND
  (SELECT count(*) FROM pg_trigger t WHERE t.tgrelid=to_regclass('public.unipathway_lessons') AND NOT t.tgisinternal AND t.tgenabled IN ('O','A') AND ((t.tgname='january_pack_guard' AND t.tgfoid=to_regprocedure('unipathway_january_pack.guard()')) OR (t.tgname='lesson_revision' AND t.tgfoid=to_regprocedure('unipathway_acl.lesson_revision()')) OR (t.tgname='lesson_snapshot' AND t.tgfoid=to_regprocedure('unipathway_acl.lesson_snapshot()'))))=3
  AND EXISTS(SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.january_pack_active_reference') AND i.indrelid=to_regclass('public.unipathway_lessons') AND i.indisunique AND i.indisvalid AND i.indpred IS NOT NULL)
  THEN 'present_metadata_only'
 WHEN e.object_name='january_pack_revision_boundary' AND to_regclass('unipathway_january_pack.targets') IS NOT NULL THEN 'review_required'
 WHEN e.object_name='january_pack_approved_session_boundary' AND to_regprocedure('unipathway_identity.session_approved()') IS NOT NULL
  AND (SELECT count(*) FROM pg_proc p WHERE p.oid IN (to_regprocedure('unipathway_january_pack.assigned_tutor(uuid,uuid)'),to_regprocedure('unipathway_january_pack.guard()'),to_regprocedure('unipathway_january_pack.readiness(uuid,uuid)')) AND position('unipathway_identity.session_approved()' IN p.prosrc)>0)=3
  AND EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('unipathway_january_pack.publish(uuid,uuid,uuid,integer,text)') AND position('unipathway_january_pack.assigned_tutor' IN p.prosrc)>0)
  AND EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('unipathway_january_pack.readiness(uuid,uuid)') AND position('january-pack-review.v2' IN p.prosrc)>0 AND position('unipathway_january_pack.overlay_ready()' IN p.prosrc)>0)
  AND (SELECT count(*) FROM pg_proc p WHERE p.oid IN (to_regprocedure('unipathway_january_pack.overlay_ready()'),to_regprocedure('unipathway_january_pack.assigned_tutor(uuid,uuid)'),to_regprocedure('unipathway_january_pack.guard()')) AND p.prosecdef AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND EXISTS(SELECT 1 FROM unnest(coalesce(p.proconfig,ARRAY[]::text[])) conf WHERE conf IN ('search_path=','search_path=""')))=3
  AND (SELECT count(*) FROM pg_policies pol JOIN pg_namespace n ON n.nspname=pol.schemaname JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=pol.tablename WHERE pol.schemaname='public' AND pol.tablename IN ('unipathway_lessons','unipathway_lesson_revisions','unipathway_lesson_progress') AND c.relrowsecurity AND pol.policyname='unipathway_approved_mfa_session' AND pol.permissive='RESTRICTIVE' AND pol.cmd='ALL' AND 'authenticated'=ANY(pol.roles) AND position('unipathway_identity.session_approved' IN pol.qual)>0 AND position('unipathway_identity.session_approved' IN pol.with_check)>0)=3
  THEN 'present_metadata_only'
 WHEN e.object_name='january_pack_approved_session_boundary' AND to_regclass('unipathway_january_pack.targets') IS NOT NULL THEN 'review_required'
 WHEN e.object_name='private_community_scope_boundary' AND
  (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename IN ('forum_threads','forum_replies') AND policyname='community_direct_access_closed' AND permissive='RESTRICTIVE' AND cmd='ALL' AND 'authenticated'=ANY(roles) AND 'anon'=ANY(roles) AND qual='false' AND with_check='false')=2
  AND (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('forum_threads','forum_replies') AND column_name='moderation_status' AND is_nullable='NO' AND data_type='text')=2
  AND EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('unipathway_community.actor(uuid,text)') AND p.prosecdef AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND position('unipathway_identity.session_approved()' IN p.prosrc)>0)
  AND EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('unipathway_community.module_allowed(uuid,text,uuid)') AND p.prosecdef AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND position('student_enrolments' IN p.prosrc)>0)
  AND EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('unipathway_community.act(uuid,text,uuid,text,uuid,uuid,text,text)') AND position('unipathway_community.module_allowed' IN p.prosrc)>0 AND position('Independent staff review required' IN p.prosrc)>0)
  THEN 'present_metadata_only'
 WHEN e.object_name='private_community_scope_boundary' AND to_regclass('unipathway_community.gates') IS NOT NULL THEN 'review_required'
 ELSE 'missing' END
 FROM expected e WHERE e.kind='marker'
)
SELECT jsonb_build_object('version','unipathway-managed-release-v10','checked_at',statement_timestamp(),'tenant_slug_count',(SELECT count(*)::int FROM public.tenants WHERE slug='unipathway'),'checks',coalesce(jsonb_agg(to_jsonb(checks) ORDER BY step,object_name),'[]'::jsonb)) AS report FROM checks;
