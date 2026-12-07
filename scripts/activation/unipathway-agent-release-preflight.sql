-- READ ONLY. UniPathway agent recruitment and 5% commission deployment preflight.
-- Checks catalogue metadata only. Never reads learner, fee, agreement or gate records.
-- A checked object is not proof of live activation or of correct RLS semantics.
WITH relations(phase,name,private) AS (VALUES
 ('recruitment','uni_agent_network.gates',true),
 ('recruitment','uni_agent_network.entries',true),
 ('recruitment','uni_agent_network.referrals',true),
 ('recruitment','uni_agent_network.expenses',true),
 ('recruitment','uni_agent_network.recommendations',true),
 ('recruitment','uni_agent_network.requests',true),
 ('fee_ledger','public.centre_fee_referrers',false),
 ('fee_ledger','public.centre_fee_attributions',false),
 ('fee_ledger','public.centre_fee_settlements',false),
 ('fee_ledger','public.centre_fee_commission_lines',false),
 ('fee_ledger','public.centre_fee_accrual_receipts',true),
 ('governance','uni_agent_network.subagent_links',true),
 ('governance','uni_agent_network.finance_gates',true),
 ('statements','uni_agent_network.statement_gates',true),
 ('statements','uni_agent_network.commission_reviews',true)
), routines(phase,name,access) AS (VALUES
 ('recruitment','uni_agent_network.actor(uuid,text)','private'),
 ('recruitment','public.get_uni_agent_network(uuid,text)','authenticated'),
 ('recruitment','public.manage_uni_agent_network(uuid,text,uuid,text,jsonb)','authenticated'),
 ('recruitment','public.get_uni_agent_referral_review(uuid,text,uuid)','authenticated'),
 ('fee_ledger','public.accrue_centre_fee_commission(uuid)','service'),
 ('governance','public.get_uni_agent_subagents(uuid,text)','authenticated'),
 ('governance','public.approve_uni_agent_subagent(uuid,uuid,uuid,text)','authenticated'),
 ('governance','public.get_uni_agent_commission_candidates(uuid,text)','authenticated'),
 ('governance','public.approve_uni_agent_fee_contract(uuid,uuid,text)','authenticated'),
 ('governance','public.lock_uni_agent_fee_attribution(uuid,uuid)','authenticated'),
 ('governance','public.reconcile_uni_agent_tuition_receipt(uuid,uuid,text,text)','service'),
 ('statements','public.get_uni_agent_commission_statement(uuid,text,date)','authenticated'),
 ('statements','public.review_uni_agent_commission_line(uuid,uuid,numeric,text,text)','authenticated'),
 ('statements','uni_agent_network.statement_lines(uuid)','private'),
 ('statements','uni_agent_network.statement_enabled(uuid)','private')
), required_columns(phase,relation_name,cols) AS (VALUES
 ('foundation','public.profiles',ARRAY['user_id','tenant_id','full_name']),
 ('foundation','public.user_roles',ARRAY['user_id','tenant_id','role']),
 ('foundation','public.applications',ARRAY['id','tenant_id','agent_id','user_id','student_name','email','phone','programme_name','source','notes','stage']),
 ('foundation','public.student_enrolments',ARRAY['application_id','tenant_id','student_id','status']),
 ('foundation','public.invoices',ARRAY['id','tenant_id','student_id','type','amount','paid','status','sponsor_amount','sponsor_paid']),
 ('foundation','public.payments',ARRAY['id','invoice_id','tenant_id','amount','status','verified_at','verified_by']),
 ('marking','public.unipathway_assessment_briefs',ARRAY['id','tenant_id','status','rubric_version','published_at']),
 ('marking','public.unipathway_assessment_criteria',ARRAY['tenant_id','brief_id','criterion_code','max_points','scoring_guidance']),
 ('marking','public.unipathway_assessment_attempts',ARRAY['id','tenant_id','brief_id','evidence_text','status']),
 ('marking','public.unipathway_assessment_allocations',ARRAY['attempt_id','tenant_id','marker_id']),
 ('marking','public.unipathway_assessment_ai_drafts',ARRAY['attempt_id','tenant_id','rubric_version','prompt_version','model_name','criteria_results']),
 ('marking','public.unipathway_coursework_uploads',ARRAY['id','attempt_id']),
 ('marking','public.unipathway_assessment_human_marks',ARRAY['attempt_id','tenant_id','marker_id','criteria_scores']),
 ('marking','public.unipathway_assessment_quality_decisions',ARRAY['attempt_id','tenant_id','reviewer_id','decision']),
 ('marking','public.unipathway_assessment_released_results',ARRAY['attempt_id','tenant_id','student_id','final_score'])
)
SELECT phase,'relation' kind,r.name,
 CASE WHEN c.oid IS NULL THEN 'MISSING' WHEN c.relkind NOT IN ('r','p') THEN 'WRONG_RELATION_KIND'
 WHEN NOT c.relrowsecurity THEN 'RLS_DISABLED'
 WHEN has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN 'UNEXPECTED_ANON_GRANT'
 WHEN r.private AND has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN 'UNEXPECTED_AUTH_GRANT'
 ELSE 'PRESENT_CHECKED' END status
FROM relations r LEFT JOIN pg_class c ON c.oid=to_regclass(r.name)
UNION ALL
SELECT phase,'routine',f.name,
 CASE WHEN p.oid IS NULL THEN 'MISSING'
 WHEN has_function_privilege('anon',p.oid,'EXECUTE') THEN 'UNEXPECTED_ANON_EXECUTE'
 WHEN f.access<>'authenticated' AND has_function_privilege('authenticated',p.oid,'EXECUTE') THEN 'UNEXPECTED_AUTH_EXECUTE'
 WHEN f.access='authenticated' AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') THEN 'AUTH_EXECUTE_MISSING'
 WHEN f.access='service' AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') THEN 'SERVICE_EXECUTE_MISSING'
 ELSE 'PRESENT_CHECKED' END
FROM routines f LEFT JOIN pg_proc p ON p.oid=to_regprocedure(f.name)
UNION ALL
SELECT phase,'columns',r.relation_name,
 CASE WHEN c.oid IS NULL THEN 'MISSING'
 WHEN EXISTS(SELECT 1 FROM unnest(r.cols) AS required(col)
 WHERE NOT EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname=required.col AND a.attnum>0 AND NOT a.attisdropped))
 THEN 'REQUIRED_COLUMNS_MISSING' ELSE 'PRESENT_CHECKED' END
FROM required_columns r LEFT JOIN pg_class c ON c.oid=to_regclass(r.relation_name)
UNION ALL
SELECT 'recruitment','schema','uni_agent_network',
 CASE WHEN n.oid IS NULL THEN 'MISSING'
 WHEN has_schema_privilege('anon',n.oid,'USAGE,CREATE') OR has_schema_privilege('authenticated',n.oid,'USAGE,CREATE') THEN 'UNEXPECTED_CLIENT_SCHEMA_GRANT'
 ELSE 'PRESENT_CHECKED' END
FROM (VALUES('uni_agent_network')) s(name) LEFT JOIN pg_namespace n ON n.nspname=s.name
ORDER BY 1,2,3;
