SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
-- Reviewed one-time activation: stop on drift or partial installation.
DO $preflight$
DECLARE name text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('unipathway-onboarding-forward-v1',0));
 FOREACH name IN ARRAY ARRAY['public.tenants','public.profiles','public.user_roles','public.modules','public.student_enrolments','auth.users'] LOOP
  IF to_regclass(name) IS NULL THEN RAISE EXCEPTION 'Missing onboarding prerequisite: %',name; END IF;
 END LOOP;
 IF to_regprocedure('public.get_user_tenant_id(uuid)') IS NULL OR to_regprocedure('auth.uid()') IS NULL OR to_regprocedure('unipathway_acl.manager(uuid)') IS NULL THEN RAISE EXCEPTION 'Missing verified tenant or academic manager helper'; END IF;
 FOREACH name IN ARRAY ARRAY['onboarding_application_drafts','onboarding_module_registrations','onboarding_teaching_reviews','onboarding_application_events'] LOOP
  IF to_regclass('public.'||name) IS NOT NULL THEN RAISE EXCEPTION 'Partial or existing onboarding installation: %; reconcile manually',name; END IF;
 END LOOP;
 IF to_regprocedure('public.record_onboarding_module_registration(uuid,uuid,text)') IS NOT NULL
 OR to_regprocedure('public.review_onboarding_teaching_competency(uuid,integer,jsonb,text,text)') IS NOT NULL
 OR to_regprocedure('public.record_onboarding_application_event(uuid,text,jsonb,text,text)') IS NOT NULL
 OR to_regprocedure('public.get_onboarding_application_status(uuid,text)') IS NOT NULL THEN RAISE EXCEPTION 'Existing onboarding RPC; reconcile manually'; END IF;
 IF to_regclass('supabase_migrations.schema_migrations') IS NOT NULL THEN
  IF EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE version::text IN ('20261124101500','20261124120000','20261124131500','20261124133000','20261124134500')) THEN RAISE EXCEPTION 'Onboarding ledger entries already exist; reconcile schema before proceeding'; END IF;
 END IF;
 -- Only the missing caller-only helper is bootstrapped, not historic policies.
 IF to_regprocedure('public.current_unipathway_tenant_id()') IS NULL THEN
  EXECUTE $create$CREATE FUNCTION public.current_unipathway_tenant_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$ SELECT public.get_user_tenant_id(auth.uid()) $body$ $create$;
  REVOKE ALL ON FUNCTION public.current_unipathway_tenant_id() FROM PUBLIC,anon;
  GRANT EXECUTE ON FUNCTION public.current_unipathway_tenant_id() TO authenticated;
 END IF;
END $preflight$;

-- 20261124101500_onboarding_application_drafts.sql
-- Applicant-owned drafts; verification decisions remain in existing KYC workflow.
create table public.onboarding_application_drafts (
 user_id uuid not null REFERENCES public.profiles(user_id) on delete cascade,
 tenant_id uuid not null,
 kind text not null check (kind in ('student','lecturer')),
 answers jsonb not null default '{}' check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=40000),
 updated_at timestamptz not null default now(),
 primary key(user_id,tenant_id,kind)
);
alter table public.onboarding_application_drafts enable row level security;
revoke all on public.onboarding_application_drafts from anon,authenticated;
grant select,insert,update on public.onboarding_application_drafts to authenticated;
create policy "own application drafts" on public.onboarding_application_drafts for all to authenticated
using (user_id=auth.uid() and tenant_id=public.current_unipathway_tenant_id())
with check (user_id=auth.uid() and tenant_id=public.current_unipathway_tenant_id()
and ((kind='student' and public.has_role(auth.uid(),'student'::app_role)) or (kind='lecturer' and public.has_role(auth.uid(),'lecturer'::app_role))));
create policy "authorised application review" on public.onboarding_application_drafts for select to authenticated
using (tenant_id=public.current_unipathway_tenant_id() and
(exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.tenant_id=onboarding_application_drafts.tenant_id and r.role::text='centre_director') or public.has_role(auth.uid(),'superadmin'::app_role)
or (kind='student' and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.tenant_id=onboarding_application_drafts.tenant_id and r.role::text='admissions_admin'))));

