-- Independent provider evidence migration. Install only after core delivery; this does not start a worker.
-- Microsoft Graph evidence remains separate from staff-confirmed register marks.
CREATE TABLE public.uni_teams_attendance_imports (
 session_id uuid PRIMARY KEY REFERENCES public.live_class_sessions(id), tenant_id uuid NOT NULL,
 requested_by uuid NOT NULL, status text NOT NULL CHECK(status IN ('queued','processing','complete','failed')),
 lease uuid, updated_at timestamptz NOT NULL DEFAULT now(), error_code text,
 evidence jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(evidence)='array'),
 imported_at timestamptz
);
ALTER TABLE public.uni_teams_attendance_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_teams_attendance_imports FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.request_uni_teams_attendance(p_session uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; j public.uni_teams_attendance_imports;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.uni_calendar_manage(p_session) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501'; END IF;
 IF s.provider<>'microsoft_teams' OR s.delivery_mode='in_class' OR s.teams_sync_status='setup_required' OR s.status IN ('cancelled','deleted') OR s.ends_at>now() OR s.join_url IS NULL OR s.join_url !~ '^https://teams[.]microsoft[.]com/' OR NOT EXISTS(SELECT 1 FROM public.microsoft_education_accounts a WHERE a.tenant_id=s.tenant_id AND a.user_id=s.organiser_user_id AND a.disabled_at IS NULL AND a.entra_object_id IS NOT NULL AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled') AND a.role_type IN ('lecturer','staff','moderator')) THEN RAISE EXCEPTION 'Ended Teams lesson with verified meeting required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.id::text,718));
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE session_id=s.id FOR UPDATE;
 IF j.status IN ('queued','processing') AND j.updated_at>now()-interval '15 minutes' THEN RETURN s.id;END IF;
 IF j.updated_at>now()-interval '5 minutes' THEN RAISE EXCEPTION 'Retry after five minutes';END IF;
 INSERT INTO public.uni_teams_attendance_imports(session_id,tenant_id,requested_by,status) VALUES(s.id,s.tenant_id,auth.uid(),'queued')
 ON CONFLICT(session_id) DO UPDATE SET requested_by=auth.uid(),status='queued',lease=NULL,error_code=NULL,updated_at=now();
 RETURN s.id;
END $$;
CREATE FUNCTION public.get_uni_teams_attendance(p_session uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; j public.uni_teams_attendance_imports;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.uni_calendar_manage(p_session) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE session_id=s.id AND tenant_id=s.tenant_id;
 RETURN jsonb_build_object('status',coalesce(j.status,'not_requested'),'error_code',j.error_code,'imported_at',j.imported_at,
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('student_id',i.user_id,'name',coalesce(p.full_name,'Learner'),'seconds',r.value->'seconds') ORDER BY p.full_name,i.user_id)
 FROM public.live_class_invitations i JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 LEFT JOIN public.profiles p ON p.user_id=i.user_id AND p.tenant_id=s.tenant_id
 LEFT JOIN LATERAL (SELECT value FROM jsonb_array_elements(coalesce(j.evidence,'[]'::jsonb)) WHERE value->>'student_id'=i.user_id::text LIMIT 1) r ON true
 WHERE i.session_id=s.id AND i.tenant_id=s.tenant_id AND i.attendance_mode='remote' AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=s.tenant_id AND e.status='active')),'[]'::jsonb));
