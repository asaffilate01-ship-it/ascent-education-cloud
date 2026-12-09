-- Read-only institutional release preflight. Catalogue metadata only.
-- Never returns user records, session IDs, emails, IPs, credentials or function bodies.
-- Present means a named object was found; this is not a security/launch approval.
WITH cols(schema_name,relation_name,column_name,expected_type) AS (VALUES
 ('auth','users','id','uuid'),('auth','users','email','character varying'),('auth','users','email_confirmed_at','timestamp with time zone'),
 ('auth','users','is_anonymous','boolean'),('auth','users','banned_until','timestamp with time zone'),('auth','users','deleted_at','timestamp with time zone'),
 ('auth','sessions','id','uuid'),('auth','sessions','user_id','uuid'),('auth','sessions','aal','auth.aal_level'),('auth','sessions','not_after','timestamp with time zone'),
 ('auth','sessions','created_at','timestamp with time zone'),('auth','sessions','updated_at','timestamp with time zone'),('auth','sessions','ip','inet'),('auth','sessions','user_agent','text'),
 ('public','profiles','user_id','uuid'),('public','profiles','tenant_id','uuid'),('public','user_roles','user_id','uuid'),('public','user_roles','tenant_id','uuid'),
 ('public','user_roles','role','app_role'),('public','tenants','id','uuid'),('public','tenants','status','tenant_status')
), objects(area,name,kind) AS (VALUES
 ('identity','unipathway_identity.approved_accounts','private_table'),
 ('identity','unipathway_identity.session_approved()','authenticated_function'),
 ('identity','public.unipathway_institutional_access()','authenticated_function'),
 ('identity','unipathway_identity.institutional_token_hook(jsonb)','auth_hook'),
 ('identity','unipathway_identity.login_events','private_table'),
 ('agent','uni_agent_network.gates','private_table'),
 ('agent','uni_agent_network.finance_gates','private_table'),
 ('agent','uni_agent_network.statement_gates','private_table'),
 ('agent','public.centre_fee_settlements','rls_table'),
 ('agent','public.get_uni_agent_commission_statement(uuid,text,date)','authenticated_function'),
 ('employer','public.unipathway_employer_applications','rls_table'),
 ('stemcoach','public.stemcoach_centre_links','private_table'),
 ('stemcoach','public.get_my_stemcoach_centre_link()','authenticated_function'),
 ('whatsapp','uni_whatsapp_inbox.gates','private_table'),
 ('whatsapp','uni_whatsapp_inbox.events','private_table'),
 ('whatsapp','public.get_uni_whatsapp_inbox(uuid,text)','authenticated_function'),
 ('whatsapp','public.review_uni_whatsapp_event(uuid,text,uuid)','authenticated_function'),
 ('whatsapp','public.ingest_uni_whatsapp_events(uuid,text,jsonb)','service_function')
), metrics(area,name,value) AS (
 SELECT 'identity','authenticated-callable SECURITY DEFINER routines (individual review required)',count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE')
 UNION ALL SELECT 'identity','anon-callable SECURITY DEFINER routines (public endpoints may be intentional)',count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef AND has_function_privilege('anon',p.oid,'EXECUTE')
 UNION ALL SELECT 'identity','authenticated-accessible public/storage tables without RLS',count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','storage') AND c.relkind IN ('r','p') AND NOT c.relrowsecurity AND has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE')
 UNION ALL SELECT 'identity','authenticated-selectable public views without security_invoker',count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='v' AND has_table_privilege('authenticated',c.oid,'SELECT') AND NOT coalesce(c.reloptions @> array['security_invoker=true'],false)
 UNION ALL SELECT 'identity','institutional MFA restrictive policies',count(*) FROM pg_policies WHERE schemaname IN ('public','storage') AND policyname='unipathway_approved_mfa_session' AND permissive='RESTRICTIVE'
)
SELECT 'auth columns' area,cols.schema_name||'.'||cols.relation_name||'.'||cols.column_name name,
 CASE WHEN a.attnum IS NULL THEN 'missing' WHEN (cols.expected_type='character varying' AND format_type(a.atttypid,NULL)='character varying') OR format_type(a.atttypid,NULL)=cols.expected_type THEN 'present; verify contract' ELSE 'review column type' END status
FROM cols LEFT JOIN pg_namespace n ON n.nspname=cols.schema_name LEFT JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=cols.relation_name
LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attname=cols.column_name AND a.attnum>0 AND NOT a.attisdropped
UNION ALL
SELECT o.area,o.name,CASE WHEN c.oid IS NULL THEN 'missing' WHEN c.relkind NOT IN ('r','p') OR NOT c.relrowsecurity THEN 'review relation/RLS'
 WHEN o.kind='private_table' AND (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) THEN 'review unexpected client grant'
 ELSE 'present; verify contract' END
FROM objects o LEFT JOIN pg_class c ON c.oid=to_regclass(CASE WHEN o.kind IN ('private_table','rls_table') THEN o.name ELSE NULL END) WHERE o.kind IN ('private_table','rls_table')
UNION ALL
SELECT o.area,o.name,CASE WHEN p.oid IS NULL THEN 'missing' WHEN has_function_privilege('anon',p.oid,'EXECUTE') THEN 'review unexpected anon execute'
 WHEN o.kind='authenticated_function' AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') THEN 'review missing authenticated execute'
 WHEN o.kind IN ('service_function','auth_hook') AND has_function_privilege('authenticated',p.oid,'EXECUTE') THEN 'review unexpected authenticated execute'
 WHEN o.kind='service_function' AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') THEN 'review missing service execute'
 WHEN o.kind='auth_hook' AND NOT has_function_privilege('supabase_auth_admin',p.oid,'EXECUTE') THEN 'review missing Auth execute'
 ELSE 'present; verify contract' END
FROM objects o LEFT JOIN pg_proc p ON p.oid=to_regprocedure(CASE WHEN o.kind NOT IN ('private_table','rls_table') THEN o.name ELSE NULL END) WHERE o.kind NOT IN ('private_table','rls_table')
UNION ALL
SELECT 'employer','withdrawn-applicant exclusion policy',CASE WHEN EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='unipathway_employer_applications' AND policyname LIKE 'Verified employers read%' AND position('withdrawn' IN qual)>0) THEN 'predicate marker present; review semantics' ELSE 'missing or review required' END
UNION ALL SELECT area,name,value::text||' (metadata only)' FROM metrics
ORDER BY 1,2;