-- 20261124120000_onboarding_module_registrations.sql
-- Explicit module registration records; these do not change existing LMS access.
CREATE TABLE public.onboarding_module_registrations (
 enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE CASCADE,
 module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 status text NOT NULL CHECK(status IN ('registered','withdrawn','exempt')),
 recorded_by uuid NOT NULL REFERENCES public.profiles(user_id),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(enrolment_id,module_id)
);
ALTER TABLE public.onboarding_module_registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.onboarding_module_registrations FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.onboarding_module_registrations TO authenticated;
CREATE POLICY "centre registration read" ON public.onboarding_module_registrations FOR SELECT TO authenticated USING (
 tenant_id=public.current_unipathway_tenant_id()
 AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.id=enrolment_id AND e.tenant_id=onboarding_module_registrations.tenant_id
 AND (e.student_id=auth.uid() OR unipathway_acl.manager(e.tenant_id)))
);
CREATE FUNCTION public.record_onboarding_module_registration(p_enrolment uuid,p_module uuid,p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.student_enrolments%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 SELECT * INTO e FROM public.student_enrolments WHERE id=p_enrolment FOR UPDATE;
 IF NOT FOUND OR auth.uid() IS NULL OR e.tenant_id IS DISTINCT FROM public.current_unipathway_tenant_id()
 OR NOT unipathway_acl.manager(e.tenant_id) OR e.status<>'active'
 OR p_status IS NULL OR p_status NOT IN ('registered','withdrawn','exempt')
 OR NOT EXISTS(SELECT 1 FROM public.modules m WHERE m.id=p_module AND m.tenant_id=e.tenant_id AND m.programme_id=e.programme_id)
 THEN RAISE EXCEPTION 'Authorised active enrolment and matching module required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.onboarding_module_registrations(enrolment_id,module_id,tenant_id,status,recorded_by,recorded_at)
 VALUES(e.id,p_module,e.tenant_id,p_status,auth.uid(),now())
 ON CONFLICT(enrolment_id,module_id) DO UPDATE SET status=excluded.status,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at;
END $$;
REVOKE ALL ON FUNCTION public.record_onboarding_module_registration(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_onboarding_module_registration(uuid,uuid,text) TO authenticated;

-- 20261124131500_onboarding_teaching_reviews.sql
-- Independent, append-only review of a particular teaching declaration.
CREATE TABLE public.onboarding_teaching_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 lecturer_id uuid NOT NULL REFERENCES public.profiles(user_id),
 slot integer NOT NULL CHECK(slot BETWEEN 1 AND 20),
 subject text NOT NULL, framework text NOT NULL, maximum_level text NOT NULL,
 declaration jsonb NOT NULL,
 decision text NOT NULL CHECK(decision IN ('approved','rejected','revoked')),
 evidence_reference text NOT NULL CHECK(length(trim(evidence_reference)) BETWEEN 5 AND 1000),
 reviewed_by uuid NOT NULL REFERENCES public.profiles(user_id),
 reviewed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.onboarding_teaching_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.onboarding_teaching_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.onboarding_teaching_reviews TO authenticated;
CREATE POLICY "teaching review read" ON public.onboarding_teaching_reviews FOR SELECT TO authenticated USING (
 tenant_id=public.current_unipathway_tenant_id() AND
 (lecturer_id=auth.uid() OR public.has_role(auth.uid(),'superadmin'::app_role) OR EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=onboarding_teaching_reviews.tenant_id AND r.role::text='centre_director')));
CREATE FUNCTION public.review_onboarding_teaching_competency(p_lecturer uuid,p_slot integer,p_declaration jsonb,p_decision text,p_evidence text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.onboarding_application_drafts%ROWTYPE; prefix text; snapshot jsonb; t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.current_unipathway_tenant_id();
 IF auth.uid() IS NULL OR t IS NULL OR auth.uid()=p_lecturer OR
 NOT (public.has_role(auth.uid(),'superadmin'::public.app_role) OR EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text='centre_director')) OR
 p_slot IS NULL OR p_slot NOT BETWEEN 1 AND 20 OR p_decision IS NULL OR p_decision NOT IN ('approved','rejected','revoked') OR
 p_evidence IS NULL OR length(trim(p_evidence)) NOT BETWEEN 5 AND 1000
 THEN RAISE EXCEPTION 'Independent authorised review and evidence required' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.onboarding_application_drafts WHERE user_id=p_lecturer AND tenant_id=t AND kind='lecturer' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Teaching declaration unavailable' USING ERRCODE='42501'; END IF;
 prefix:='Competency '||p_slot||' — ';
 snapshot:=jsonb_build_object('subject',coalesce(d.answers->>(prefix||'Subject'),''),'framework',coalesce(d.answers->>(prefix||'Curriculum / awarding body'),''),'level',coalesce(d.answers->>(prefix||'Maximum level / grade'),''),'experience',coalesce(d.answers->>(prefix||'Relevant qualification or experience'),''));
 IF snapshot IS DISTINCT FROM p_declaration OR length(trim(snapshot->>'subject'))=0 OR length(trim(snapshot->>'level'))=0 OR length(trim(snapshot->>'framework'))=0
 THEN RAISE EXCEPTION 'Complete current declaration required; refresh before reviewing' USING ERRCODE='40001'; END IF;
 INSERT INTO public.onboarding_teaching_reviews(tenant_id,lecturer_id,slot,subject,framework,maximum_level,declaration,decision,evidence_reference,reviewed_by)
 VALUES(t,p_lecturer,p_slot,snapshot->>'subject',snapshot->>'framework',snapshot->>'level',snapshot,p_decision,trim(p_evidence),auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.review_onboarding_teaching_competency(uuid,integer,jsonb,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_onboarding_teaching_competency(uuid,integer,jsonb,text,text) TO authenticated;
CREATE INDEX onboarding_teaching_reviews_lookup ON public.onboarding_teaching_reviews(tenant_id,lecturer_id,slot,reviewed_at DESC);

-- 20261124133000_onboarding_application_events.sql
-- Submission and screening are separate from KYC, formal enrolment and appointment.
CREATE TABLE public.onboarding_application_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 kind text NOT NULL CHECK(kind IN ('student','lecturer')),
 snapshot jsonb NOT NULL,
 action text NOT NULL CHECK(action IN ('submitted','screened','changes_requested','declined')),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=1000),
 actor_id uuid NOT NULL REFERENCES public.profiles(user_id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.onboarding_application_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.onboarding_application_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.onboarding_application_events TO authenticated;
CREATE POLICY "application event read" ON public.onboarding_application_events FOR SELECT TO authenticated USING (
 tenant_id=public.current_unipathway_tenant_id() AND
 (user_id=auth.uid() OR public.has_role(auth.uid(),'superadmin'::app_role) OR EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=onboarding_application_events.tenant_id
 AND (r.role::text='centre_director' OR (onboarding_application_events.kind='student' AND r.role::text='admissions_admin')))));
CREATE FUNCTION public.record_onboarding_application_event(p_user uuid,p_kind text,p_snapshot jsonb,p_action text,p_note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.onboarding_application_drafts%ROWTYPE; prior text; t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.current_unipathway_tenant_id();
 IF auth.uid() IS NULL OR t IS NULL OR p_kind IS NULL OR p_kind NOT IN ('student','lecturer') OR p_action IS NULL OR p_action NOT IN ('submitted','screened','changes_requested','declined') OR p_note IS NULL OR length(p_note)>1000 THEN
 RAISE EXCEPTION 'Invalid application action' USING ERRCODE='42501'; END IF;
 IF p_action='submitted' THEN
 IF auth.uid() IS DISTINCT FROM p_user OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text=p_kind) THEN RAISE EXCEPTION 'Applicant role required' USING ERRCODE='42501'; END IF;
 ELSE
 IF auth.uid()=p_user OR NOT (public.has_role(auth.uid(),'superadmin'::public.app_role) OR EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND (r.role::text='centre_director' OR (p_kind='student' AND r.role::text='admissions_admin')))) OR length(trim(p_note))<5 THEN RAISE EXCEPTION 'Independent reviewer and note required' USING ERRCODE='42501'; END IF;
 END IF;
 SELECT * INTO d FROM public.onboarding_application_drafts WHERE user_id=p_user AND tenant_id=t AND kind=p_kind FOR UPDATE;
 IF NOT FOUND OR d.answers IS DISTINCT FROM p_snapshot OR length(trim(coalesce(d.answers->>'Full legal name','')))=0 OR length(trim(coalesce(d.answers->>'Email','')))=0 THEN RAISE EXCEPTION 'Save complete current application first' USING ERRCODE='40001'; END IF;
 SELECT action INTO prior FROM public.onboarding_application_events WHERE user_id=p_user AND tenant_id=t AND kind=p_kind AND snapshot=p_snapshot ORDER BY created_at DESC,id DESC LIMIT 1;
 IF p_action='submitted' AND prior='submitted' THEN RETURN; END IF;
 IF p_action<>'submitted' AND prior IS DISTINCT FROM 'submitted' THEN RAISE EXCEPTION 'Current application must be submitted before screening' USING ERRCODE='40001'; END IF;
 INSERT INTO public.onboarding_application_events(user_id,tenant_id,kind,snapshot,action,note,actor_id) VALUES(p_user,t,p_kind,p_snapshot,p_action,trim(p_note),auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.record_onboarding_application_event(uuid,text,jsonb,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_onboarding_application_event(uuid,text,jsonb,text,text) TO authenticated;
CREATE INDEX onboarding_application_event_lookup ON public.onboarding_application_events(tenant_id,user_id,kind,created_at DESC);

-- 20261124134500_onboarding_application_status.sql
-- Return only the latest screening metadata for the current saved application.
CREATE FUNCTION public.get_onboarding_application_status(p_user uuid,p_kind text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; d public.onboarding_application_drafts%ROWTYPE; ev public.onboarding_application_events%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.current_unipathway_tenant_id();
 IF auth.uid() IS NULL OR t IS NULL OR p_kind IS NULL OR p_kind NOT IN ('student','lecturer') OR NOT (
 auth.uid()=p_user OR public.has_role(auth.uid(),'superadmin'::public.app_role) OR EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND (r.role::text='centre_director' OR (p_kind='student' AND r.role::text='admissions_admin'))))
 THEN RAISE EXCEPTION 'Application access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.onboarding_application_drafts WHERE user_id=p_user AND tenant_id=t AND kind=p_kind;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','draft','current',false); END IF;
 SELECT * INTO ev FROM public.onboarding_application_events WHERE user_id=p_user AND tenant_id=t AND kind=p_kind ORDER BY created_at DESC,id DESC LIMIT 1;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','draft','current',false); END IF;
 RETURN jsonb_build_object('status',CASE WHEN ev.snapshot=d.answers THEN ev.action ELSE 'draft' END,'current',ev.snapshot=d.answers,'previousStatus',ev.action,'note',ev.note,'recordedAt',ev.created_at);
END $$;
REVOKE ALL ON FUNCTION public.get_onboarding_application_status(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_onboarding_application_status(uuid,text) TO authenticated;

-- Exact current-centre membership, not a broadly inherited legacy role.
CREATE OR REPLACE FUNCTION unipathway_acl.onboarding_role(t uuid,allowed text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND t IS NOT NULL AND t=public.get_user_tenant_id(auth.uid())
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid()
 AND r.role::text=ANY(allowed) AND ((r.role::text='superadmin' AND r.tenant_id IS NULL) OR (r.role::text<>'superadmin' AND r.tenant_id=t)))
$$;
REVOKE ALL ON FUNCTION unipathway_acl.onboarding_role(uuid,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_acl.onboarding_role(uuid,text[]) TO authenticated;
REVOKE ALL ON public.onboarding_application_drafts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.onboarding_application_drafts TO authenticated;
DROP POLICY "own application drafts" ON public.onboarding_application_drafts;
DROP POLICY "authorised application review" ON public.onboarding_application_drafts;
CREATE POLICY "verified applicant or reviewer read" ON public.onboarding_application_drafts FOR SELECT TO authenticated USING(
 (user_id=auth.uid() AND unipathway_acl.onboarding_role(tenant_id,ARRAY[kind]))
 OR unipathway_acl.onboarding_role(tenant_id,ARRAY['superadmin','centre_director'])
 OR (kind='student' AND unipathway_acl.onboarding_role(tenant_id,ARRAY['admissions_admin'])));
CREATE POLICY "verified applicant insert" ON public.onboarding_application_drafts FOR INSERT TO authenticated WITH CHECK(
 user_id=auth.uid() AND unipathway_acl.onboarding_role(tenant_id,ARRAY[kind]));
CREATE POLICY "verified applicant update" ON public.onboarding_application_drafts FOR UPDATE TO authenticated USING(
 user_id=auth.uid() AND unipathway_acl.onboarding_role(tenant_id,ARRAY[kind])) WITH CHECK(
 user_id=auth.uid() AND unipathway_acl.onboarding_role(tenant_id,ARRAY[kind]));
CREATE FUNCTION unipathway_acl.onboarding_draft_identity() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' THEN
  IF ROW(NEW.user_id,NEW.tenant_id,NEW.kind) IS DISTINCT FROM ROW(OLD.user_id,OLD.tenant_id,OLD.kind) THEN RAISE EXCEPTION 'Application identity cannot be changed' USING ERRCODE='42501'; END IF;
 END IF;
 NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION unipathway_acl.onboarding_draft_identity() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER onboarding_draft_identity BEFORE INSERT OR UPDATE ON public.onboarding_application_drafts FOR EACH ROW EXECUTE FUNCTION unipathway_acl.onboarding_draft_identity();
DROP POLICY "teaching review read" ON public.onboarding_teaching_reviews;
CREATE POLICY "verified teaching review read" ON public.onboarding_teaching_reviews FOR SELECT TO authenticated USING(
 (lecturer_id=auth.uid() AND unipathway_acl.onboarding_role(tenant_id,ARRAY['lecturer']))
 OR unipathway_acl.onboarding_role(tenant_id,ARRAY['superadmin','centre_director']));
DROP POLICY "application event read" ON public.onboarding_application_events;
CREATE POLICY "verified application event read" ON public.onboarding_application_events FOR SELECT TO authenticated USING(
 (user_id=auth.uid() AND unipathway_acl.onboarding_role(tenant_id,ARRAY[kind]))
 OR unipathway_acl.onboarding_role(tenant_id,ARRAY['superadmin','centre_director'])
 OR (kind='student' AND unipathway_acl.onboarding_role(tenant_id,ARRAY['admissions_admin'])));
DROP POLICY "centre registration read" ON public.onboarding_module_registrations;
CREATE POLICY "verified centre registration read" ON public.onboarding_module_registrations FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.id=enrolment_id AND e.tenant_id=onboarding_module_registrations.tenant_id
 AND ((e.student_id=auth.uid() AND unipathway_acl.onboarding_role(e.tenant_id,ARRAY['student']))
 OR unipathway_acl.onboarding_role(e.tenant_id,ARRAY['superadmin','centre_director','programme_leader']))));

CREATE OR REPLACE FUNCTION public.record_onboarding_module_registration(p_enrolment uuid,p_module uuid,p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.student_enrolments%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 SELECT * INTO e FROM public.student_enrolments WHERE id=p_enrolment FOR UPDATE;
 IF NOT FOUND OR auth.uid() IS NULL OR e.tenant_id IS DISTINCT FROM public.current_unipathway_tenant_id()
 OR NOT unipathway_acl.onboarding_role(e.tenant_id,ARRAY['superadmin','centre_director','programme_leader']) OR e.status<>'active'
 OR p_status IS NULL OR p_status NOT IN ('registered','withdrawn','exempt')
 OR NOT EXISTS(SELECT 1 FROM public.modules m WHERE m.id=p_module AND m.tenant_id=e.tenant_id AND m.programme_id=e.programme_id)
 THEN RAISE EXCEPTION 'Authorised active enrolment and matching module required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.onboarding_module_registrations(enrolment_id,module_id,tenant_id,status,recorded_by,recorded_at)
 VALUES(e.id,p_module,e.tenant_id,p_status,auth.uid(),now())
 ON CONFLICT(enrolment_id,module_id) DO UPDATE SET status=excluded.status,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at;
END $$;


CREATE OR REPLACE FUNCTION public.review_onboarding_teaching_competency(p_lecturer uuid,p_slot integer,p_declaration jsonb,p_decision text,p_evidence text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.onboarding_application_drafts%ROWTYPE; prefix text; snapshot jsonb; t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.current_unipathway_tenant_id();
 IF auth.uid() IS NULL OR t IS NULL OR auth.uid()=p_lecturer OR
 NOT unipathway_acl.onboarding_role(t,ARRAY['superadmin','centre_director']) OR
 p_slot IS NULL OR p_slot NOT BETWEEN 1 AND 20 OR p_decision IS NULL OR p_decision NOT IN ('approved','rejected','revoked') OR
 p_evidence IS NULL OR length(trim(p_evidence)) NOT BETWEEN 5 AND 1000
 THEN RAISE EXCEPTION 'Independent authorised review and evidence required' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.onboarding_application_drafts WHERE user_id=p_lecturer AND tenant_id=t AND kind='lecturer' FOR UPDATE;
 IF NOT FOUND OR (p_decision='approved' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p_lecturer AND r.tenant_id=t AND r.role::text='lecturer')) THEN RAISE EXCEPTION 'Teaching declaration unavailable' USING ERRCODE='42501'; END IF;
 prefix:='Competency '||p_slot||' — ';
 snapshot:=jsonb_build_object('subject',coalesce(d.answers->>(prefix||'Subject'),''),'framework',coalesce(d.answers->>(prefix||'Curriculum / awarding body'),''),'level',coalesce(d.answers->>(prefix||'Maximum level / grade'),''),'experience',coalesce(d.answers->>(prefix||'Relevant qualification or experience'),''));
 IF snapshot IS DISTINCT FROM p_declaration OR length(trim(snapshot->>'subject'))=0 OR length(trim(snapshot->>'level'))=0 OR length(trim(snapshot->>'framework'))=0
 THEN RAISE EXCEPTION 'Complete current declaration required; refresh before reviewing' USING ERRCODE='40001'; END IF;
 INSERT INTO public.onboarding_teaching_reviews(tenant_id,lecturer_id,slot,subject,framework,maximum_level,declaration,decision,evidence_reference,reviewed_by)
 VALUES(t,p_lecturer,p_slot,snapshot->>'subject',snapshot->>'framework',snapshot->>'level',snapshot,p_decision,trim(p_evidence),auth.uid());
END $$;


CREATE OR REPLACE FUNCTION public.record_onboarding_application_event(p_user uuid,p_kind text,p_snapshot jsonb,p_action text,p_note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.onboarding_application_drafts%ROWTYPE; prior text; t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.current_unipathway_tenant_id();
 IF auth.uid() IS NULL OR t IS NULL OR p_kind IS NULL OR p_kind NOT IN ('student','lecturer') OR p_action IS NULL OR p_action NOT IN ('submitted','screened','changes_requested','declined') OR p_note IS NULL OR length(p_note)>1000 THEN
 RAISE EXCEPTION 'Invalid application action' USING ERRCODE='42501'; END IF;
 IF p_action='submitted' THEN
 IF auth.uid() IS DISTINCT FROM p_user OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text=p_kind) THEN RAISE EXCEPTION 'Applicant role required' USING ERRCODE='42501'; END IF;
 ELSE
 IF auth.uid()=p_user OR NOT (unipathway_acl.onboarding_role(t,ARRAY['superadmin','centre_director']) OR (p_kind='student' AND unipathway_acl.onboarding_role(t,ARRAY['admissions_admin']))) OR length(trim(p_note))<5 THEN RAISE EXCEPTION 'Independent reviewer and note required' USING ERRCODE='42501'; END IF;
 END IF;
 SELECT * INTO d FROM public.onboarding_application_drafts WHERE user_id=p_user AND tenant_id=t AND kind=p_kind FOR UPDATE;
 IF NOT FOUND OR d.answers IS DISTINCT FROM p_snapshot OR length(trim(coalesce(d.answers->>'Full legal name','')))=0 OR length(trim(coalesce(d.answers->>'Email','')))=0 THEN RAISE EXCEPTION 'Save complete current application first' USING ERRCODE='40001'; END IF;
 SELECT action INTO prior FROM public.onboarding_application_events WHERE user_id=p_user AND tenant_id=t AND kind=p_kind AND snapshot=p_snapshot ORDER BY created_at DESC,id DESC LIMIT 1;
 IF p_action='submitted' AND prior='submitted' THEN RETURN; END IF;
 IF p_action<>'submitted' AND prior IS DISTINCT FROM 'submitted' THEN RAISE EXCEPTION 'Current application must be submitted before screening' USING ERRCODE='40001'; END IF;
 INSERT INTO public.onboarding_application_events(user_id,tenant_id,kind,snapshot,action,note,actor_id) VALUES(p_user,t,p_kind,p_snapshot,p_action,trim(p_note),auth.uid());
END $$;


CREATE OR REPLACE FUNCTION public.get_onboarding_application_status(p_user uuid,p_kind text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; d public.onboarding_application_drafts%ROWTYPE; ev public.onboarding_application_events%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.current_unipathway_tenant_id();
 IF auth.uid() IS NULL OR t IS NULL OR p_kind IS NULL OR p_kind NOT IN ('student','lecturer') OR NOT (
 (auth.uid()=p_user AND unipathway_acl.onboarding_role(t,ARRAY[p_kind])) OR unipathway_acl.onboarding_role(t,ARRAY['superadmin','centre_director']) OR (p_kind='student' AND unipathway_acl.onboarding_role(t,ARRAY['admissions_admin'])))
 THEN RAISE EXCEPTION 'Application access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.onboarding_application_drafts WHERE user_id=p_user AND tenant_id=t AND kind=p_kind;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','draft','current',false); END IF;
 SELECT * INTO ev FROM public.onboarding_application_events WHERE user_id=p_user AND tenant_id=t AND kind=p_kind ORDER BY created_at DESC,id DESC LIMIT 1;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','draft','current',false); END IF;
 RETURN jsonb_build_object('status',CASE WHEN ev.snapshot=d.answers THEN ev.action ELSE 'draft' END,'current',ev.snapshot=d.answers,'previousStatus',ev.action,'note',ev.note,'recordedAt',ev.created_at);
END $$;


NOTIFY pgrst,'reload schema';

CREATE POLICY unipathway_approved_mfa_session ON public.onboarding_application_drafts AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.onboarding_module_registrations AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.onboarding_teaching_reviews AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.onboarding_application_events AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
-- Controlled forward candidate. Requires accepted onboarding review and core learning schemas.
CREATE SCHEMA unipathway_module_allocation;
REVOKE ALL ON SCHEMA unipathway_module_allocation FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_module_allocation TO authenticated;
CREATE TABLE unipathway_module_allocation.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reads_enabled boolean NOT NULL DEFAULT false,writes_enabled boolean NOT NULL DEFAULT false,
 CHECK(NOT writes_enabled OR reads_enabled)
);
INSERT INTO unipathway_module_allocation.activation_gate DEFAULT VALUES;
CREATE TABLE unipathway_module_allocation.decisions(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 module_id uuid NOT NULL REFERENCES public.modules(id),previous_lecturer uuid REFERENCES public.profiles(user_id),
 lecturer_id uuid REFERENCES public.profiles(user_id),review_id uuid REFERENCES public.onboarding_teaching_reviews(id),
 module_scope jsonb NOT NULL CHECK(jsonb_typeof(module_scope)='object'),declaration jsonb,
 expected_updated_at timestamptz NOT NULL,decision_note text NOT NULL CHECK(length(btrim(decision_note)) BETWEEN 5 AND 1000),
 recorded_by uuid NOT NULL REFERENCES public.profiles(user_id),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),transaction_id bigint NOT NULL,
 CHECK((lecturer_id IS NULL AND review_id IS NULL AND declaration IS NULL) OR
 (lecturer_id IS NOT NULL AND review_id IS NOT NULL AND declaration IS NOT NULL AND lecturer_id<>recorded_by))
);
CREATE INDEX allocation_module_history ON unipathway_module_allocation.decisions(tenant_id,module_id,recorded_at DESC,id);
ALTER TABLE unipathway_module_allocation.activation_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_module_allocation.decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_module_allocation FROM PUBLIC,anon,authenticated;
CREATE FUNCTION unipathway_module_allocation.manager(t uuid,u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT u IS NOT NULL AND t IS NOT NULL AND public.get_user_tenant_id(u)=t AND EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=u AND ((r.role::text='centre_director' AND r.tenant_id=t) OR (r.role::text='superadmin' AND r.tenant_id IS NULL)))
$$;
CREATE FUNCTION unipathway_module_allocation.actor(p_write boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.get_user_tenant_id(auth.uid());
 IF NOT coalesce(unipathway_module_allocation.manager(t,auth.uid()),false) THEN RAISE EXCEPTION 'Verified centre director or selected-centre owner required' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM unipathway_module_allocation.activation_gate g WHERE g.singleton AND g.reads_enabled AND (NOT p_write OR g.writes_enabled)) THEN RAISE EXCEPTION 'Reviewed allocation is not activated' USING ERRCODE='55000'; END IF;
 RETURN t;
END $$;
CREATE FUNCTION unipathway_module_allocation.scope(m public.modules) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('module_id',m.id,'programme_id',p.id,'module_title',m.title,'module_code',m.code,'programme_title',p.title,'level',p.level,'awarding_body',p.awarding_body)
 FROM public.programmes p WHERE p.id=m.programme_id AND p.tenant_id=m.tenant_id
$$;
CREATE FUNCTION unipathway_module_allocation.current_review(t uuid,u uuid,rid uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE r public.onboarding_teaching_reviews%ROWTYPE; d jsonb; prefix text; snapshot jsonb;
BEGIN
 IF u IS NULL OR rid IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles v ON v.user_id=p.user_id AND v.tenant_id=p.tenant_id WHERE p.user_id=u AND p.tenant_id=t AND v.role::text='lecturer') THEN RETURN NULL; END IF;
 SELECT * INTO r FROM public.onboarding_teaching_reviews WHERE id=rid AND tenant_id=t AND lecturer_id=u;
 IF NOT FOUND OR r.decision<>'approved' OR r.reviewed_by=u OR NOT coalesce(unipathway_module_allocation.manager(t,r.reviewed_by),false)
 OR EXISTS(SELECT 1 FROM public.onboarding_teaching_reviews later WHERE later.tenant_id=t AND later.lecturer_id=u AND later.slot=r.slot AND ROW(later.reviewed_at,later.id)>ROW(r.reviewed_at,r.id)) THEN RETURN NULL; END IF;
 SELECT answers INTO d FROM public.onboarding_application_drafts WHERE tenant_id=t AND user_id=u AND kind='lecturer';
 IF NOT FOUND THEN RETURN NULL; END IF;
 prefix:='Competency '||r.slot||' — ';
 snapshot:=jsonb_build_object('subject',coalesce(d->>(prefix||'Subject'),''),'framework',coalesce(d->>(prefix||'Curriculum / awarding body'),''),'level',coalesce(d->>(prefix||'Maximum level / grade'),''),'experience',coalesce(d->>(prefix||'Relevant qualification or experience'),''));
 IF snapshot IS DISTINCT FROM r.declaration OR r.subject IS DISTINCT FROM snapshot->>'subject' OR r.framework IS DISTINCT FROM snapshot->>'framework' OR r.maximum_level IS DISTINCT FROM snapshot->>'level' OR btrim(snapshot->>'subject')='' OR btrim(snapshot->>'framework')='' OR btrim(snapshot->>'level')='' THEN RETURN NULL; END IF;
 RETURN snapshot;
END $$;
CREATE FUNCTION unipathway_module_allocation.receipt(d unipathway_module_allocation.decisions) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('id',d.id,'tenant_id',d.tenant_id,'module_id',d.module_id,'previous_lecturer',d.previous_lecturer,
 'lecturer_id',d.lecturer_id,'review_id',d.review_id,'module_scope',d.module_scope,'recorded_by',d.recorded_by,'recorded_at',d.recorded_at)
$$;
CREATE FUNCTION unipathway_module_allocation.read_module(p_module uuid,p_lecturer uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;m public.modules%ROWTYPE;s jsonb;people jsonb;reviews jsonb:='[]'::jsonb;d unipathway_module_allocation.decisions%ROWTYPE;verified boolean;
BEGIN
 t:=unipathway_module_allocation.actor(false);
 SELECT * INTO m FROM public.modules WHERE id=p_module AND tenant_id=t;
 IF NOT FOUND THEN RAISE EXCEPTION 'Module unavailable in this centre' USING ERRCODE='42501'; END IF;
 s:=unipathway_module_allocation.scope(m);
 IF s IS NULL THEN RAISE EXCEPTION 'Programme mapping unavailable'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name,x.id),'[]'::jsonb) INTO people FROM(
  SELECT p.user_id AS id,coalesce(nullif(btrim(p.full_name),''),'Lecturer account') AS name FROM public.profiles p
  WHERE p.tenant_id=t AND p.user_id<>auth.uid() AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p.user_id AND r.tenant_id=t AND r.role::text='lecturer')
  ORDER BY p.user_id LIMIT 501
 ) x;
 IF jsonb_array_length(people)>500 THEN RAISE EXCEPTION 'Roster exceeds review limit; request a paginated centre report'; END IF;
 IF p_lecturer IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE x->>'id'=p_lecturer::text) THEN RAISE EXCEPTION 'Lecturer unavailable in this centre'; END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.slot),'[]'::jsonb) INTO reviews FROM(
   SELECT r.id,r.slot,r.subject,r.framework,r.maximum_level,r.reviewed_at
   FROM public.onboarding_teaching_reviews r WHERE r.tenant_id=t AND r.lecturer_id=p_lecturer
   AND unipathway_module_allocation.current_review(t,p_lecturer,r.id) IS NOT NULL
   ORDER BY r.slot LIMIT 21
  ) x;
  IF jsonb_array_length(reviews)>20 THEN RAISE EXCEPTION 'Ambiguous competency history'; END IF;
 END IF;
 SELECT * INTO d FROM unipathway_module_allocation.decisions WHERE tenant_id=t AND module_id=m.id ORDER BY recorded_at DESC,id DESC LIMIT 1;
 verified:=d.id IS NOT NULL AND d.lecturer_id IS NOT DISTINCT FROM m.lecturer_id AND d.module_scope=s AND
 (m.lecturer_id IS NULL OR unipathway_module_allocation.current_review(t,m.lecturer_id,d.review_id) IS NOT DISTINCT FROM d.declaration AND d.declaration IS NOT NULL);
 RETURN jsonb_build_object('tenant_id',t,'module_id',m.id,'current_lecturer',m.lecturer_id,'updated_at',m.updated_at,'module_scope',s,
 'people',people,'selected_lecturer',p_lecturer,'reviews',reviews,'latest_decision',CASE WHEN d.id IS NULL THEN NULL ELSE unipathway_module_allocation.receipt(d) END,'decision_current',coalesce(verified,false),
 'writes_enabled',(SELECT g.writes_enabled FROM unipathway_module_allocation.activation_gate g WHERE g.singleton));