END $$;
CREATE FUNCTION public.claim_uni_teams_attendance(p_tenant uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; j public.uni_teams_attendance_imports; organiser text; roster jsonb;
BEGIN
 UPDATE public.uni_teams_attendance_imports SET status='failed',lease=NULL,error_code='worker_lease_expired',updated_at=now() WHERE tenant_id=p_tenant AND status='processing' AND updated_at<now()-interval '15 minutes';
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE tenant_id=p_tenant AND status='queued' ORDER BY updated_at FOR UPDATE SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=j.session_id AND tenant_id=p_tenant;
 IF s.id IS NULL OR s.provider<>'microsoft_teams' OR s.delivery_mode='in_class' OR s.teams_sync_status='setup_required' OR s.status IN ('cancelled','deleted') OR s.ends_at>now() OR s.join_url IS NULL OR s.join_url !~ '^https://teams[.]microsoft[.]com/' OR NOT EXISTS(
 SELECT 1 FROM public.modules m JOIN public.profiles p ON p.user_id=j.requested_by AND p.tenant_id=m.tenant_id JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id WHERE m.id=s.module_id AND m.tenant_id=p_tenant AND (r.role::text IN ('superadmin','centre_director','programme_leader') OR (r.role::text='lecturer' AND m.lecturer_id=p.user_id))) THEN
 UPDATE public.uni_teams_attendance_imports SET status='failed',error_code='class_or_requester_unavailable',updated_at=now() WHERE session_id=j.session_id;RETURN NULL;END IF;
 SELECT a.entra_object_id::text INTO organiser FROM public.microsoft_education_accounts a WHERE a.tenant_id=p_tenant AND a.user_id=s.organiser_user_id AND a.disabled_at IS NULL AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled') AND a.role_type IN ('lecturer','staff','moderator');
 IF organiser IS NULL THEN UPDATE public.uni_teams_attendance_imports SET status='failed',error_code='organiser_unavailable',updated_at=now() WHERE session_id=s.id;RETURN NULL;END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('student_id',i.user_id,'entra_id',a.entra_object_id)),'[]') INTO roster FROM public.live_class_invitations i
 JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 JOIN public.microsoft_education_accounts a ON a.user_id=i.user_id AND a.tenant_id=p_tenant AND a.disabled_at IS NULL AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled') AND a.role_type='student' AND a.entra_object_id IS NOT NULL
 WHERE i.session_id=s.id AND i.tenant_id=p_tenant AND i.attendance_mode='remote' AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=p_tenant AND e.status='active');
 UPDATE public.uni_teams_attendance_imports SET status='processing',lease=gen_random_uuid(),updated_at=now() WHERE session_id=s.id RETURNING * INTO j;
 RETURN jsonb_build_object('session',jsonb_build_object('id',s.id,'tenant_id',s.tenant_id,'join_url',s.join_url,'starts_at',s.starts_at,'ends_at',s.ends_at),'lease',j.lease,'organiser',organiser,'roster',roster);
END $$;
CREATE FUNCTION public.finish_uni_teams_attendance(p_session uuid,p_lease uuid,p_rows jsonb DEFAULT NULL,p_error text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.uni_teams_attendance_imports;s public.live_class_sessions; clean jsonb;
BEGIN
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE session_id=p_session FOR UPDATE;
 IF j.status IS DISTINCT FROM 'processing' OR p_lease IS NULL OR j.lease IS DISTINCT FROM p_lease THEN RAISE EXCEPTION 'Current worker lease required';END IF;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session AND tenant_id=j.tenant_id;
 IF p_error IS NOT NULL THEN
 UPDATE public.uni_teams_attendance_imports SET status='failed',lease=NULL,error_code=CASE WHEN p_error ~ '^[a-z0-9_]{1,80}$' THEN p_error ELSE 'provider_failure' END,updated_at=now() WHERE session_id=p_session;RETURN;END IF;
 IF s.id IS NULL OR s.provider<>'microsoft_teams' OR s.delivery_mode='in_class' OR s.teams_sync_status='setup_required' OR s.status IN ('cancelled','deleted') OR s.ends_at>now() OR p_rows IS NULL OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows)>300 THEN RAISE EXCEPTION 'Invalid evidence';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows) v WHERE jsonb_typeof(v)<>'object' OR coalesce(v->>'student_id','') !~ '^[0-9a-fA-F-]{36}$' OR coalesce(v->>'seconds','') !~ '^[0-9]{1,6}$' OR (v->>'seconds')::integer<=0 OR (v->>'seconds')::integer>extract(epoch from s.ends_at-s.starts_at)) THEN RAISE EXCEPTION 'Invalid evidence duration or identity';END IF;
 IF (SELECT count(DISTINCT v->>'student_id') FROM jsonb_array_elements(p_rows) v)<>jsonb_array_length(p_rows) THEN RAISE EXCEPTION 'Duplicate evidence';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('student_id',i.user_id,'seconds',(v->>'seconds')::integer)),'[]') INTO clean FROM jsonb_array_elements(p_rows) v
 JOIN public.live_class_invitations i ON i.user_id::text=v->>'student_id' AND i.session_id=s.id AND i.tenant_id=s.tenant_id AND i.attendance_mode='remote' AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 WHERE EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=s.tenant_id AND e.status='active');
 UPDATE public.uni_teams_attendance_imports SET status='complete',lease=NULL,error_code=NULL,evidence=clean,imported_at=now(),updated_at=now() WHERE session_id=p_session;
