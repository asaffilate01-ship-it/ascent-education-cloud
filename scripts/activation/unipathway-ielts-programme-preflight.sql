-- READ ONLY: independent IELTS programme and teaching approval dependency inventory.
-- Does not display names, staff declarations, learner records or any gate configuration.
WITH relations(stage,name,private) AS (VALUES
 ('onboarding','public.onboarding_application_drafts',false),
 ('onboarding','public.onboarding_module_registrations',false),
 ('onboarding','public.onboarding_teaching_reviews',false),
 ('onboarding','public.onboarding_application_events',false),
 ('reviewed_allocation','unipathway_module_allocation.activation_gate',true),
 ('reviewed_allocation','unipathway_module_allocation.decisions',true),
 ('programme_setup','unipathway_ielts_programme.gates',true),
 ('programme_setup','unipathway_ielts_programme.tracks',true),
 ('programme_setup','unipathway_ielts_programme.weeks',true),
 ('programme_setup','unipathway_ielts_programme.audit',true)
), routines(stage,name,client) AS (VALUES
 ('onboarding','public.current_unipathway_tenant_id()',true),
 ('onboarding','public.review_onboarding_teaching_competency(uuid,integer,jsonb,text,text)',true),
 ('onboarding','public.get_onboarding_application_status(uuid,text)',true),
 ('reviewed_allocation','public.get_unipathway_reviewed_allocation(uuid,uuid)',true),
 ('reviewed_allocation','public.record_unipathway_reviewed_allocation(uuid,uuid,uuid,uuid,timestamptz,jsonb,text)',true),
 ('reviewed_allocation','unipathway_module_allocation.current_review(uuid,uuid,uuid)',false),
 ('reviewed_allocation','unipathway_module_allocation.scope(public.modules)',false),
 ('programme_setup','public.get_ielts_programme_setup(uuid,text)',true),
 ('programme_setup','public.manage_ielts_programme_setup(uuid,uuid,text,text,integer,text)',true),
 ('programme_setup','unipathway_ielts_programme.reviewed_allocation(uuid,uuid,uuid)',false)
), triggers(name,table_name) AS (VALUES
 ('ielts_independent_programme_guard','public.programmes'),
 ('ielts_independent_module_guard','public.modules'),
 ('ielts_independent_active_assignment_guard','public.modules'),
 ('ielts_independent_enrolment_guard','public.student_enrolments'),
 ('ielts_independent_class_guard','public.live_class_sessions')
)
SELECT 'type' stage,'enum' kind,'public.awarding_body:INDEPENDENT_PREPARATION' name,
 CASE WHEN EXISTS(SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typname='awarding_body' AND e.enumlabel='INDEPENDENT_PREPARATION') THEN 'PRESENT_CHECKED' ELSE 'MISSING' END status
UNION ALL
SELECT r.stage,'table',r.name,CASE WHEN c.oid IS NULL THEN 'MISSING' WHEN NOT c.relrowsecurity THEN 'RLS_DISABLED'
 WHEN r.private AND (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) THEN 'UNEXPECTED_CLIENT_GRANT' ELSE 'PRESENT_CHECKED' END
FROM relations r LEFT JOIN pg_class c ON c.oid=to_regclass(r.name)
UNION ALL
SELECT f.stage,'rpc',f.name,CASE WHEN p.oid IS NULL THEN 'MISSING'
 WHEN has_function_privilege('anon',p.oid,'EXECUTE') OR (NOT f.client AND has_function_privilege('authenticated',p.oid,'EXECUTE')) THEN 'UNEXPECTED_CLIENT_EXECUTE'
 WHEN f.client AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') THEN 'AUTH_EXECUTE_MISSING' ELSE 'PRESENT_CHECKED' END
FROM routines f LEFT JOIN pg_proc p ON p.oid=to_regprocedure(f.name)
UNION ALL
SELECT 'programme_setup','trigger',x.table_name||'.'||x.name,
 CASE WHEN g.oid IS NULL THEN 'MISSING' WHEN g.tgenabled NOT IN ('O','A') THEN 'DISABLED' ELSE 'PRESENT_CHECKED' END
FROM triggers x LEFT JOIN pg_trigger g ON g.tgrelid=to_regclass(x.table_name) AND g.tgname=x.name AND NOT g.tgisinternal
ORDER BY stage,kind,name;