END $$;
-- The private decision row is the transaction-specific authorisation for a module write.
-- No client-set session variable can bypass it.
CREATE FUNCTION unipathway_module_allocation.guard_module() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM unipathway_module_allocation.activation_gate WHERE singleton AND writes_enabled) THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.lecturer_id IS NOT NULL THEN RAISE EXCEPTION 'Create unassigned module before reviewed allocation' USING ERRCODE='42501'; END IF;
  RETURN NEW;
 END IF;
 IF ROW(NEW.tenant_id,NEW.programme_id,NEW.title,NEW.code) IS DISTINCT FROM ROW(OLD.tenant_id,OLD.programme_id,OLD.title,OLD.code) AND (OLD.lecturer_id IS NOT NULL OR NEW.lecturer_id IS NOT NULL) THEN
  RAISE EXCEPTION 'Unassign lecturer before changing the reviewed module scope' USING ERRCODE='42501';
 END IF;
 IF NEW.lecturer_id IS DISTINCT FROM OLD.lecturer_id AND NOT EXISTS(
  SELECT 1 FROM unipathway_module_allocation.decisions a WHERE a.transaction_id=txid_current() AND a.recorded_by=auth.uid()
  AND a.tenant_id=NEW.tenant_id AND a.module_id=NEW.id AND a.previous_lecturer IS NOT DISTINCT FROM OLD.lecturer_id
  AND a.lecturer_id IS NOT DISTINCT FROM NEW.lecturer_id AND a.module_scope=unipathway_module_allocation.scope(NEW)
  AND a.expected_updated_at=OLD.updated_at
 ) THEN RAISE EXCEPTION 'Use the reviewed allocation workflow' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reviewed_module_allocation_guard BEFORE INSERT OR UPDATE OF lecturer_id,tenant_id,programme_id,title,code ON public.modules FOR EACH ROW EXECUTE FUNCTION unipathway_module_allocation.guard_module();