END $$;
REVOKE ALL ON FUNCTION public.request_uni_teams_attendance(uuid),public.get_uni_teams_attendance(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_uni_teams_attendance(uuid),public.get_uni_teams_attendance(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_uni_teams_attendance(uuid),public.finish_uni_teams_attendance(uuid,uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_uni_teams_attendance(uuid),public.finish_uni_teams_attendance(uuid,uuid,jsonb,text) TO service_role;
-- Reviewed forward patch only. Do not auto-apply or run against unrelated projects.
-- Verify the target UniPathway database, schema, backups and authorisation first.
CREATE SCHEMA unipathway_application_planning;
REVOKE ALL ON SCHEMA unipathway_application_planning FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_application_planning TO authenticated;
CREATE TABLE unipathway_application_planning.activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO unipathway_application_planning.activation(singleton) VALUES(true);
ALTER TABLE unipathway_application_planning.activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_application_planning.activation FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_application_planning.can_plan(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT (SELECT auth.uid()) IS NOT NULL
 AND EXISTS(SELECT 1 FROM unipathway_application_planning.activation WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM public.tenants WHERE id=p_tenant AND status='active')
 AND EXISTS(SELECT 1 FROM public.profiles WHERE user_id=(SELECT auth.uid()) AND tenant_id=p_tenant)
 AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND tenant_id=p_tenant AND role::text='student')
$fn$;
REVOKE ALL ON FUNCTION unipathway_application_planning.can_plan(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_application_planning.can_plan(uuid) TO authenticated;

CREATE TABLE public.unipathway_student_application_plans(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 owner_id uuid NOT NULL DEFAULT auth.uid(),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK(title=btrim(title) AND length(title) BETWEEN 1 AND 120),
 category text NOT NULL CHECK(category IN ('Scholarship','University application','Document submission','Language test','Other')),
 planning_date date NOT NULL CHECK(planning_date BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 completed boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,owner_id,id)
);
CREATE UNIQUE INDEX student_plan_unique_entry ON public.unipathway_student_application_plans(tenant_id,owner_id,lower(title),category,planning_date);
CREATE INDEX student_plan_agenda ON public.unipathway_student_application_plans(tenant_id,owner_id,completed,planning_date,id);
ALTER TABLE public.unipathway_student_application_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_student_application_plans FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.unipathway_student_application_plans TO authenticated;
GRANT INSERT(tenant_id,id,title,category,planning_date) ON public.unipathway_student_application_plans TO authenticated;
GRANT UPDATE(title,category,planning_date,completed) ON public.unipathway_student_application_plans TO authenticated;
CREATE POLICY student_plan_select ON public.unipathway_student_application_plans FOR SELECT TO authenticated
 USING(owner_id=(SELECT auth.uid()) AND unipathway_application_planning.can_plan(tenant_id));
CREATE POLICY student_plan_insert ON public.unipathway_student_application_plans FOR INSERT TO authenticated
 WITH CHECK(owner_id=(SELECT auth.uid()) AND unipathway_application_planning.can_plan(tenant_id));
CREATE POLICY student_plan_update ON public.unipathway_student_application_plans FOR UPDATE TO authenticated
 USING(owner_id=(SELECT auth.uid()) AND unipathway_application_planning.can_plan(tenant_id))
 WITH CHECK(owner_id=(SELECT auth.uid()) AND unipathway_application_planning.can_plan(tenant_id));
CREATE POLICY student_plan_delete ON public.unipathway_student_application_plans FOR DELETE TO authenticated
 USING(owner_id=(SELECT auth.uid()) AND unipathway_application_planning.can_plan(tenant_id));

-- Explicit server authorisation differentiates a verified empty list from a disabled/denied workspace.
CREATE FUNCTION public.get_unipathway_student_application_plans(p_tenant uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $fn$
DECLARE result jsonb;
BEGIN
 IF NOT unipathway_application_planning.can_plan(p_tenant) THEN
  RAISE EXCEPTION 'Verified active student membership and planning activation required' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.completed,r.planning_date,r.id),'[]'::jsonb)
 INTO result FROM (
  SELECT id,tenant_id,owner_id,title,category,planning_date,completed
  FROM public.unipathway_student_application_plans
  WHERE tenant_id=p_tenant AND owner_id=(SELECT auth.uid())
  ORDER BY completed,planning_date,id LIMIT 501
 ) r;
 IF jsonb_array_length(result)>500 THEN
  RAISE EXCEPTION 'Planning register exceeds workspace limit';
 END IF;
 RETURN result;
END;
$fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_student_application_plans(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_student_application_plans(uuid) TO authenticated;
-- Reviewed forward candidate, not a managed migration.
-- The hosted predecessor currently lacks both centre-link objects.
-- Do not run on a different or partially installed database; do not replay history.
DO $preflight$
BEGIN
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL
 OR to_regclass('public.tenants') IS NULL OR to_regclass('public.profiles') IS NULL
 OR to_regclass('public.user_roles') IS NULL OR to_regclass('public.student_enrolments') IS NULL
 THEN RAISE EXCEPTION 'Institutional access and enrolment foundation required'; END IF;
 IF to_regclass('public.stemcoach_centre_links') IS NOT NULL OR to_regprocedure('public.get_my_stemcoach_centre_link()') IS NOT NULL
 THEN RAISE EXCEPTION 'Existing STEMCoach link requires manual reconciliation'; END IF;
END $preflight$;
CREATE TABLE public.stemcoach_centre_links(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),
 stemcoach_slug text NOT NULL CHECK(stemcoach_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(stemcoach_slug) BETWEEN 3 AND 40),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','disabled')),
 verified_at timestamptz, verification_ref text, valid_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status<>'verified' OR (verified_at IS NOT NULL AND valid_until IS NOT NULL AND valid_until>verified_at AND length(btrim(coalesce(verification_ref,''))) BETWEEN 8 AND 200))
);
ALTER TABLE public.stemcoach_centre_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.stemcoach_centre_links FROM PUBLIC,anon,authenticated,service_role;
-- Only a separately authorised operator may record the source/destination proof.
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.stemcoach_centre_links TO service_role;
CREATE FUNCTION public.get_my_stemcoach_centre_link()
RETURNS TABLE(stemcoach_slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT link.stemcoach_slug
 FROM public.stemcoach_centre_links link
 JOIN public.tenants t ON t.id=link.tenant_id
 JOIN public.profiles p ON p.tenant_id=link.tenant_id AND p.user_id=auth.uid()
 WHERE auth.uid() IS NOT NULL AND public.unipathway_institutional_access() IS TRUE
 AND t.slug='unipathway' AND t.status::text='active'
 AND link.status='verified' AND link.verified_at<=now() AND link.valid_until>now()
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=link.tenant_id AND r.role::text='student')
 AND EXISTS(SELECT 1 FROM public.student_enrolments enrolled WHERE enrolled.student_id=auth.uid() AND enrolled.tenant_id=link.tenant_id AND enrolled.status::text='active')
 AND (SELECT count(*) FROM public.profiles own WHERE own.user_id=auth.uid())=1
 LIMIT 1
$fn$;
REVOKE ALL ON FUNCTION public.get_my_stemcoach_centre_link() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_my_stemcoach_centre_link() TO authenticated;
-- Additive, separately reviewed forward SQL. Do not auto-apply to a hosted database.
-- Requires the learning plan/share tables and centre-specific role memberships.
-- Academic reports only. Do not use any field for health, safeguarding or identity records.
-- A tutor can withdraw one report for all readers without deleting or rewriting it.
-- Per-plan share revocation alone removes guardian access, not the learner’s own access.
-- The enum narrows concern codes; it does not classify sensitive free text.

CREATE TABLE public.unipathway_tuition_reports (
 id uuid PRIMARY KEY,
 plan_id uuid NOT NULL REFERENCES public.unipathway_learning_plans(id),
 tenant_id uuid NOT NULL,
 module_id uuid NOT NULL,
 learner_id uuid NOT NULL,
 authored_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 summary text NOT NULL CHECK (length(summary) BETWEEN 1 AND 1000),
 strength text CHECK (length(strength) BETWEEN 1 AND 1000),
 focus text CHECK (length(focus) BETWEEN 1 AND 1000),
 next_action text CHECK (length(next_action) BETWEEN 1 AND 1000),
 concern text CHECK (concern IN ('practice_gap','attendance','engagement','follow_up')),
 audience text NOT NULL CHECK (audience IN ('shared','staff')),
 withdrawn_at timestamptz,
 withdrawn_by uuid,
 CHECK ((withdrawn_at IS NULL) = (withdrawn_by IS NULL))
);
ALTER TABLE public.unipathway_tuition_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_tuition_reports FROM PUBLIC, anon, authenticated, service_role;
CREATE INDEX unipathway_tuition_reports_latest
 ON public.unipathway_tuition_reports(plan_id,tenant_id,module_id,learner_id,created_at DESC,id DESC)
 WHERE withdrawn_at IS NULL;

-- Existing goal/skill consent does not grant access to narrative reports.
-- Removing the old share (including verification change) drops this opt-in.
CREATE TABLE public.unipathway_tuition_report_shares (
 plan_id uuid NOT NULL,
 link_id uuid NOT NULL,
 PRIMARY KEY (plan_id,link_id),
 FOREIGN KEY (plan_id,link_id)
  REFERENCES public.unipathway_learning_shares(plan_id,link_id) ON DELETE CASCADE
);
ALTER TABLE public.unipathway_tuition_report_shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_tuition_report_shares FROM PUBLIC, anon, authenticated, service_role;

-- The currently chosen browser workspace role is not server-attested. Treat
-- exactly one verified centre membership role (or global superadmin) as
-- unambiguous; deny mixed roles rather than infer staff from a family request.
-- Do not use the legacy has_role helper: NULL-tenant legacy memberships are
-- not evidence of local role assignment. A director can read but not author.
CREATE FUNCTION unipathway_acl.tuition_report_scope(p_plan uuid)
RETURNS TABLE(tenant_id uuid,module_id uuid,learner_id uuid,lane text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 WITH actor AS (
   SELECT p.user_id,p.tenant_id
   FROM public.profiles p WHERE p.user_id=auth.uid() AND p.tenant_id IS NOT NULL
 ), active_role AS (
   SELECT a.user_id,a.tenant_id,min(ur.role::text) AS role
   FROM actor a JOIN public.user_roles ur ON ur.user_id=a.user_id AND (
     (ur.tenant_id=a.tenant_id AND ur.role::text<>'superadmin') OR
     (ur.tenant_id IS NULL AND ur.role::text='superadmin')
   )
   GROUP BY a.user_id,a.tenant_id HAVING count(DISTINCT ur.role)=1
 )
 SELECT m.tenant_id,m.id,p.student_id,
   CASE
     WHEN a.role='lecturer' AND m.lecturer_id=a.user_id THEN 'tutor'
     WHEN a.role='centre_director' THEN 'director'
     WHEN a.role='student' AND p.student_id=a.user_id THEN 'family'
     WHEN a.role='parent_guardian' AND EXISTS (
       SELECT 1 FROM public.unipathway_tuition_report_shares s
       JOIN public.parent_student_links l ON l.id=s.link_id
       WHERE s.plan_id=p.id AND l.parent_id=a.user_id AND l.student_id=p.student_id
         AND l.tenant_id=m.tenant_id AND l.verified IS TRUE
     ) THEN 'family'
     ELSE NULL
   END AS lane
 FROM public.unipathway_learning_plans p
 JOIN public.modules m ON m.id=p.module_id
 JOIN public.programmes pr ON pr.id=m.programme_id AND pr.tenant_id=m.tenant_id
 JOIN public.profiles learner ON learner.user_id=p.student_id AND learner.tenant_id=m.tenant_id
 JOIN active_role a ON a.tenant_id=m.tenant_id
 WHERE p.id=p_plan
   AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=p.student_id
               AND ur.tenant_id=m.tenant_id AND ur.role::text='student')
   AND EXISTS (SELECT 1 FROM public.student_enrolments e WHERE e.student_id=p.student_id
               AND e.programme_id=m.programme_id AND e.tenant_id=m.tenant_id AND e.status='active')
$fn$;
REVOKE ALL ON FUNCTION unipathway_acl.tuition_report_scope(uuid)
 FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.get_unipathway_tuition_reports(p_plan uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE scope record; result jsonb;
BEGIN
 SELECT * INTO scope FROM unipathway_acl.tuition_report_scope(p_plan);
 IF NOT FOUND OR scope.lane IS NULL THEN
   RAISE EXCEPTION 'Tuition report access is unavailable' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC),'[]'::jsonb) INTO result
 FROM (
   SELECT t.id,t.created_at,t.summary,t.strength,t.focus,t.next_action,t.concern,t.audience
   FROM public.unipathway_tuition_reports t
   WHERE t.plan_id=p_plan AND t.tenant_id=scope.tenant_id AND t.module_id=scope.module_id
     AND t.learner_id=scope.learner_id AND t.withdrawn_at IS NULL
     AND (scope.lane IN ('tutor','director') OR t.audience='shared')
   ORDER BY t.created_at DESC,t.id DESC LIMIT 20
 ) r;
 RETURN result;
END
$fn$;

CREATE FUNCTION public.add_unipathway_tuition_report(
 p_plan uuid,p_id uuid,p_summary text,p_strength text,p_focus text,p_next_action text,p_concern text,p_audience text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE scope record; stored public.unipathway_tuition_reports;
summary_text text:=nullif(btrim(p_summary),'');
strength_text text:=nullif(btrim(p_strength),'');
focus_text text:=nullif(btrim(p_focus),'');
next_text text:=nullif(btrim(p_next_action),'');
concern_code text:=nullif(btrim(p_concern),'');
BEGIN
 SELECT * INTO scope FROM unipathway_acl.tuition_report_scope(p_plan);
 IF NOT FOUND OR scope.lane IS DISTINCT FROM 'tutor' THEN
   RAISE EXCEPTION 'Tuition report access is unavailable' USING ERRCODE='42501';
 END IF;
 IF p_id IS NULL OR summary_text IS NULL OR summary_text !~ '[^[:space:]]' OR length(summary_text)>1000 OR
    length(strength_text)>1000 OR length(focus_text)>1000 OR length(next_text)>1000 OR
    (concern_code IS NOT NULL AND concern_code NOT IN ('practice_gap','attendance','engagement','follow_up')) OR
    p_audience IS NULL OR p_audience NOT IN ('shared','staff') THEN
   RAISE EXCEPTION 'Check the tuition report fields' USING ERRCODE='22023';
 END IF;
 INSERT INTO public.unipathway_tuition_reports(
   id,plan_id,tenant_id,module_id,learner_id,authored_by,summary,strength,focus,next_action,concern,audience
 ) VALUES(
   p_id,p_plan,scope.tenant_id,scope.module_id,scope.learner_id,auth.uid(),
   summary_text,strength_text,focus_text,next_text,concern_code,p_audience
 ) ON CONFLICT(id) DO NOTHING RETURNING * INTO stored;
 IF FOUND THEN RETURN stored.id; END IF;
 -- A retry only confirms the same report by the same still-authorised author.
 -- It cannot edit or repurpose a UUID, even after a module is reassigned.
 SELECT * INTO stored FROM public.unipathway_tuition_reports t WHERE t.id=p_id;
 IF FOUND AND stored.withdrawn_at IS NULL AND
    (stored.plan_id,stored.tenant_id,stored.module_id,stored.learner_id,stored.authored_by,
     stored.summary,stored.strength,stored.focus,stored.next_action,stored.concern,stored.audience)
    IS NOT DISTINCT FROM
    (p_plan,scope.tenant_id,scope.module_id,scope.learner_id,auth.uid(),
     summary_text,strength_text,focus_text,next_text,concern_code,p_audience) THEN
   RETURN stored.id;
 END IF;
 RAISE EXCEPTION 'Tuition report could not be confirmed' USING ERRCODE='22023';
END
$fn$;

-- Withdrawal is one-way, available only to the current assigned tutor.
-- The original author and narrative stay intact for controlled audit.
CREATE FUNCTION public.withdraw_unipathway_tuition_report(p_plan uuid,p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE scope record;
BEGIN
 SELECT * INTO scope FROM unipathway_acl.tuition_report_scope(p_plan);
 IF NOT FOUND OR scope.lane IS DISTINCT FROM 'tutor' THEN
   RAISE EXCEPTION 'Tuition report access is unavailable' USING ERRCODE='42501';
 END IF;
 UPDATE public.unipathway_tuition_reports t
 SET withdrawn_at=now(), withdrawn_by=auth.uid()
 WHERE t.id=p_id AND t.plan_id=p_plan AND t.tenant_id=scope.tenant_id
   AND t.module_id=scope.module_id AND t.learner_id=scope.learner_id AND t.withdrawn_at IS NULL;
 IF FOUND THEN RETURN p_id; END IF;
 -- A lost response may be retried, but only from the same current scope.
 IF EXISTS (SELECT 1 FROM public.unipathway_tuition_reports t
            WHERE t.id=p_id AND t.plan_id=p_plan AND t.tenant_id=scope.tenant_id
              AND t.module_id=scope.module_id AND t.learner_id=scope.learner_id
              AND t.withdrawn_at IS NOT NULL) THEN
   RETURN p_id;
 END IF;
 RAISE EXCEPTION 'Tuition report access is unavailable' USING ERRCODE='42501';
END
$fn$;
REVOKE ALL ON FUNCTION public.withdraw_unipathway_tuition_report(uuid,uuid)
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.withdraw_unipathway_tuition_report(uuid,uuid)
 TO authenticated;

-- Only the verified learner can opt in each already verified, explicitly
-- shared guardian relationship. No legacy grant is converted automatically.
CREATE FUNCTION public.set_unipathway_tuition_report_share(p_plan uuid,p_link uuid,p_share boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE scope record; guardian_link public.parent_student_links;
BEGIN
 SELECT * INTO scope FROM unipathway_acl.tuition_report_scope(p_plan);
 IF NOT FOUND OR scope.lane IS DISTINCT FROM 'family' OR scope.learner_id IS DISTINCT FROM auth.uid()
    OR p_share IS NULL THEN
   RAISE EXCEPTION 'Tuition report sharing is unavailable' USING ERRCODE='42501';
 END IF;
 -- Use the existing guardian-share lock order. The baseline share's FK
 -- serializes insert vs removal, and cascades consent on removal.
 SELECT * INTO guardian_link FROM public.parent_student_links l
 WHERE l.id=p_link AND l.student_id=scope.learner_id AND l.tenant_id=scope.tenant_id
 FOR UPDATE;
 IF NOT FOUND THEN
   RAISE EXCEPTION 'Tuition report sharing is unavailable' USING ERRCODE='42501';
 END IF;
 IF NOT p_share THEN
   DELETE FROM public.unipathway_tuition_report_shares r WHERE r.plan_id=p_plan AND r.link_id=p_link;
   RETURN;
 END IF;
 IF guardian_link.verified IS NOT TRUE OR NOT EXISTS (
   SELECT 1 FROM public.profiles p JOIN public.user_roles u ON u.user_id=p.user_id
   WHERE p.user_id=guardian_link.parent_id AND p.tenant_id=scope.tenant_id
     AND u.tenant_id=scope.tenant_id AND u.role::text='parent_guardian'
 ) OR NOT EXISTS (
   SELECT 1 FROM public.unipathway_learning_shares s WHERE s.plan_id=p_plan AND s.link_id=p_link
 ) THEN
   RAISE EXCEPTION 'Tuition report sharing is unavailable' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.unipathway_tuition_report_shares(plan_id,link_id) VALUES (p_plan,p_link)
 ON CONFLICT (plan_id,link_id) DO NOTHING;
END
$fn$;

CREATE FUNCTION public.get_unipathway_tuition_report_share_options(p_plan uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE scope record; result jsonb;
BEGIN
 SELECT * INTO scope FROM unipathway_acl.tuition_report_scope(p_plan);
 IF NOT FOUND OR scope.lane IS DISTINCT FROM 'family' OR scope.learner_id IS DISTINCT FROM auth.uid() THEN
   RAISE EXCEPTION 'Tuition report sharing is unavailable' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',p.full_name,'shared',r.link_id IS NOT NULL)
                           ORDER BY p.full_name,l.id),'[]'::jsonb) INTO result
 FROM public.unipathway_learning_shares s
 JOIN public.parent_student_links l ON l.id=s.link_id
 JOIN public.profiles p ON p.user_id=l.parent_id AND p.tenant_id=l.tenant_id
 LEFT JOIN public.unipathway_tuition_report_shares r ON r.plan_id=s.plan_id AND r.link_id=s.link_id
 WHERE s.plan_id=p_plan AND l.student_id=scope.learner_id AND l.tenant_id=scope.tenant_id
   AND l.verified IS TRUE AND EXISTS (
     SELECT 1 FROM public.user_roles u WHERE u.user_id=l.parent_id
       AND u.tenant_id=l.tenant_id AND u.role::text='parent_guardian'
   );
 RETURN result;
END
$fn$;

CREATE FUNCTION public.get_unipathway_tuition_director_roster()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE centre uuid; result jsonb;
BEGIN
 SELECT p.tenant_id INTO centre
 FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.user_id AND (
   (ur.tenant_id=p.tenant_id AND ur.role::text<>'superadmin') OR
   (ur.tenant_id IS NULL AND ur.role::text='superadmin')
 )
 WHERE p.user_id=auth.uid() AND p.tenant_id IS NOT NULL
 GROUP BY p.tenant_id HAVING count(DISTINCT ur.role)=1 AND min(ur.role::text)='centre_director';
 IF NOT FOUND THEN
   RAISE EXCEPTION 'Tuition report access is unavailable' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'module_title',m.title,'student_name',s.full_name)
                           ORDER BY m.title,s.full_name,p.id),'[]'::jsonb) INTO result
 FROM public.unipathway_learning_plans p
 JOIN public.modules m ON m.id=p.module_id AND m.tenant_id=centre
 JOIN public.profiles s ON s.user_id=p.student_id AND s.tenant_id=centre
 CROSS JOIN LATERAL unipathway_acl.tuition_report_scope(p.id) authorised
 WHERE authorised.lane='director';
 RETURN result;
END
$fn$;

REVOKE ALL ON FUNCTION public.set_unipathway_tuition_report_share(uuid,uuid,boolean),
 public.get_unipathway_tuition_report_share_options(uuid),public.get_unipathway_tuition_director_roster()
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_unipathway_tuition_report_share(uuid,uuid,boolean),
 public.get_unipathway_tuition_report_share_options(uuid),public.get_unipathway_tuition_director_roster()
 TO authenticated;

REVOKE ALL ON FUNCTION public.get_unipathway_tuition_reports(uuid),
 public.add_unipathway_tuition_report(uuid,uuid,text,text,text,text,text,text)
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_unipathway_tuition_reports(uuid),
 public.add_unipathway_tuition_report(uuid,uuid,text,text,text,text,text,text)
 TO authenticated;