CREATE FUNCTION unipathway_module_allocation.record(p_id uuid,p_module uuid,p_lecturer uuid,p_review uuid,p_expected timestamptz,p_scope jsonb,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;m public.modules%ROWTYPE;d unipathway_module_allocation.decisions%ROWTYPE;s jsonb;decl jsonb;note text;
BEGIN
 t:=unipathway_module_allocation.actor(true);note:=btrim(p_note);
 IF p_id IS NULL OR p_module IS NULL OR p_expected IS NULL OR p_scope IS NULL OR note IS NULL OR length(note) NOT BETWEEN 5 AND 1000
 OR (p_lecturer IS NULL)<>(p_review IS NULL) OR p_lecturer=auth.uid() THEN RAISE EXCEPTION 'Reviewed allocation decision and evidence required'; END IF;
 SELECT * INTO m FROM public.modules WHERE id=p_module AND tenant_id=t FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Module unavailable in this centre' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM unipathway_module_allocation.decisions WHERE id=p_id AND tenant_id=t;
 IF FOUND THEN
  IF ROW(d.module_id,d.lecturer_id,d.review_id,d.expected_updated_at,d.module_scope,d.decision_note,d.recorded_by) IS DISTINCT FROM ROW(p_module,p_lecturer,p_review,p_expected,p_scope,note,auth.uid()) THEN RAISE EXCEPTION 'Existing decision differs; refresh'; END IF;
  RETURN unipathway_module_allocation.receipt(d);
 END IF;
 PERFORM 1 FROM public.programmes p WHERE p.id=m.programme_id AND p.tenant_id=t FOR SHARE;
 s:=unipathway_module_allocation.scope(m);
 IF s IS NULL OR s IS DISTINCT FROM p_scope OR m.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Module changed; reload before recording allocation' USING ERRCODE='40001'; END IF;
 IF p_lecturer IS NOT NULL THEN
  -- Existing competency review RPC locks this same draft before recording decisions.
  PERFORM 1 FROM public.onboarding_application_drafts WHERE tenant_id=t AND user_id=p_lecturer AND kind='lecturer' FOR UPDATE;
  decl:=unipathway_module_allocation.current_review(t,p_lecturer,p_review);
  IF decl IS NULL THEN RAISE EXCEPTION 'Current independent approved competency required' USING ERRCODE='42501'; END IF;
 ELSIF m.lecturer_id IS NULL THEN RAISE EXCEPTION 'Module is already unassigned'; END IF;
 IF m.lecturer_id IS DISTINCT FROM p_lecturer AND EXISTS(
 SELECT 1 FROM public.scheduled_lectures l WHERE l.tenant_id=t AND l.module_id=m.id AND l.is_active AND (l.effective_until IS NULL OR l.effective_until>=(now() AT TIME ZONE 'Asia/Karachi')::date) AND l.lecturer_id IS DISTINCT FROM p_lecturer
 ) THEN RAISE EXCEPTION 'Review and resolve current or future timetable entries before reallocating'; END IF;
 INSERT INTO unipathway_module_allocation.decisions(id,tenant_id,module_id,previous_lecturer,lecturer_id,review_id,module_scope,declaration,expected_updated_at,decision_note,recorded_by,transaction_id)
 VALUES(p_id,t,m.id,m.lecturer_id,p_lecturer,p_review,s,decl,p_expected,note,auth.uid(),txid_current()) RETURNING * INTO d;
 UPDATE public.modules SET lecturer_id=p_lecturer,updated_at=clock_timestamp() WHERE id=m.id AND tenant_id=t;
 RETURN unipathway_module_allocation.receipt(d);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_module_allocation FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_module_allocation.read_module(uuid,uuid),unipathway_module_allocation.record(uuid,uuid,uuid,uuid,timestamptz,jsonb,text) TO authenticated;
CREATE FUNCTION public.get_unipathway_reviewed_allocation(p_module uuid,p_lecturer uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_module_allocation.read_module(p_module,p_lecturer)$$;
CREATE FUNCTION public.record_unipathway_reviewed_allocation(p_id uuid,p_module uuid,p_lecturer uuid,p_review uuid,p_expected timestamptz,p_scope jsonb,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_module_allocation.record(p_id,p_module,p_lecturer,p_review,p_expected,p_scope,p_note)$$;
REVOKE ALL ON FUNCTION public.get_unipathway_reviewed_allocation(uuid,uuid),public.record_unipathway_reviewed_allocation(uuid,uuid,uuid,uuid,timestamptz,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_reviewed_allocation(uuid,uuid),public.record_unipathway_reviewed_allocation(uuid,uuid,uuid,uuid,timestamptz,jsonb,text) TO authenticated;
NOTIFY pgrst,'reload schema';

-- Generic centre wording, never copied learner evidence. Content is immutable after proposal.
CREATE TABLE public.uni_centre_feedback (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 proposed_by uuid NOT NULL REFERENCES public.profiles(user_id),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 80),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 3 AND 2000),
 status text NOT NULL DEFAULT 'proposed' CHECK(status IN ('proposed','approved','withdrawn')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by uuid REFERENCES public.profiles(user_id),reviewed_at timestamptz,review_reference text NOT NULL DEFAULT '',
 CHECK ((status='proposed' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_reference='')
 OR (status<>'proposed' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND length(btrim(review_reference)) BETWEEN 10 AND 1000)),
 CHECK(status<>'approved' OR reviewed_by<>proposed_by)
);
ALTER TABLE public.uni_centre_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "centre feedback scoped readers" ON public.uni_centre_feedback FOR SELECT TO authenticated USING (
 tenant_id=public.get_user_tenant_id(auth.uid()) AND (
 public.has_role(auth.uid(),'iqa_officer'::public.app_role)
 OR (public.has_role(auth.uid(),'assessor'::public.app_role) AND (status='approved' OR proposed_by=auth.uid()))
 ));
REVOKE ALL ON public.uni_centre_feedback FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.uni_centre_feedback TO authenticated;
CREATE INDEX uni_centre_feedback_scope ON public.uni_centre_feedback(tenant_id,status,created_at DESC);
CREATE INDEX uni_centre_feedback_author ON public.uni_centre_feedback(proposed_by);
CREATE INDEX uni_centre_feedback_reviewer ON public.uni_centre_feedback(reviewed_by);

CREATE TABLE public.uni_centre_feedback_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 feedback_id uuid NOT NULL REFERENCES public.uni_centre_feedback(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor_id uuid NOT NULL REFERENCES public.profiles(user_id),
 revision integer NOT NULL CHECK(revision>0),status text NOT NULL CHECK(status IN ('proposed','approved','withdrawn')),
 reference text NOT NULL CHECK(length(btrim(reference)) BETWEEN 10 AND 1000),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(feedback_id,revision)
);
ALTER TABLE public.uni_centre_feedback_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "centre feedback visible audit" ON public.uni_centre_feedback_events FOR SELECT TO authenticated USING (
 tenant_id=public.get_user_tenant_id(auth.uid()) AND EXISTS(SELECT 1 FROM public.uni_centre_feedback f WHERE f.id=uni_centre_feedback_events.feedback_id AND f.tenant_id=uni_centre_feedback_events.tenant_id)
 );
REVOKE ALL ON public.uni_centre_feedback_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.uni_centre_feedback_events TO authenticated;
CREATE INDEX uni_centre_feedback_events_tenant ON public.uni_centre_feedback_events(tenant_id);
CREATE INDEX uni_centre_feedback_events_actor ON public.uni_centre_feedback_events(actor_id);

CREATE FUNCTION public.propose_uni_centre_feedback(p_request uuid,p_title text,p_body text)
RETURNS public.uni_centre_feedback LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE centre uuid:=public.get_user_tenant_id(auth.uid());f public.uni_centre_feedback%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR centre IS NULL OR NOT public.has_role(auth.uid(),'assessor'::public.app_role) THEN RAISE EXCEPTION 'An assessor centre account is required' USING ERRCODE='42501';END IF;
 IF p_request IS NULL OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 80 OR p_body IS NULL OR length(btrim(p_body)) NOT BETWEEN 3 AND 2000 THEN RAISE EXCEPTION 'Generic phrase title or wording is invalid';END IF;
 INSERT INTO public.uni_centre_feedback(id,tenant_id,proposed_by,title,body) VALUES(p_request,centre,auth.uid(),btrim(p_title),btrim(p_body))
 ON CONFLICT(id) DO NOTHING RETURNING * INTO f;
 IF FOUND THEN
  INSERT INTO public.uni_centre_feedback_events(feedback_id,tenant_id,actor_id,revision,status,reference) VALUES(f.id,centre,auth.uid(),1,'proposed','Submitted for independent IQA review');
 ELSE
  SELECT * INTO f FROM public.uni_centre_feedback WHERE id=p_request;
 END IF;
 -- An uncertain retry is idempotent only for this same owner, centre and exact content.
 IF f.proposed_by<>auth.uid() OR f.tenant_id<>centre OR f.title<>btrim(p_title) OR f.body<>btrim(p_body) THEN RAISE EXCEPTION 'Proposal request does not match this account and wording' USING ERRCODE='42501';END IF;
 RETURN f;
END $$;
REVOKE ALL ON FUNCTION public.propose_uni_centre_feedback(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.propose_uni_centre_feedback(uuid,text,text) TO authenticated;

CREATE FUNCTION public.review_uni_centre_feedback(p_feedback uuid,p_revision integer,p_action text,p_reference text)
RETURNS public.uni_centre_feedback LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE centre uuid:=public.get_user_tenant_id(auth.uid());f public.uni_centre_feedback%ROWTYPE;next_status text;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR centre IS NULL OR NOT public.has_role(auth.uid(),'iqa_officer'::public.app_role) THEN RAISE EXCEPTION 'An IQA centre account is required' USING ERRCODE='42501';END IF;
 SELECT * INTO f FROM public.uni_centre_feedback WHERE id=p_feedback AND tenant_id=centre FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Proposal is unavailable to this centre' USING ERRCODE='42501';END IF;
 IF p_revision IS NULL OR p_revision<>f.revision THEN RAISE EXCEPTION 'The proposal changed. Reload before reviewing.' USING ERRCODE='40001';END IF;
 IF p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 10 AND 1000 THEN RAISE EXCEPTION 'Record an internal approval or withdrawal reference';END IF;
 IF p_action='approve' AND f.status='proposed' AND f.proposed_by<>auth.uid() THEN next_status:='approved';
 ELSIF p_action='withdraw' AND f.status IN ('proposed','approved') THEN next_status:='withdrawn';
 ELSE RAISE EXCEPTION 'This transition is not permitted; authors cannot approve their own wording' USING ERRCODE='42501';END IF;
 UPDATE public.uni_centre_feedback SET status=next_status,revision=f.revision+1,updated_at=now(),reviewed_by=auth.uid(),reviewed_at=now(),review_reference=btrim(p_reference)
 WHERE id=f.id RETURNING * INTO f;
 INSERT INTO public.uni_centre_feedback_events(feedback_id,tenant_id,actor_id,revision,status,reference) VALUES(f.id,centre,auth.uid(),f.revision,f.status,f.review_reference);
 RETURN f;
END $$;
REVOKE ALL ON FUNCTION public.review_uni_centre_feedback(uuid,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_uni_centre_feedback(uuid,integer,text,text) TO authenticated;

CREATE POLICY unipathway_approved_mfa_session ON public.uni_centre_feedback AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.uni_centre_feedback_events AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE TABLE public.unipathway_centre_onboarding (
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
 country text NOT NULL CHECK(length(country) BETWEEN 1 AND 100), city text NOT NULL CHECK(length(city) BETWEEN 1 AND 100),
 company_registration text NOT NULL DEFAULT '' CHECK(length(company_registration)<=200),
 documents jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(documents)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.unipathway_centre_onboarding ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Landlord centre setup" ON public.unipathway_centre_onboarding FOR ALL TO authenticated
 USING(public.has_role(auth.uid(),'superadmin')) WITH CHECK(public.has_role(auth.uid(),'superadmin'));
REVOKE ALL ON public.unipathway_centre_onboarding FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.unipathway_centre_onboarding TO authenticated;
CREATE TABLE public.unipathway_onboarding_drafts (
 id uuid PRIMARY KEY, form_data jsonb NOT NULL DEFAULT '{}', documents jsonb NOT NULL DEFAULT '{}',
 step int NOT NULL DEFAULT 1 CHECK(step BETWEEN 1 AND 6), revision int NOT NULL DEFAULT 1,
 tenant_id uuid REFERENCES public.tenants(id), updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid NOT NULL REFERENCES public.profiles(user_id),
 CHECK(jsonb_typeof(form_data)='object' AND octet_length(form_data::text)<20000),
 CHECK(jsonb_typeof(documents)='object' AND octet_length(documents::text)<20000)
);
ALTER TABLE public.unipathway_onboarding_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_onboarding_drafts FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.unipathway_onboarding_drafts TO authenticated;
CREATE POLICY "Platform administrator drafts" ON public.unipathway_onboarding_drafts FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'superadmin'));
CREATE FUNCTION public.save_unipathway_onboarding_draft(p_id uuid,p_form jsonb,p_documents jsonb,p_step int,p_revision int)
RETURNS public.unipathway_onboarding_drafts LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.unipathway_onboarding_drafts%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'superadmin') THEN RAISE EXCEPTION 'Platform administrator required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id::text,1));
 SELECT * INTO d FROM public.unipathway_onboarding_drafts WHERE id=p_id FOR UPDATE;
 IF FOUND THEN
  IF d.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Draft changed in another session. Reload it before saving'; END IF;
  UPDATE public.unipathway_onboarding_drafts SET form_data=p_form,documents=p_documents,step=p_step,revision=revision+1,updated_at=now(),updated_by=auth.uid() WHERE id=p_id RETURNING * INTO d;
 ELSE
  IF p_revision IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Draft no longer exists'; END IF;
  INSERT INTO public.unipathway_onboarding_drafts(id,form_data,documents,step,updated_by) VALUES(p_id,p_form,p_documents,p_step,auth.uid()) RETURNING * INTO d;
 END IF;
 RETURN d;
END $$;
CREATE FUNCTION public.create_unipathway_centre_from_draft(p_id uuid,p_revision int)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.unipathway_onboarding_drafts%ROWTYPE; f jsonb;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'superadmin') THEN RAISE EXCEPTION 'Platform administrator required' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.unipathway_onboarding_drafts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR d.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Save the latest draft before creating the centre'; END IF;
 f:=d.form_data;
 IF coalesce(length(btrim(f->>'centreName')),0)=0 OR coalesce(f->>'slug','')!~'^[a-z0-9]+(-[a-z0-9]+)*$'
 OR coalesce(length(btrim(f->>'city')),0)=0 OR coalesce(length(btrim(f->>'country')),0)=0
 OR coalesce(f->>'plan','') NOT IN ('starter','professional','enterprise') THEN RAISE EXCEPTION 'Complete centre details and plan'; END IF;
 IF d.tenant_id IS NULL THEN
  INSERT INTO public.tenants(id,name,slug,plan,status,primary_color,accent_color,brand_name)
  VALUES(d.id,btrim(f->>'centreName'),f->>'slug',(f->>'plan')::public.tenant_plan,'onboarding',f->>'primaryColor',f->>'accentColor',coalesce(nullif(f->>'brandName',''),f->>'centreName'));
  UPDATE public.unipathway_onboarding_drafts SET tenant_id=d.id WHERE id=d.id;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.tenants WHERE id=d.tenant_id AND status='onboarding') THEN RAISE EXCEPTION 'Active centre must be edited in centre settings'; END IF;
  UPDATE public.tenants SET name=btrim(f->>'centreName'),slug=f->>'slug',plan=(f->>'plan')::public.tenant_plan,primary_color=f->>'primaryColor',accent_color=f->>'accentColor',brand_name=coalesce(nullif(f->>'brandName',''),f->>'centreName') WHERE id=d.tenant_id;
 END IF;
 INSERT INTO public.unipathway_centre_onboarding(tenant_id,country,city,company_registration,documents)
 VALUES(d.id,btrim(f->>'country'),btrim(f->>'city'),coalesce(f->>'companyReg',''),d.documents)
 ON CONFLICT(tenant_id) DO UPDATE SET country=excluded.country,city=excluded.city,company_registration=excluded.company_registration,documents=excluded.documents,updated_at=now();
 RETURN d.id;
END $$;
REVOKE ALL ON FUNCTION public.save_unipathway_onboarding_draft(uuid,jsonb,jsonb,int,int),public.create_unipathway_centre_from_draft(uuid,int) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_unipathway_onboarding_draft(uuid,jsonb,jsonb,int,int),public.create_unipathway_centre_from_draft(uuid,int) TO authenticated;

-- Recover centres created before durable drafts existed, without creating another tenant.
CREATE FUNCTION public.list_unipathway_incomplete_centres() RETURNS TABLE(id uuid,name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'superadmin') THEN RAISE EXCEPTION 'Platform administrator required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT t.id,t.name FROM public.tenants t WHERE t.status='onboarding' ORDER BY t.name LIMIT 100;
END $$;
CREATE FUNCTION public.resume_unipathway_centre_setup(p_tenant uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.tenants%ROWTYPE; o public.unipathway_centre_onboarding%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'superadmin') THEN RAISE EXCEPTION 'Platform administrator required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_tenant::text,1));
 IF EXISTS(SELECT 1 FROM public.unipathway_onboarding_drafts WHERE id=p_tenant) THEN RETURN p_tenant; END IF;
 SELECT * INTO t FROM public.tenants WHERE id=p_tenant AND status='onboarding' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Incomplete centre required'; END IF;
 SELECT * INTO o FROM public.unipathway_centre_onboarding WHERE tenant_id=p_tenant;
 INSERT INTO public.unipathway_onboarding_drafts(id,tenant_id,updated_by,step,form_data,documents)
 VALUES(t.id,t.id,auth.uid(),1,jsonb_build_object('centreName',t.name,'slug',t.slug,'plan',t.plan,'brandName',coalesce(t.brand_name,t.name),
 'primaryColor',coalesce(t.primary_color,'#b91c1c'),'accentColor',coalesce(t.accent_color,'#D4A853'),
 'country',coalesce(o.country,''),'city',coalesce(o.city,''),'companyReg',coalesce(o.company_registration,''),'adminName','','adminEmail',''),coalesce(o.documents,'{}'::jsonb));
 RETURN t.id;
END $$;
REVOKE ALL ON FUNCTION public.list_unipathway_incomplete_centres(),public.resume_unipathway_centre_setup(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.list_unipathway_incomplete_centres(),public.resume_unipathway_centre_setup(uuid) TO authenticated;
-- UniPathway / Centre Director: allow only limited branding updates from a centre-bound director.
-- REVIEWED STAGING FORWARD PATCH ONLY; NOT applied to Lovable production.
-- Do not replay the entire repository migration history.

CREATE OR REPLACE FUNCTION public.update_unipathway_centre_branding(
 p_tenant uuid,p_brand text,p_logo text,p_primary text,p_accent text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v public.tenants%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL OR p_tenant IS NULL
  OR p_tenant IS DISTINCT FROM public.get_user_tenant_id(auth.uid())
  OR NOT public.has_role(auth.uid(),'centre_director'::public.app_role)
 THEN RAISE EXCEPTION 'Centre Director access required' USING ERRCODE='42501';END IF;
 IF p_brand IS NULL OR length(btrim(p_brand)) NOT BETWEEN 2 AND 120
  OR p_primary IS NULL OR p_accent IS NULL OR p_primary !~ '^#[0-9A-Fa-f]{6}$' OR p_accent !~ '^#[0-9A-Fa-f]{6}$'
  OR (p_logo IS NOT NULL AND (length(p_logo)>1000 OR p_logo !~ '^https://[^[:space:]]+$'))
 THEN RAISE EXCEPTION 'Invalid branding fields' USING ERRCODE='22023';END IF;
 UPDATE public.tenants SET brand_name=btrim(p_brand),
  logo_url=NULLIF(p_logo,''),primary_color=p_primary,accent_color=p_accent
 WHERE id=p_tenant AND status IN ('active','onboarding')
 RETURNING * INTO v;
 IF NOT FOUND THEN RAISE EXCEPTION 'Centre not available for branding' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('id',v.id,'brand_name',v.brand_name,
  'primary_color',v.primary_color,'accent_color',v.accent_color,
  'logo_url',v.logo_url,'updated_at',v.updated_at);
END $$;
REVOKE ALL ON FUNCTION public.update_unipathway_centre_branding(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_unipathway_centre_branding(uuid,text,text,text,text) TO authenticated;

CREATE TABLE public.unipathway_native_devices (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id), platform text NOT NULL CHECK(platform IN ('android','ios')),
 token text NOT NULL UNIQUE CHECK(length(token) BETWEEN 16 AND 4096),
 updated_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days'
);
ALTER TABLE public.unipathway_native_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_native_devices FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.unipathway_native_devices TO service_role;
CREATE INDEX ON public.unipathway_native_devices(user_id,tenant_id);
CREATE FUNCTION public.register_unipathway_native_device(p_id uuid,p_platform text,p_token text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 t:=public.get_user_tenant_id(auth.uid());
 IF auth.uid() IS NULL OR t IS NULL OR p_id IS NULL OR p_platform IS NULL OR p_platform NOT IN ('android','ios') OR p_token IS NULL OR length(p_token) NOT BETWEEN 16 AND 4096 THEN RAISE EXCEPTION 'Authorised account and valid device required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,38));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id::text,40));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_token,39));
 IF EXISTS(SELECT 1 FROM public.unipathway_native_devices WHERE id=p_id AND user_id<>auth.uid()) THEN RAISE EXCEPTION 'Device belongs to another account; disable notifications before changing accounts';END IF;
 IF (SELECT count(*) FROM public.unipathway_native_devices WHERE user_id=auth.uid() AND id<>p_id AND expires_at>now())>=10 THEN RAISE EXCEPTION 'Device limit reached';END IF;
 -- A rotated token can replace only this user's existing registration.
 DELETE FROM public.unipathway_native_devices WHERE token=p_token AND user_id=auth.uid() AND id<>p_id;
 INSERT INTO public.unipathway_native_devices(id,user_id,tenant_id,platform,token) VALUES(p_id,auth.uid(),t,p_platform,p_token)
 ON CONFLICT(id) DO UPDATE SET tenant_id=t,platform=p_platform,token=p_token,updated_at=now(),expires_at=now()+interval '30 days';
END $$;
CREATE FUNCTION public.revoke_unipathway_native_device(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required';END IF;
 DELETE FROM public.unipathway_native_devices WHERE id=p_id AND user_id=auth.uid();
END $$;
REVOKE ALL ON FUNCTION public.register_unipathway_native_device(uuid,text,text),public.revoke_unipathway_native_device(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.register_unipathway_native_device(uuid,text,text),public.revoke_unipathway_native_device(uuid) TO authenticated;

CREATE POLICY unipathway_approved_mfa_session ON public.unipathway_centre_onboarding AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.unipathway_onboarding_drafts AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.unipathway_native_devices AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
create table if not exists public.omniqora_knowledge_documents (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, source_type text not null, source_id uuid, title text not null,
 qualification_route text, course_id uuid, module_id uuid, visibility text not null default 'student',
 version text, approval_status text not null default 'draft', content_reference text, embedding_reference text,
 metadata jsonb not null default '{}'::jsonb, indexed_at timestamptz, unique(tenant_id,source_type,source_id,version)
);
create table if not exists public.omniqora_education_events (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, student_id uuid, actor_id uuid, event_type text not null,
 entity_type text, entity_id uuid, occurred_at timestamptz not null default now(), source text not null default 'unipathway',
 payload jsonb not null default '{}'::jsonb, correlation_id uuid, exported_at timestamptz
);
create table if not exists public.omniqora_event_outbox (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, event_type text not null, source_table text not null,
 source_id uuid not null, student_id uuid, entity_type text, payload jsonb not null default '{}'::jsonb,
 status text not null default 'pending' check(status in ('pending','processing','exported','failed')),
 attempts integer not null default 0, last_error text, created_at timestamptz not null default now(), exported_at timestamptz,
 unique(tenant_id,event_type,source_table,source_id)
);
ALTER TABLE public.omniqora_knowledge_documents ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.omniqora_knowledge_documents FROM PUBLIC,anon,authenticated;
ALTER TABLE public.omniqora_event_outbox ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.omniqora_event_outbox FROM PUBLIC,anon,authenticated;
ALTER TABLE public.omniqora_education_events ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.omniqora_education_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.omniqora_knowledge_documents TO authenticated;
ALTER TABLE public.omniqora_event_outbox ADD COLUMN processed_at timestamptz;
ALTER TABLE public.omniqora_education_events ADD COLUMN outbox_id uuid UNIQUE REFERENCES public.omniqora_event_outbox(id);
CREATE OR REPLACE FUNCTION public.process_local_education_events(p_tenant uuid,p_limit integer DEFAULT 100)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE item record; processed integer:=0;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF p_tenant IS NULL OR public.same_tenant(p_tenant) IS NOT TRUE OR NOT (public.has_role(auth.uid(),'superadmin'::app_role)
 OR public.has_role(auth.uid(),'centre_director'::app_role)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 FOR item IN SELECT * FROM public.omniqora_event_outbox WHERE tenant_id=p_tenant AND processed_at IS NULL
 ORDER BY created_at LIMIT greatest(1,least(coalesce(p_limit,100),250)) FOR UPDATE SKIP LOCKED LOOP
 INSERT INTO public.omniqora_education_events(tenant_id,student_id,event_type,entity_type,entity_id,payload,correlation_id,outbox_id)
 VALUES(item.tenant_id,item.student_id,item.event_type,item.entity_type,item.source_id,item.payload,item.id,item.id)
 ON CONFLICT(outbox_id) DO NOTHING;
 UPDATE public.omniqora_event_outbox SET processed_at=now() WHERE id=item.id;
 processed:=processed+1;
 END LOOP;
 RETURN processed;
END $$;
REVOKE ALL ON FUNCTION public.process_local_education_events(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.process_local_education_events(uuid,integer) TO authenticated;
-- Reviewed text corpus with deterministic indexing; no external model or embedding provider.
ALTER TABLE public.omniqora_knowledge_documents ADD COLUMN source_text text,
 ADD COLUMN content_revision integer NOT NULL DEFAULT 0,
 ADD COLUMN created_by uuid,ADD COLUMN reviewed_by uuid,ADD COLUMN reviewed_at timestamptz,
 ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
 ADD CONSTRAINT knowledge_document_tenant UNIQUE(id,tenant_id),
 ADD CONSTRAINT knowledge_text_size CHECK(source_text IS NULL OR length(source_text)<=200000);
CREATE TABLE public.omniqora_knowledge_chunks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,document_id uuid NOT NULL,
 revision integer NOT NULL,chunk_index integer NOT NULL,body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(document_id,revision,chunk_index),
 FOREIGN KEY(document_id,tenant_id) REFERENCES public.omniqora_knowledge_documents(id,tenant_id) ON DELETE CASCADE
);
CREATE INDEX knowledge_chunk_search ON public.omniqora_knowledge_chunks USING gin(to_tsvector('english',body));
ALTER TABLE public.omniqora_knowledge_chunks ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.can_manage_education_knowledge(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(public.same_tenant(p_tenant) AND (public.has_role(auth.uid(),'superadmin'::app_role)
 OR public.has_role(auth.uid(),'centre_director'::app_role) OR public.has_role(auth.uid(),'programme_leader'::app_role)),false)
$$;
REVOKE ALL ON FUNCTION public.can_manage_education_knowledge(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_education_knowledge(uuid) TO authenticated;
CREATE POLICY "knowledge editor read" ON public.omniqora_knowledge_documents FOR SELECT TO authenticated
 USING(public.can_manage_education_knowledge(tenant_id));
CREATE POLICY "knowledge approved chunk read" ON public.omniqora_knowledge_chunks FOR SELECT TO authenticated
 USING(public.same_tenant(tenant_id) AND EXISTS(SELECT 1 FROM public.omniqora_knowledge_documents d
 WHERE d.id=document_id AND d.tenant_id=omniqora_knowledge_chunks.tenant_id AND d.approval_status='approved'
 AND d.content_revision=revision));

CREATE FUNCTION public.save_education_knowledge(p_tenant uuid,p_title text,p_text text,p_visibility text,p_reference text,
 p_document uuid DEFAULT NULL,p_expected_revision integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.omniqora_knowledge_documents; result uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF NOT public.can_manage_education_knowledge(p_tenant) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 3 AND 200 OR p_text IS NULL OR length(btrim(p_text)) NOT BETWEEN 20 AND 200000
 OR p_visibility IS NULL OR p_visibility NOT IN ('student','staff') OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid document fields'; END IF;
 IF p_document IS NULL THEN
 INSERT INTO public.omniqora_knowledge_documents(tenant_id,source_type,title,visibility,content_reference,source_text,content_revision,version,approval_status,created_by)
 VALUES(p_tenant,'reviewed_text',btrim(p_title),p_visibility,btrim(p_reference),btrim(p_text),1,'1','draft',auth.uid()) RETURNING id INTO result;
 ELSE
 SELECT * INTO d FROM public.omniqora_knowledge_documents WHERE id=p_document AND tenant_id=p_tenant FOR UPDATE;
 IF d.id IS NULL OR d.source_type<>'reviewed_text' THEN RAISE EXCEPTION 'Document unavailable'; END IF;
 IF p_expected_revision IS DISTINCT FROM d.content_revision THEN RAISE EXCEPTION 'Document changed; reload before saving' USING ERRCODE='40001'; END IF;
 UPDATE public.omniqora_knowledge_documents SET title=btrim(p_title),visibility=p_visibility,content_reference=btrim(p_reference),source_text=btrim(p_text),
 content_revision=content_revision+1,version=(content_revision+1)::text,approval_status='draft',reviewed_by=NULL,reviewed_at=NULL,indexed_at=NULL,updated_at=now()
 WHERE id=d.id;
 DELETE FROM public.omniqora_knowledge_chunks WHERE document_id=d.id;
 result:=d.id;
 END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.review_education_knowledge(p_document uuid,p_expected_revision integer,p_decision text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.omniqora_knowledge_documents; count_chunks integer:=0;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.omniqora_knowledge_documents WHERE id=p_document FOR UPDATE;
 IF d.id IS NULL OR NOT public.can_manage_education_knowledge(d.tenant_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_expected_revision IS DISTINCT FROM d.content_revision THEN RAISE EXCEPTION 'Document changed; reload before review' USING ERRCODE='40001'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('approved','withdrawn') OR d.source_type<>'reviewed_text' THEN RAISE EXCEPTION 'Invalid review decision'; END IF;
 DELETE FROM public.omniqora_knowledge_chunks WHERE document_id=d.id;
 IF p_decision='approved' THEN
 IF coalesce(length(btrim(d.source_text)),0)<20 THEN RAISE EXCEPTION 'Document text is required'; END IF;
 -- Fixed bounded overlapping chunks preserve exact source text and stable paragraph references.
 INSERT INTO public.omniqora_knowledge_chunks(tenant_id,document_id,revision,chunk_index,body)
 SELECT d.tenant_id,d.id,d.content_revision,n,substring(d.source_text FROM n*1600+1 FOR 1800)
 FROM generate_series(0,(length(d.source_text)-1)/1600) n;
 GET DIAGNOSTICS count_chunks=ROW_COUNT;
 END IF;
 UPDATE public.omniqora_knowledge_documents SET approval_status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
 indexed_at=CASE WHEN p_decision='approved' THEN now() ELSE NULL END,updated_at=now() WHERE id=d.id;
 RETURN count_chunks;
END $$;
CREATE FUNCTION public.search_education_chunks(p_query text,p_limit integer DEFAULT 10)
RETURNS TABLE(document_id uuid,chunk_index integer,revision integer,title text,excerpt text,source_reference text,rank real)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT c.document_id,c.chunk_index,c.revision,d.title,c.body,d.content_reference,
 ts_rank(to_tsvector('english',c.body),websearch_to_tsquery('english',left(p_query,1000)))
 FROM public.omniqora_knowledge_chunks c JOIN public.omniqora_knowledge_documents d ON d.id=c.document_id AND d.tenant_id=c.tenant_id
 WHERE length(btrim(p_query)) BETWEEN 1 AND 1000 AND d.approval_status='approved' AND d.content_revision=c.revision
 AND to_tsvector('english',c.body) @@ websearch_to_tsquery('english',left(p_query,1000))
 ORDER BY 7 DESC,c.document_id,c.chunk_index LIMIT greatest(1,least(coalesce(p_limit,10),20))
$$;
REVOKE ALL ON FUNCTION public.save_education_knowledge(uuid,text,text,text,text,uuid,integer),public.review_education_knowledge(uuid,integer,text),public.search_education_chunks(text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_education_knowledge(uuid,text,text,text,text,uuid,integer),public.review_education_knowledge(uuid,integer,text),public.search_education_chunks(text,integer) TO authenticated;
CREATE TABLE public.omniqora_knowledge_reviews(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,document_id uuid NOT NULL,revision integer NOT NULL,
 decision text NOT NULL,actor_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.omniqora_knowledge_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "knowledge review staff read" ON public.omniqora_knowledge_reviews FOR SELECT TO authenticated USING(public.can_manage_education_knowledge(tenant_id));
CREATE FUNCTION public.audit_education_knowledge() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.omniqora_knowledge_reviews(tenant_id,document_id,revision,decision,actor_id)
 VALUES(NEW.tenant_id,NEW.id,NEW.content_revision,NEW.approval_status,auth.uid());RETURN NEW;
END $$;
CREATE TRIGGER audit_education_knowledge AFTER INSERT OR UPDATE ON public.omniqora_knowledge_documents
 FOR EACH ROW WHEN(NEW.source_type='reviewed_text') EXECUTE FUNCTION public.audit_education_knowledge();
-- Centre-scoped reviewed knowledge: independent revision approval and strict read boundaries.
CREATE OR REPLACE FUNCTION public.can_manage_education_knowledge(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND p_tenant=public.get_user_tenant_id(auth.uid()) AND EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND ((r.role::text='superadmin' AND r.tenant_id IS NULL) OR (r.tenant_id=p_tenant AND r.role::text IN ('centre_director','programme_leader'))))
$$;
CREATE FUNCTION unipathway_acl.can_read_reviewed_knowledge(p_tenant uuid,p_visibility text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND p_tenant=public.get_user_tenant_id(auth.uid()) AND (
 public.can_manage_education_knowledge(p_tenant) OR EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=p_tenant AND
 (r.role::text='lecturer' AND p_visibility IN ('student','staff') OR r.role::text='student' AND p_visibility='student')))
$$;
REVOKE ALL ON FUNCTION public.can_manage_education_knowledge(uuid),unipathway_acl.can_read_reviewed_knowledge(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_manage_education_knowledge(uuid),unipathway_acl.can_read_reviewed_knowledge(uuid,text) TO authenticated;
-- Keep existing approved material available only after independent review of the current revision.
ALTER TABLE public.omniqora_knowledge_documents ADD COLUMN last_edited_by uuid;
-- Historical editor identities cannot be inferred from the original author.
-- Leave legacy revisions unverified until explicitly edited and independently reviewed.
CREATE FUNCTION unipathway_acl.reviewed_knowledge_current(d public.omniqora_knowledge_documents) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT d.source_type='reviewed_text' AND d.approval_status='approved' AND d.content_revision>0
 AND d.created_by IS NOT NULL AND d.last_edited_by IS NOT NULL AND d.reviewed_by IS NOT NULL
 AND d.reviewed_by<>d.created_by AND d.reviewed_by<>d.last_edited_by AND d.reviewed_at IS NOT NULL AND d.indexed_at IS NOT NULL
$$;
REVOKE ALL ON FUNCTION unipathway_acl.reviewed_knowledge_current(public.omniqora_knowledge_documents) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_acl.reviewed_knowledge_current(public.omniqora_knowledge_documents) TO authenticated;
CREATE POLICY reviewed_knowledge_document_boundary ON public.omniqora_knowledge_documents AS RESTRICTIVE FOR SELECT TO authenticated
 USING(source_type<>'reviewed_text' OR (tenant_id=public.get_user_tenant_id(auth.uid()) AND (public.can_manage_education_knowledge(tenant_id) OR (unipathway_acl.reviewed_knowledge_current(omniqora_knowledge_documents) AND unipathway_acl.can_read_reviewed_knowledge(tenant_id,visibility)))));
CREATE POLICY reviewed_knowledge_chunk_boundary ON public.omniqora_knowledge_chunks AS RESTRICTIVE FOR SELECT TO authenticated USING(
 tenant_id=public.get_user_tenant_id(auth.uid()) AND EXISTS(SELECT 1 FROM public.omniqora_knowledge_documents d WHERE d.id=document_id AND d.tenant_id=omniqora_knowledge_chunks.tenant_id AND d.content_revision=revision AND unipathway_acl.reviewed_knowledge_current(d) AND unipathway_acl.can_read_reviewed_knowledge(d.tenant_id,d.visibility)));
REVOKE INSERT,UPDATE,DELETE ON public.omniqora_knowledge_documents,public.omniqora_knowledge_chunks,public.omniqora_knowledge_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.omniqora_knowledge_documents,public.omniqora_knowledge_chunks,public.omniqora_knowledge_reviews TO authenticated;
CREATE OR REPLACE FUNCTION public.save_education_knowledge(p_tenant uuid,p_title text,p_text text,p_visibility text,p_reference text,
 p_document uuid DEFAULT NULL,p_expected_revision integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.omniqora_knowledge_documents; result uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 IF NOT public.can_manage_education_knowledge(p_tenant) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 3 AND 200 OR p_text IS NULL OR length(btrim(p_text)) NOT BETWEEN 20 AND 200000
 OR p_visibility IS NULL OR p_visibility NOT IN ('student','staff') OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid document fields'; END IF;
 IF p_document IS NULL THEN
 INSERT INTO public.omniqora_knowledge_documents(tenant_id,source_type,title,visibility,content_reference,source_text,content_revision,version,approval_status,created_by,last_edited_by)
 VALUES(p_tenant,'reviewed_text',btrim(p_title),p_visibility,btrim(p_reference),btrim(p_text),1,'1','draft',auth.uid(),auth.uid()) RETURNING id INTO result;
 ELSE
 SELECT * INTO d FROM public.omniqora_knowledge_documents WHERE id=p_document AND tenant_id=p_tenant FOR UPDATE;
 IF d.id IS NULL OR d.source_type<>'reviewed_text' THEN RAISE EXCEPTION 'Document unavailable'; END IF;
 IF p_expected_revision IS DISTINCT FROM d.content_revision THEN RAISE EXCEPTION 'Document changed; reload before saving' USING ERRCODE='40001'; END IF;
 UPDATE public.omniqora_knowledge_documents SET title=btrim(p_title),visibility=p_visibility,content_reference=btrim(p_reference),source_text=btrim(p_text),
 last_edited_by=auth.uid(),content_revision=content_revision+1,version=(content_revision+1)::text,approval_status='draft',reviewed_by=NULL,reviewed_at=NULL,indexed_at=NULL,updated_at=now()
 WHERE id=d.id;
 DELETE FROM public.omniqora_knowledge_chunks WHERE document_id=d.id;
 result:=d.id;
 END IF;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.review_education_knowledge(p_document uuid,p_expected_revision integer,p_decision text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.omniqora_knowledge_documents; count_chunks integer:=0;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM public.omniqora_knowledge_documents WHERE id=p_document FOR UPDATE;
 IF d.id IS NULL OR NOT public.can_manage_education_knowledge(d.tenant_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_expected_revision IS DISTINCT FROM d.content_revision THEN RAISE EXCEPTION 'Document changed; reload before review' USING ERRCODE='40001'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('approved','withdrawn') OR d.source_type<>'reviewed_text' THEN RAISE EXCEPTION 'Invalid review decision'; END IF;
 IF p_decision='approved' AND (d.created_by IS NULL OR d.last_edited_by IS NULL OR auth.uid()=d.created_by OR auth.uid()=d.last_edited_by) THEN RAISE EXCEPTION 'Independent academic reviewer required'; END IF;
 DELETE FROM public.omniqora_knowledge_chunks WHERE document_id=d.id;
 IF p_decision='approved' THEN
 IF coalesce(length(btrim(d.source_text)),0)<20 THEN RAISE EXCEPTION 'Document text is required'; END IF;
 -- Fixed bounded overlapping chunks preserve exact source text and stable paragraph references.
 INSERT INTO public.omniqora_knowledge_chunks(tenant_id,document_id,revision,chunk_index,body)
 SELECT d.tenant_id,d.id,d.content_revision,n,substring(d.source_text FROM n*1600+1 FOR 1800)
 FROM generate_series(0,(length(d.source_text)-1)/1600) n;
 GET DIAGNOSTICS count_chunks=ROW_COUNT;
 END IF;
 UPDATE public.omniqora_knowledge_documents SET approval_status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
 indexed_at=CASE WHEN p_decision='approved' THEN now() ELSE NULL END,updated_at=now() WHERE id=d.id;
 RETURN count_chunks;
END $$;
CREATE OR REPLACE FUNCTION public.search_education_chunks(p_query text,p_limit integer DEFAULT 10)
RETURNS TABLE(document_id uuid,chunk_index integer,revision integer,title text,excerpt text,source_reference text,rank real)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT c.document_id,c.chunk_index,c.revision,d.title,c.body,d.content_reference,
 ts_rank(to_tsvector('english',c.body),websearch_to_tsquery('english',left(p_query,1000)))
 FROM public.omniqora_knowledge_chunks c JOIN public.omniqora_knowledge_documents d ON d.id=c.document_id AND d.tenant_id=c.tenant_id
 WHERE auth.uid() IS NOT NULL AND d.tenant_id=public.get_user_tenant_id(auth.uid()) AND length(btrim(p_query)) BETWEEN 1 AND 1000
 AND unipathway_acl.reviewed_knowledge_current(d) AND unipathway_acl.can_read_reviewed_knowledge(d.tenant_id,d.visibility) AND d.content_revision=c.revision
 AND to_tsvector('english',c.body) @@ websearch_to_tsquery('english',left(p_query,1000))
 ORDER BY 7 DESC,c.document_id,c.chunk_index LIMIT greatest(1,least(coalesce(p_limit,10),20))
$$;
REVOKE ALL ON FUNCTION public.save_education_knowledge(uuid,text,text,text,text,uuid,integer),public.review_education_knowledge(uuid,integer,text),public.search_education_chunks(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_education_knowledge(uuid,text,text,text,text,uuid,integer),public.review_education_knowledge(uuid,integer,text),public.search_education_chunks(text,integer) TO authenticated;

REVOKE ALL ON public.omniqora_knowledge_chunks FROM PUBLIC,anon,authenticated;GRANT SELECT ON public.omniqora_knowledge_chunks TO authenticated;
REVOKE ALL ON public.omniqora_knowledge_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.omniqora_knowledge_reviews TO authenticated;
CREATE POLICY reviewed_read ON public.omniqora_knowledge_documents FOR SELECT TO authenticated USING(source_type='reviewed_text' AND tenant_id=public.get_user_tenant_id(auth.uid()) AND unipathway_acl.reviewed_knowledge_current(omniqora_knowledge_documents) AND unipathway_acl.can_read_reviewed_knowledge(tenant_id,visibility));

CREATE POLICY unipathway_approved_mfa_session ON public.omniqora_knowledge_documents AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.omniqora_education_events AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.omniqora_event_outbox AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.omniqora_knowledge_chunks AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
CREATE POLICY unipathway_approved_mfa_session ON public.omniqora_knowledge_reviews AS RESTRICTIVE FOR ALL TO authenticated USING(unipathway_identity.session_approved()) WITH CHECK(unipathway_identity.session_approved());
