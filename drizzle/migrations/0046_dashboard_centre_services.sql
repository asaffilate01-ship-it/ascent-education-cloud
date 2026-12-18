-- Separate transaction AFTER the independent preparation enum extension is committed.
-- No programmes, students, staff or enrolments are seeded. Per-centre gate defaults off.
DO $preflight$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_enum e WHERE e.enumtypid='public.awarding_body'::regtype AND e.enumlabel='INDEPENDENT_PREPARATION')
 OR to_regclass('public.programmes') IS NULL OR to_regclass('public.modules') IS NULL
 OR to_regclass('public.student_enrolments') IS NULL OR to_regclass('public.live_class_sessions') IS NULL
 OR to_regclass('public.ielts_study_plans') IS NULL
 OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='programmes' AND column_name='launch_phase')
 THEN RAISE EXCEPTION 'Reconcile independent preparation predecessors first'; END IF;
 IF EXISTS(SELECT 1 FROM public.programmes WHERE awarding_body::text='INDEPENDENT_PREPARATION') THEN
  RAISE EXCEPTION 'Existing independent preparation records require separate reconciliation; do not adopt or convert them';
 END IF;
END $preflight$;
CREATE SCHEMA unipathway_ielts_programme;
REVOKE ALL ON SCHEMA unipathway_ielts_programme FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_programme TO authenticated;
CREATE TABLE unipathway_ielts_programme.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),
 enabled boolean NOT NULL DEFAULT false,activation_enabled boolean NOT NULL DEFAULT false,
 CHECK(NOT activation_enabled OR enabled)
);
CREATE TABLE unipathway_ielts_programme.tracks(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),track text NOT NULL CHECK(track IN ('academic','general')),
 programme_id uuid UNIQUE NOT NULL REFERENCES public.programmes(id),revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),activated_by uuid,activated_at timestamptz,
 PRIMARY KEY(tenant_id,track),CHECK((activated_by IS NULL)=(activated_at IS NULL))
);
CREATE TABLE unipathway_ielts_programme.weeks(
 programme_id uuid NOT NULL REFERENCES unipathway_ielts_programme.tracks(programme_id),
 week integer NOT NULL CHECK(week BETWEEN 1 AND 8),module_id uuid UNIQUE NOT NULL REFERENCES public.modules(id),
 PRIMARY KEY(programme_id,week)
);
CREATE TABLE unipathway_ielts_programme.audit(
 request_id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor_id uuid NOT NULL,
 track text NOT NULL CHECK(track IN ('academic','general')),action text NOT NULL CHECK(action IN ('provision','activate')),
 programme_id uuid NOT NULL,expected_revision integer NOT NULL,note text NOT NULL CHECK(length(btrim(note)) BETWEEN 10 AND 500),
 transaction_id bigint NOT NULL,result jsonb,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE unipathway_ielts_programme.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_programme.tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_programme.weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_programme.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_programme FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION unipathway_ielts_programme.member(t uuid,u uuid,r text) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT t IS NOT NULL AND u IS NOT NULL AND r IN ('centre_director','programme_leader','lecturer','student')
 AND EXISTS(SELECT 1 FROM public.tenants n WHERE n.id=t AND n.status::text='active')
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=u AND p.tenant_id=t)
 AND EXISTS(SELECT 1 FROM public.user_roles v WHERE v.user_id=u AND v.tenant_id=t AND v.role::text=r)
$f$;
CREATE FUNCTION unipathway_ielts_programme.authorized_change(t uuid,p uuid,k text) RETURNS boolean LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM unipathway_ielts_programme.audit a WHERE a.tenant_id=t AND a.programme_id=p AND a.actor_id=auth.uid() AND a.action=k AND a.transaction_id=txid_current() AND a.result IS NULL)
$f$;
CREATE FUNCTION unipathway_ielts_programme.title_for(k text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $f$
 SELECT CASE k WHEN 'academic' THEN 'IELTS Academic Preparation (Independent)' WHEN 'general' THEN 'IELTS General Training Preparation (Independent)' END
$f$;
CREATE FUNCTION unipathway_ielts_programme.code_for(k text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $f$
 SELECT CASE k WHEN 'academic' THEN 'UP-IELTS-ACADEMIC' WHEN 'general' THEN 'UP-IELTS-GENERAL' END
$f$;
CREATE FUNCTION unipathway_ielts_programme.week_catalogue(k text) RETURNS TABLE(week integer,title text,code text) LANGUAGE sql IMMUTABLE SET search_path='' AS $f$
 SELECT v.week,'IELTS '||CASE k WHEN 'academic' THEN 'Academic' ELSE 'General Training' END||' · Week '||v.week||' — '||v.title,
 unipathway_ielts_programme.code_for(k)||'-W'||lpad(v.week::text,2,'0')
 FROM (VALUES(1,'Diagnostic and goal setting'),(2,'Listening — prediction and detail'),(3,'Reading — speed with accuracy'),
 (4,CASE WHEN k='academic' THEN 'Writing Task 1 — visual summaries' ELSE 'Writing Task 1 — letters' END),
 (5,'Writing Task 2 — essays'),(6,'Speaking — fluency and interaction'),(7,'Timed practice and error review'),(8,'Final readiness and next steps')) v(week,title)
$f$;
-- No existing external award can be converted, nor an independent track edited or
-- published through unrestricted generic programme CRUD.
CREATE FUNCTION unipathway_ielts_programme.guard_programme() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE new_ind boolean:=false;old_ind boolean:=false;
BEGIN
 IF TG_OP<>'DELETE' THEN new_ind:=NEW.awarding_body::text='INDEPENDENT_PREPARATION';END IF;
 IF TG_OP<>'INSERT' THEN old_ind:=OLD.awarding_body::text='INDEPENDENT_PREPARATION';END IF;
 IF NOT new_ind AND NOT old_ind THEN IF TG_OP='DELETE' THEN RETURN OLD;ELSE RETURN NEW;END IF;END IF;
 IF TG_OP='DELETE' OR (TG_OP='UPDATE' AND new_ind IS DISTINCT FROM old_ind) THEN RAISE EXCEPTION 'Independent preparation cannot be deleted or converted through generic programme editing';END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status::text<>'draft' OR NEW.credits IS DISTINCT FROM 0 OR NEW.enrolled IS DISTINCT FROM 0 OR NEW.modules_count IS DISTINCT FROM 8 OR NOT unipathway_ielts_programme.authorized_change(NEW.tenant_id,NEW.id,'provision') THEN RAISE EXCEPTION 'Use the approved independent programme provisioning command';END IF;
 ELSE
  IF ROW(NEW.id,NEW.tenant_id,NEW.title,NEW.course_number,NEW.awarding_body,NEW.level,NEW.duration,NEW.credits,NEW.modules_count,NEW.launch_phase,NEW.entry_requirements,NEW.progression_pathway)
     IS DISTINCT FROM ROW(OLD.id,OLD.tenant_id,OLD.title,OLD.course_number,OLD.awarding_body,OLD.level,OLD.duration,OLD.credits,OLD.modules_count,OLD.launch_phase,OLD.entry_requirements,OLD.progression_pathway)
  THEN RAISE EXCEPTION 'Independent programme identity and curriculum require a reviewed change';END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND (OLD.status::text<>'draft' OR NEW.status::text<>'active' OR NOT unipathway_ielts_programme.authorized_change(NEW.tenant_id,NEW.id,'activate')) THEN RAISE EXCEPTION 'Use the reviewed independent programme activation command';END IF;
 END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_independent_programme_guard BEFORE INSERT OR UPDATE OR DELETE ON public.programmes FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_programme.guard_programme();
-- The existing public qualification list is not widened by publishing preparation.
CREATE POLICY "independent preparation is not a public award listing" ON public.programmes AS RESTRICTIVE FOR SELECT TO anon USING(awarding_body::text<>'INDEPENDENT_PREPARATION');
CREATE FUNCTION unipathway_ielts_programme.guard_module() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE new_ind boolean:=false;old_ind boolean:=false;
BEGIN
 IF TG_OP<>'DELETE' THEN SELECT EXISTS(SELECT 1 FROM public.programmes p WHERE p.id=NEW.programme_id AND p.awarding_body::text='INDEPENDENT_PREPARATION') INTO new_ind;END IF;
 IF TG_OP<>'INSERT' THEN SELECT EXISTS(SELECT 1 FROM public.programmes p WHERE p.id=OLD.programme_id AND p.awarding_body::text='INDEPENDENT_PREPARATION') INTO old_ind;END IF;
 IF NOT new_ind AND NOT old_ind THEN IF TG_OP='DELETE' THEN RETURN OLD;ELSE RETURN NEW;END IF;END IF;
 IF TG_OP='DELETE' OR (TG_OP='UPDATE' AND new_ind IS DISTINCT FROM old_ind) THEN RAISE EXCEPTION 'Independent preparation module identity cannot be converted or deleted';END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status::text<>'draft' OR NEW.lecturer_id IS NOT NULL OR NEW.credits IS DISTINCT FROM 0 OR NOT unipathway_ielts_programme.authorized_change(NEW.tenant_id,NEW.programme_id,'provision') THEN RAISE EXCEPTION 'Create independent modules through the approved provisioning command';END IF;
 ELSE
  IF ROW(NEW.id,NEW.tenant_id,NEW.programme_id,NEW.title,NEW.code,NEW.module_number,NEW.credits) IS DISTINCT FROM ROW(OLD.id,OLD.tenant_id,OLD.programme_id,OLD.title,OLD.code,OLD.module_number,OLD.credits) THEN RAISE EXCEPTION 'Independent module structure requires reviewed change';END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND (OLD.status::text<>'draft' OR NEW.status::text<>'active' OR NOT unipathway_ielts_programme.authorized_change(NEW.tenant_id,NEW.programme_id,'activate')) THEN RAISE EXCEPTION 'Independent module activation requires reviewed programme release';END IF;
  IF NEW.lecturer_id IS DISTINCT FROM OLD.lecturer_id THEN
   IF NEW.lecturer_id IS NOT NULL AND NOT unipathway_ielts_programme.member(NEW.tenant_id,NEW.lecturer_id,'lecturer') THEN RAISE EXCEPTION 'Verified centre lecturer required';END IF;
   IF OLD.status::text='active' AND EXISTS(SELECT 1 FROM public.live_class_sessions s WHERE s.tenant_id=OLD.tenant_id AND s.module_id=OLD.id AND s.status IN ('scheduled','live') AND s.ends_at>now()) THEN RAISE EXCEPTION 'Resolve upcoming lessons before changing the lecturer';END IF;
  END IF;
 END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_independent_module_guard BEFORE INSERT OR UPDATE OR DELETE ON public.modules FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_programme.guard_module();
-- An independent active module must have the actual reviewed allocation receipt
-- from the existing module allocation workflow. The dynamic query deliberately
-- fails closed while that optional migration/gate is not installed.
CREATE FUNCTION unipathway_ielts_programme.reviewed_allocation(t uuid,m uuid,u uuid) RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' AS $f$
DECLARE proof boolean;
BEGIN
 IF NOT unipathway_ielts_programme.member(t,u,'lecturer') OR to_regclass('unipathway_module_allocation.decisions') IS NULL OR to_regclass('unipathway_module_allocation.activation_gate') IS NULL OR to_regprocedure('unipathway_module_allocation.current_review(uuid,uuid,uuid)') IS NULL OR to_regprocedure('unipathway_module_allocation.scope(public.modules)') IS NULL THEN RETURN false;END IF;
 -- Only a boolean leaves this helper. Do not invoke a manager-only read RPC from
 -- a lecturer's scheduling transaction or expose the staff evidence record.
 EXECUTE $q$SELECT EXISTS(
  SELECT 1 FROM public.modules x
  CROSS JOIN LATERAL (SELECT d.* FROM unipathway_module_allocation.decisions d WHERE d.tenant_id=$1 AND d.module_id=x.id ORDER BY d.recorded_at DESC,d.id DESC LIMIT 1) d
  WHERE x.id=$2 AND x.tenant_id=$1 AND x.lecturer_id=$3 AND d.lecturer_id=$3 AND d.review_id IS NOT NULL AND d.declaration IS NOT NULL
  AND d.module_scope=unipathway_module_allocation.scope(x)
  AND d.declaration=unipathway_module_allocation.current_review($1,$3,d.review_id)
  AND EXISTS(SELECT 1 FROM unipathway_module_allocation.activation_gate g WHERE g.singleton AND g.reads_enabled)
 )$q$ INTO proof USING t,m,u;
 RETURN coalesce(proof,false);
END $f$;
CREATE FUNCTION unipathway_ielts_programme.active_assignment_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NEW.lecturer_id IS DISTINCT FROM OLD.lecturer_id AND NEW.status::text='active' AND NEW.lecturer_id IS NOT NULL
 AND EXISTS(SELECT 1 FROM public.programmes p WHERE p.id=NEW.programme_id AND p.awarding_body::text='INDEPENDENT_PREPARATION')
 AND NOT unipathway_ielts_programme.reviewed_allocation(NEW.tenant_id,NEW.id,NEW.lecturer_id)
 THEN RAISE EXCEPTION 'Active IELTS teaching assignment requires a current reviewed allocation';END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_independent_active_assignment_guard AFTER UPDATE OF lecturer_id ON public.modules FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_programme.active_assignment_guard();
-- Draft preparation does not receive academic enrolment. No enrolments are
-- created here; existing admissions/identity checks continue to apply.
CREATE FUNCTION unipathway_ielts_programme.guard_enrolment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE p public.programmes;
BEGIN
 SELECT * INTO p FROM public.programmes x WHERE x.id=NEW.programme_id;
 IF FOUND AND p.awarding_body::text='INDEPENDENT_PREPARATION' AND NEW.status='active'
 AND (p.tenant_id IS DISTINCT FROM NEW.tenant_id OR p.status::text<>'active' OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_programme.tracks t WHERE t.programme_id=p.id AND t.tenant_id=p.tenant_id AND t.activated_at IS NOT NULL) OR NOT unipathway_ielts_programme.member(p.tenant_id,NEW.student_id,'student'))
 THEN RAISE EXCEPTION 'An activated independent preparation programme and verified learner are required';END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_independent_enrolment_guard BEFORE INSERT OR UPDATE OF programme_id,tenant_id,student_id,status ON public.student_enrolments FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_programme.guard_enrolment();
-- Works even if older calendar RPCs remain installed. It never grants access,
-- changes invitation rules, or interferes with existing external qualification classes.
CREATE FUNCTION unipathway_ielts_programme.guard_class() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE m public.modules;p public.programmes;
BEGIN
 IF NEW.status NOT IN ('scheduled','live') THEN RETURN NEW;END IF;
 SELECT * INTO m FROM public.modules x WHERE x.id=NEW.module_id;
 IF NOT FOUND THEN RETURN NEW;END IF;
 SELECT * INTO p FROM public.programmes x WHERE x.id=m.programme_id;
 IF FOUND AND p.awarding_body::text='INDEPENDENT_PREPARATION' THEN
  IF NEW.tenant_id IS DISTINCT FROM p.tenant_id OR m.tenant_id IS DISTINCT FROM p.tenant_id OR m.status::text<>'active' OR p.status::text<>'active'
  OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_programme.tracks t JOIN unipathway_ielts_programme.weeks w ON w.programme_id=t.programme_id WHERE t.programme_id=p.id AND t.tenant_id=p.tenant_id AND t.activated_at IS NOT NULL AND w.module_id=m.id)
  OR NOT unipathway_ielts_programme.reviewed_allocation(p.tenant_id,m.id,m.lecturer_id) THEN RAISE EXCEPTION 'Activate the independent IELTS track and allocate a verified lecturer before scheduling';END IF;
 END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_independent_class_guard BEFORE INSERT OR UPDATE OF module_id,tenant_id,status,starts_at,ends_at,organiser_user_id ON public.live_class_sessions FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_programme.guard_class();
CREATE FUNCTION unipathway_ielts_programme.workspace(t uuid,r text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();g unipathway_ielts_programme.gates;rows jsonb:='[]';
BEGIN
 IF r IS NULL OR r NOT IN ('centre_director','programme_leader') OR NOT unipathway_ielts_programme.member(t,a,r) THEN RAISE EXCEPTION 'Verified centre manager required';END IF;
 SELECT * INTO g FROM unipathway_ielts_programme.gates x WHERE x.tenant_id=t;
 IF coalesce(g.enabled,false) THEN
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.track),'[]') INTO rows FROM(
  SELECT z.track,z.programme_id,z.revision,p.title,p.course_number,p.status::text status,
    coalesce((SELECT jsonb_agg(jsonb_build_object('week',w.week,'module_id',m.id,'title',m.title,'status',m.status::text,'lecturer_id',m.lecturer_id,'reviewed',unipathway_ielts_programme.reviewed_allocation(t,m.id,m.lecturer_id)) ORDER BY w.week)
     FROM unipathway_ielts_programme.weeks w JOIN public.modules m ON m.id=w.module_id AND m.tenant_id=t AND m.programme_id=z.programme_id WHERE w.programme_id=z.programme_id),'[]') modules
  FROM unipathway_ielts_programme.tracks z JOIN public.programmes p ON p.id=z.programme_id AND p.tenant_id=t AND p.awarding_body::text='INDEPENDENT_PREPARATION'
  WHERE z.tenant_id=t)q;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',coalesce(g.enabled,false),'activation_enabled',coalesce(g.activation_enabled,false),'tracks',rows);
END $f$;
CREATE FUNCTION unipathway_ielts_programme.command(t uuid,req uuid,k text,action text,rev integer,note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();g unipathway_ielts_programme.gates;prior unipathway_ielts_programme.audit;z unipathway_ielts_programme.tracks;w record;m public.modules;p public.programmes;pid uuid;mid uuid;answer jsonb;
BEGIN
 IF NOT unipathway_ielts_programme.member(t,a,'centre_director') OR req IS NULL OR k IS NULL OR k NOT IN ('academic','general') OR action IS NULL OR action NOT IN ('provision','activate') OR rev IS NULL OR rev<0 OR note IS NULL OR length(btrim(note)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION 'Verified director and reviewed decision required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 PERFORM pg_advisory_xact_lock(hashtextextended('ielts-programme:'||req::text,0));
 SELECT * INTO g FROM unipathway_ielts_programme.gates x WHERE x.tenant_id=t;
 IF NOT coalesce(g.enabled,false) OR (action='activate' AND NOT g.activation_enabled) THEN RAISE EXCEPTION 'Independent programme operation not activated';END IF;
 SELECT * INTO prior FROM unipathway_ielts_programme.audit x WHERE x.request_id=req;
 IF FOUND THEN
  IF ROW(prior.tenant_id,prior.actor_id,prior.track,prior.action,prior.expected_revision,prior.note) IS DISTINCT FROM ROW(t,a,k,action,rev,btrim(note)) OR prior.result IS NULL THEN RAISE EXCEPTION 'Request differs from confirmed operation';END IF;
  RETURN prior.result;
 END IF;
 SELECT * INTO z FROM unipathway_ielts_programme.tracks x WHERE x.tenant_id=t AND x.track=k FOR UPDATE;
 IF action='provision' THEN
  IF FOUND OR rev<>0 THEN RAISE EXCEPTION 'Track already exists; refresh';END IF;
  IF EXISTS(SELECT 1 FROM public.programmes x WHERE x.tenant_id=t AND (lower(x.course_number)=lower(unipathway_ielts_programme.code_for(k)) OR lower(x.title)=lower(unipathway_ielts_programme.title_for(k)))) THEN RAISE EXCEPTION 'Existing catalogue record requires reconciliation';END IF;
  IF EXISTS(SELECT 1 FROM public.modules x CROSS JOIN unipathway_ielts_programme.week_catalogue(k) c WHERE x.tenant_id=t AND lower(x.code)=lower(c.code)) THEN RAISE EXCEPTION 'Existing module code requires reconciliation';END IF;
  pid:=gen_random_uuid();
  INSERT INTO unipathway_ielts_programme.audit(request_id,tenant_id,actor_id,track,action,programme_id,expected_revision,note,transaction_id) VALUES(req,t,a,k,action,pid,rev,btrim(note),txid_current());
  INSERT INTO public.programmes(id,tenant_id,title,course_number,level,awarding_body,credits,duration,modules_count,status,enrolled,entry_requirements,progression_pathway,launch_phase)
  VALUES(pid,t,unipathway_ielts_programme.title_for(k),unipathway_ielts_programme.code_for(k),'Independent preparation','INDEPENDENT_PREPARATION',0,'8 weeks · 24 lessons · 36 guided hours',8,'draft',0,'{"independent_preparation":true,"official_test_registration":false}'::jsonb,'[]'::jsonb,1);
  INSERT INTO unipathway_ielts_programme.tracks(tenant_id,track,programme_id,created_by) VALUES(t,k,pid,a) RETURNING * INTO z;
  FOR w IN SELECT * FROM unipathway_ielts_programme.week_catalogue(k) ORDER BY week LOOP
   mid:=gen_random_uuid();
   INSERT INTO public.modules(id,tenant_id,programme_id,title,code,module_number,credits,status,lecturer_id) VALUES(mid,t,pid,w.title,w.code,w.week::text,0,'draft',NULL);
   INSERT INTO unipathway_ielts_programme.weeks(programme_id,week,module_id) VALUES(pid,w.week,mid);
  END LOOP;
 ELSE
  IF z.programme_id IS NULL OR z.revision<>rev OR z.activated_at IS NOT NULL THEN RAISE EXCEPTION 'Current draft track required';END IF;
  pid:=z.programme_id;
  SELECT * INTO p FROM public.programmes x WHERE x.id=pid AND x.tenant_id=t AND x.awarding_body::text='INDEPENDENT_PREPARATION' AND x.status::text='draft' FOR UPDATE;
  IF NOT FOUND OR (SELECT count(*) FROM unipathway_ielts_programme.weeks x WHERE x.programme_id=pid)<>8 THEN RAISE EXCEPTION 'Complete eight-module draft required';END IF;
  -- Lock all module rows and prove existing independent lecturer reviews.
  FOR m IN SELECT x.* FROM public.modules x WHERE x.programme_id=pid AND x.tenant_id=t ORDER BY x.id FOR UPDATE LOOP
   IF m.status::text<>'draft' OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_programme.weeks x WHERE x.programme_id=pid AND x.module_id=m.id) OR NOT unipathway_ielts_programme.reviewed_allocation(t,m.id,m.lecturer_id) THEN RAISE EXCEPTION 'Each module needs a current independently reviewed lecturer allocation';END IF;
  END LOOP;
  IF (SELECT count(*) FROM public.modules x WHERE x.programme_id=pid AND x.tenant_id=t)<>8 THEN RAISE EXCEPTION 'Reconcile exact eight-module curriculum';END IF;
  INSERT INTO unipathway_ielts_programme.audit(request_id,tenant_id,actor_id,track,action,programme_id,expected_revision,note,transaction_id) VALUES(req,t,a,k,action,pid,rev,btrim(note),txid_current());
  UPDATE public.programmes SET status='active',updated_at=now() WHERE id=pid AND tenant_id=t;
  UPDATE public.modules SET status='active',updated_at=now() WHERE programme_id=pid AND tenant_id=t;
  UPDATE unipathway_ielts_programme.tracks x SET revision=x.revision+1,activated_by=a,activated_at=now() WHERE x.programme_id=pid RETURNING * INTO z;
 END IF;
 answer:=jsonb_build_object('tenant_id',t,'track',k,'programme_id',pid,'revision',z.revision,'status',CASE WHEN action='provision' THEN 'draft' ELSE 'active' END,'module_count',8);
 UPDATE unipathway_ielts_programme.audit SET result=answer WHERE request_id=req;
 RETURN answer;
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_programme FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_programme.workspace(uuid,text),unipathway_ielts_programme.command(uuid,uuid,text,text,integer,text) TO authenticated;
CREATE FUNCTION public.get_ielts_programme_setup(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_programme.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.manage_ielts_programme_setup(p_tenant uuid,p_request uuid,p_track text,p_action text,p_revision integer,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_programme.command(p_tenant,p_request,p_track,p_action,p_revision,p_note) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_programme_setup(uuid,text),public.manage_ielts_programme_setup(uuid,uuid,text,text,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_programme_setup(uuid,text),public.manage_ielts_programme_setup(uuid,uuid,text,text,integer,text) TO authenticated;
-- The new full guards replace the temporary denial only within this transaction.
DROP TRIGGER unipathway_preparation_type_pending ON public.programmes;
DROP FUNCTION public.unipathway_preparation_type_pending_guard();
NOTIFY pgrst,'reload schema';
-- UniPathway exam-operations forward patch. DO NOT DEPLOY without signed-in two-centre staging review.
-- Separate from historical migrations. NEVER apply to the unrelated DISHBEE project.
CREATE SCHEMA IF NOT EXISTS unipathway_examops;
REVOKE ALL ON SCHEMA unipathway_examops FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_examops TO authenticated;

-- Two independent backend gates; browser flags alone NEVER grant access.
CREATE TABLE unipathway_examops.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reads_enabled boolean NOT NULL DEFAULT false,
 writes_enabled boolean NOT NULL DEFAULT false
);
INSERT INTO unipathway_examops.activation_gate(singleton) VALUES(true);
ALTER TABLE unipathway_examops.activation_gate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_examops.activation_gate FROM PUBLIC,anon,authenticated;

-- Internal preparation only: neither external registrations nor student identity/seat mappings.
CREATE TABLE unipathway_examops.session_plans(
 tenant_id uuid NOT NULL,
 event_id uuid NOT NULL,
 event_start timestamptz NOT NULL,
 event_end timestamptz NOT NULL,
 event_location text NOT NULL,
 room_capacity integer NOT NULL CHECK(room_capacity BETWEEN 1 AND 2000),
 planned_candidates integer NOT NULL CHECK(planned_candidates BETWEEN 0 AND room_capacity),
 planned_invigilators integer NOT NULL CHECK(planned_invigilators BETWEEN 0 AND 100),
 seating_process_checked boolean NOT NULL DEFAULT false,
 entry_list_process_checked boolean NOT NULL DEFAULT false,
 identity_process_checked boolean NOT NULL DEFAULT false,
 emergency_process_checked boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','internally_approved')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_by uuid NOT NULL,
 submitted_by uuid,
 submitted_at timestamptz,
 approved_by uuid,
 approved_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,event_id)
);
CREATE INDEX examops_status_idx ON unipathway_examops.session_plans(tenant_id,status);
ALTER TABLE unipathway_examops.session_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_examops.session_plans FROM PUBLIC,anon,authenticated;

CREATE TABLE unipathway_examops.command_receipts(
 tenant_id uuid NOT NULL,
 request_id uuid NOT NULL,
 event_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN('save','approve')),
 payload jsonb NOT NULL,
 receipt jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,request_id)
);
ALTER TABLE unipathway_examops.command_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_examops.command_receipts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION unipathway_examops.verified_actor(p_tenant uuid,p_action text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT (SELECT auth.uid()) IS NOT NULL AND p_tenant IS NOT NULL
 AND p_action IN('read','save','approve')
 AND EXISTS(SELECT 1 FROM unipathway_examops.activation_gate g
   WHERE g.singleton AND g.reads_enabled
    AND (p_action='read' OR g.writes_enabled))
 AND EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.status='active')
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=(SELECT auth.uid()) AND p.tenant_id=p_tenant)
 AND EXISTS(SELECT 1 FROM public.user_roles r
   WHERE r.user_id=(SELECT auth.uid()) AND r.tenant_id=p_tenant
    AND ((p_action='read' AND r.role::text IN('exams_officer','centre_director'))
      OR (p_action='save' AND r.role::text='exams_officer')
      OR (p_action='approve' AND r.role::text='centre_director')))
$fn$;
REVOKE ALL ON FUNCTION unipathway_examops.verified_actor(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_examops.verified_actor(uuid,text) TO authenticated;

-- One strictly allowlisted projection. No candidate list, private staff UUID, ID documents,
-- seating chart, incident narratives, provider credentials or exam result is disclosed.
CREATE OR REPLACE FUNCTION unipathway_examops.read_impl(
 p_tenant uuid,p_offset integer,p_limit integer
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_rows jsonb;
BEGIN
 IF NOT unipathway_examops.verified_actor(p_tenant,'read') THEN
  RAISE EXCEPTION 'Verified exam operations reader required';
 END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>1000 OR p_limit IS NULL OR p_limit<1 OR p_limit>100 THEN
  RAISE EXCEPTION 'Invalid exam operations page';
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
  SELECT tenant_id,event_id,event_start,event_end,event_location,room_capacity,
   planned_candidates,planned_invigilators,seating_process_checked,
   entry_list_process_checked,identity_process_checked,emergency_process_checked,
   status,revision,updated_at
  FROM unipathway_examops.session_plans WHERE tenant_id=p_tenant
  ORDER BY event_id LIMIT p_limit OFFSET p_offset
 ) r;
 RETURN v_rows;
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_examops.read_impl(uuid,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_examops.read_impl(uuid,integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION unipathway_examops.save_impl(
 p_tenant uuid,p_event uuid,p_capacity integer,p_candidates integer,p_invigilators integer,
 p_seating boolean,p_entries boolean,p_identity boolean,p_emergency boolean,
 p_submit boolean,p_expected_revision integer,p_request_id uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=(SELECT auth.uid());v_event record;v_row unipathway_examops.session_plans%ROWTYPE;
 v_payload jsonb;v_previous record;v_receipt jsonb;
BEGIN
 IF NOT unipathway_examops.verified_actor(p_tenant,'save') THEN RAISE EXCEPTION 'Verified Exams Officer permission required'; END IF;
 IF p_event IS NULL OR p_request_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0
  OR p_capacity IS NULL OR p_capacity<1 OR p_capacity>2000
  OR p_candidates IS NULL OR p_candidates<0 OR p_candidates>p_capacity
  OR p_invigilators IS NULL OR p_invigilators<0 OR p_invigilators>100
  OR p_seating IS NULL OR p_entries IS NULL OR p_identity IS NULL OR p_emergency IS NULL OR p_submit IS NULL
 THEN RAISE EXCEPTION 'Invalid exam plan values';END IF;
 IF p_submit AND (p_candidates<1 OR p_invigilators<1 OR NOT(p_seating AND p_entries AND p_identity AND p_emergency))
 THEN RAISE EXCEPTION 'Submission requires recorded internal readiness checks and invigilation';END IF;
 v_payload:=jsonb_build_object('capacity',p_capacity,'candidates',p_candidates,'invigilators',p_invigilators,
  'seating',p_seating,'entries',p_entries,'identity',p_identity,'emergency',p_emergency,
  'submit',p_submit,'expected_revision',p_expected_revision);
 SELECT actor_id,event_id,action,payload,receipt INTO v_previous
 FROM unipathway_examops.command_receipts WHERE tenant_id=p_tenant AND request_id=p_request_id;
 IF FOUND THEN
  IF v_previous.actor_id IS DISTINCT FROM v_actor OR v_previous.event_id IS DISTINCT FROM p_event
   OR v_previous.action<>'save' OR v_previous.payload IS DISTINCT FROM v_payload
  THEN RAISE EXCEPTION 'Request identifier does not match the original exam operation';END IF;
  RETURN v_previous.receipt;
 END IF;
 SELECT id,tenant_id,start_date,end_date,location,all_day INTO v_event
 FROM public.academic_events
 WHERE id=p_event AND tenant_id=p_tenant AND event_type='exam';
 IF NOT FOUND OR v_event.all_day OR v_event.end_date IS NULL
  OR v_event.end_date<=v_event.start_date OR length(btrim(coalesce(v_event.location,'')))=0
 THEN RAISE EXCEPTION 'A valid centre exam calendar session with a venue and end time is required';END IF;
 IF p_expected_revision=0 THEN
  INSERT INTO unipathway_examops.session_plans(
   tenant_id,event_id,event_start,event_end,event_location,room_capacity,planned_candidates,
   planned_invigilators,seating_process_checked,entry_list_process_checked,
   identity_process_checked,emergency_process_checked,status,revision,updated_by,
   submitted_by,submitted_at
  ) VALUES (
   p_tenant,p_event,v_event.start_date,v_event.end_date,btrim(v_event.location),p_capacity,p_candidates,
   p_invigilators,p_seating,p_entries,p_identity,p_emergency,
   CASE WHEN p_submit THEN 'submitted' ELSE 'draft' END,1,v_actor,
   CASE WHEN p_submit THEN v_actor ELSE NULL END,
   CASE WHEN p_submit THEN now() ELSE NULL END
  ) ON CONFLICT(tenant_id,event_id) DO NOTHING RETURNING * INTO v_row;
 ELSE
  UPDATE unipathway_examops.session_plans SET
   event_start=v_event.start_date,event_end=v_event.end_date,event_location=btrim(v_event.location),
   room_capacity=p_capacity,planned_candidates=p_candidates,planned_invigilators=p_invigilators,
   seating_process_checked=p_seating,entry_list_process_checked=p_entries,
   identity_process_checked=p_identity,emergency_process_checked=p_emergency,
   status=CASE WHEN p_submit THEN 'submitted' ELSE 'draft' END,
   submitted_by=CASE WHEN p_submit THEN v_actor ELSE NULL END,
   submitted_at=CASE WHEN p_submit THEN now() ELSE NULL END,
   revision=revision+1,updated_by=v_actor,updated_at=now()
  WHERE tenant_id=p_tenant AND event_id=p_event AND revision=p_expected_revision
   AND status IN('draft','submitted')
  RETURNING * INTO v_row;
 END IF;
 IF v_row.event_id IS NULL THEN RAISE EXCEPTION 'Exam plan is stale, already approved or not available';END IF;
 v_receipt:=jsonb_build_object('tenant_id',v_row.tenant_id,'event_id',v_row.event_id,
  'revision',v_row.revision,'status',v_row.status);
 INSERT INTO unipathway_examops.command_receipts(tenant_id,request_id,event_id,actor_id,action,payload,receipt)
 VALUES(p_tenant,p_request_id,p_event,v_actor,'save',v_payload,v_receipt);
 RETURN v_receipt;
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_examops.save_impl(uuid,uuid,integer,integer,integer,boolean,boolean,boolean,boolean,boolean,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_examops.save_impl(uuid,uuid,integer,integer,integer,boolean,boolean,boolean,boolean,boolean,integer,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION unipathway_examops.approve_impl(
 p_tenant uuid,p_event uuid,p_expected_revision integer,p_request_id uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=(SELECT auth.uid());v_row unipathway_examops.session_plans%ROWTYPE;
 v_previous record;v_payload jsonb;v_receipt jsonb;
BEGIN
 IF NOT unipathway_examops.verified_actor(p_tenant,'approve') THEN
  RAISE EXCEPTION 'Verified Centre Director permission required';
 END IF;
 IF p_event IS NULL OR p_request_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision<1 THEN
  RAISE EXCEPTION 'Invalid exam plan approval request';
 END IF;
 v_payload:=jsonb_build_object('expected_revision',p_expected_revision);
 SELECT actor_id,event_id,action,payload,receipt INTO v_previous
 FROM unipathway_examops.command_receipts WHERE tenant_id=p_tenant AND request_id=p_request_id;
 IF FOUND THEN
  IF v_previous.actor_id IS DISTINCT FROM v_actor OR v_previous.event_id IS DISTINCT FROM p_event
   OR v_previous.action<>'approve' OR v_previous.payload IS DISTINCT FROM v_payload
  THEN RAISE EXCEPTION 'Request identifier used by a different exam operation';END IF;
  RETURN v_previous.receipt;
 END IF;
 UPDATE unipathway_examops.session_plans p
 SET status='internally_approved',approved_by=v_actor,approved_at=now(),
  revision=p.revision+1,updated_at=now()
 WHERE p.tenant_id=p_tenant AND p.event_id=p_event
  AND p.revision=p_expected_revision AND p.status='submitted'
  AND p.submitted_by IS NOT NULL AND p.submitted_by<>v_actor
  AND p.planned_candidates BETWEEN 1 AND p.room_capacity AND p.planned_invigilators>=1
  AND p.seating_process_checked AND p.entry_list_process_checked
  AND p.identity_process_checked AND p.emergency_process_checked
  AND EXISTS(SELECT 1 FROM public.academic_events e
    WHERE e.id=p_event AND e.tenant_id=p_tenant AND e.event_type='exam' AND NOT e.all_day
      AND e.start_date=p.event_start AND e.end_date=p.event_end
      AND btrim(coalesce(e.location,''))=p.event_location)
 RETURNING * INTO v_row;
 IF v_row.event_id IS NULL THEN
  RAISE EXCEPTION 'Exam plan cannot be approved: revision, reviewer separation or calendar changed';
 END IF;
 v_receipt:=jsonb_build_object('tenant_id',v_row.tenant_id,'event_id',v_row.event_id,
  'revision',v_row.revision,'status',v_row.status);
 INSERT INTO unipathway_examops.command_receipts(tenant_id,request_id,event_id,actor_id,action,payload,receipt)
 VALUES(p_tenant,p_request_id,p_event,v_actor,'approve',v_payload,v_receipt);
 RETURN v_receipt;
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_examops.approve_impl(uuid,uuid,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_examops.approve_impl(uuid,uuid,integer,uuid) TO authenticated;

-- Public API wrappers are INVOKER: the only privileged access occurs in
-- fixed private functions that independently check auth.uid, centre, role and gates.
CREATE OR REPLACE FUNCTION public.get_unipathway_exam_session_plans(
 p_tenant uuid,p_offset integer DEFAULT 0,p_limit integer DEFAULT 100
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_examops.read_impl(p_tenant,p_offset,p_limit) $fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_exam_session_plans(uuid,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_exam_session_plans(uuid,integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.unipathway_save_exam_session_plan(
 p_tenant uuid,p_event uuid,p_capacity integer,p_candidates integer,p_invigilators integer,
 p_seating boolean,p_entries boolean,p_identity boolean,p_emergency boolean,
 p_submit boolean,p_expected_revision integer,p_request_id uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_examops.save_impl(p_tenant,p_event,p_capacity,p_candidates,p_invigilators,
 p_seating,p_entries,p_identity,p_emergency,p_submit,p_expected_revision,p_request_id) $fn$;
REVOKE ALL ON FUNCTION public.unipathway_save_exam_session_plan(uuid,uuid,integer,integer,integer,boolean,boolean,boolean,boolean,boolean,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_save_exam_session_plan(uuid,uuid,integer,integer,integer,boolean,boolean,boolean,boolean,boolean,integer,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.unipathway_approve_exam_session_plan(
 p_tenant uuid,p_event uuid,p_expected_revision integer,p_request_id uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_examops.approve_impl(p_tenant,p_event,p_expected_revision,p_request_id) $fn$;
REVOKE ALL ON FUNCTION public.unipathway_approve_exam_session_plan(uuid,uuid,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_approve_exam_session_plan(uuid,uuid,integer,uuid) TO authenticated;
-- UniPathway Phase F2. STAGING-ONLY forward patch; never apply to DISHBEE.
-- Depends on independently reviewed Phase F1 exam operations and real, centre-scoped enrollments.
-- DO NOT put this file in historical migrations or enable gates on creation.
CREATE SCHEMA IF NOT EXISTS unipathway_exam_roster;
REVOKE ALL ON SCHEMA unipathway_exam_roster FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_exam_roster TO authenticated;

CREATE TABLE unipathway_exam_roster.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reads_enabled boolean NOT NULL DEFAULT false,
 writes_enabled boolean NOT NULL DEFAULT false
);
INSERT INTO unipathway_exam_roster.activation_gate(singleton) VALUES(true);
ALTER TABLE unipathway_exam_roster.activation_gate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_exam_roster.activation_gate FROM PUBLIC,anon,authenticated;

CREATE TABLE unipathway_exam_roster.rosters(
 tenant_id uuid NOT NULL,
 event_id uuid NOT NULL,
 programme_id uuid NOT NULL,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','submitted','internally_approved')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_by uuid NOT NULL,
 submitted_by uuid,
 submitted_at timestamptz,
 approved_by uuid,
 approved_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,event_id)
);
CREATE TABLE unipathway_exam_roster.seats(
 tenant_id uuid NOT NULL,
 event_id uuid NOT NULL,
 student_id uuid NOT NULL,
 seat_label text NOT NULL CHECK(seat_label ~ '^[A-Z]{1,2}[0-9]{1,3}$'),
 consent_process_attested boolean NOT NULL CHECK(consent_process_attested),
 assigned_by uuid NOT NULL,
 assigned_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,event_id,student_id),
 UNIQUE(tenant_id,event_id,seat_label),
 FOREIGN KEY(tenant_id,event_id) REFERENCES unipathway_exam_roster.rosters(tenant_id,event_id)
);
CREATE TABLE unipathway_exam_roster.receipts(
 tenant_id uuid NOT NULL,
 request_id uuid NOT NULL,
 event_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 action text NOT NULL,
 payload jsonb NOT NULL,
 receipt jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,request_id)
);
CREATE TABLE unipathway_exam_roster.audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 tenant_id uuid NOT NULL,
 event_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 action text NOT NULL,
 student_id uuid,
 seat_label text,
 revision integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exam_roster_audit_centre_event ON unipathway_exam_roster.audit(tenant_id,event_id,created_at);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['rosters','seats','receipts','audit'] LOOP
  EXECUTE format('ALTER TABLE unipathway_exam_roster.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON unipathway_exam_roster.%I FROM PUBLIC,anon,authenticated',t);
 END LOOP;
END $$;

-- F2 roles are checked against live database memberships by F1, not JWT user_metadata.
-- Both F1 and F2 backend gates must permit each operation; browser flags are never authority.
CREATE OR REPLACE FUNCTION unipathway_exam_roster.verified_actor(p_tenant uuid,p_action text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT p_action IN('read','bind','assign','remove','submit','approve')
 AND EXISTS(SELECT 1 FROM unipathway_exam_roster.activation_gate g
  WHERE g.singleton AND g.reads_enabled AND (p_action='read' OR g.writes_enabled))
 AND unipathway_examops.verified_actor(p_tenant,
  CASE WHEN p_action='read' THEN 'read'
       WHEN p_action IN('bind','approve') THEN 'approve' ELSE 'save' END)
$fn$;
REVOKE ALL ON FUNCTION unipathway_exam_roster.verified_actor(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_exam_roster.verified_actor(uuid,text) TO authenticated;

-- A valid F1 plan is independently approved, has a current calendar snapshot,
-- and is the only source of room capacity / planned candidate maximum.
CREATE OR REPLACE FUNCTION unipathway_exam_roster.valid_plan(p_tenant uuid,p_event uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT EXISTS(
  SELECT 1 FROM unipathway_examops.session_plans p
  JOIN public.academic_events e ON e.id=p.event_id AND e.tenant_id=p.tenant_id
  WHERE p.tenant_id=p_tenant AND p.event_id=p_event AND p.status='internally_approved'
   AND e.event_type='exam' AND NOT e.all_day AND e.end_date IS NOT NULL
   AND e.start_date=p.event_start AND e.end_date=p.event_end
   AND btrim(coalesce(e.location,''))=p.event_location
   AND p.planned_candidates BETWEEN 1 AND p.room_capacity
 )
$fn$;
REVOKE ALL ON FUNCTION unipathway_exam_roster.valid_plan(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_exam_roster.valid_plan(uuid,uuid) TO authenticated;

-- One-event, fixed-field projection. NEVER expose full student UUIDs, names,
-- contact details, identity documents, original consent records or reviewer identities.
CREATE OR REPLACE FUNCTION unipathway_exam_roster.read_impl(p_tenant uuid,p_event uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_plan unipathway_examops.session_plans%ROWTYPE;
 v_roster unipathway_exam_roster.rosters%ROWTYPE; v_seats jsonb;
BEGIN
 IF NOT unipathway_exam_roster.verified_actor(p_tenant,'read') THEN
  RAISE EXCEPTION 'Verified exam roster reader required';
 END IF;
 IF p_event IS NULL OR NOT unipathway_exam_roster.valid_plan(p_tenant,p_event) THEN
  RAISE EXCEPTION 'Approved internal exam plan required';
 END IF;
 SELECT * INTO v_plan FROM unipathway_examops.session_plans
 WHERE tenant_id=p_tenant AND event_id=p_event;
 SELECT * INTO v_roster FROM unipathway_exam_roster.rosters
 WHERE tenant_id=p_tenant AND event_id=p_event;
 IF NOT FOUND THEN
  RETURN jsonb_build_object('tenant_id',p_tenant,'event_id',p_event,
   'programme_id',NULL,'status','unconfigured','revision',0,
   'room_capacity',v_plan.room_capacity,'planned_candidates',v_plan.planned_candidates,
   'seats','[]'::jsonb);
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'seat_label',s.seat_label,
   'student_ref','••••'||right(s.student_id::text,8)
  ) ORDER BY s.seat_label),'[]'::jsonb) INTO v_seats
 FROM unipathway_exam_roster.seats s
 WHERE s.tenant_id=p_tenant AND s.event_id=p_event;
 RETURN jsonb_build_object(
  'tenant_id',p_tenant,'event_id',p_event,'programme_id',v_roster.programme_id,
  'status',v_roster.status,'revision',v_roster.revision,
  'room_capacity',v_plan.room_capacity,'planned_candidates',v_plan.planned_candidates,
  'seats',v_seats
 );
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_exam_roster.read_impl(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_exam_roster.read_impl(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION unipathway_exam_roster.command_impl(
 p_tenant uuid,p_event uuid,p_action text,p_programme uuid,p_student uuid,
 p_seat text,p_attested boolean,p_expected_revision integer,p_request_id uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=(SELECT auth.uid());
 v_plan unipathway_examops.session_plans%ROWTYPE;
 v_roster unipathway_exam_roster.rosters%ROWTYPE;
 v_old record;v_deleted record;v_payload jsonb;v_receipt jsonb;v_count integer;
 v_seat text:=upper(btrim(coalesce(p_seat,'')));
BEGIN
 IF NOT unipathway_exam_roster.verified_actor(p_tenant,p_action) THEN
  RAISE EXCEPTION 'Verified exam roster operation and centre membership required';
 END IF;
 IF p_event IS NULL OR p_request_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0 THEN
  RAISE EXCEPTION 'Invalid roster request or revision';
 END IF;
 v_payload:=jsonb_build_object('action',p_action,'programme',p_programme,
  'student',p_student,'seat',v_seat,'attested',p_attested,'revision',p_expected_revision);
 SELECT actor_id,event_id,action,payload,receipt INTO v_old
 FROM unipathway_exam_roster.receipts
 WHERE tenant_id=p_tenant AND request_id=p_request_id;
 IF FOUND THEN
  IF v_old.actor_id IS DISTINCT FROM v_actor OR v_old.event_id IS DISTINCT FROM p_event
   OR v_old.action IS DISTINCT FROM p_action OR v_old.payload IS DISTINCT FROM v_payload
  THEN RAISE EXCEPTION 'Request identifier does not match original roster operation';END IF;
  RETURN v_old.receipt;
 END IF;
 -- Serialise all changes to this one approved plan against updates from the F1 workflow.
 SELECT * INTO v_plan FROM unipathway_examops.session_plans
 WHERE tenant_id=p_tenant AND event_id=p_event FOR UPDATE;
 IF NOT FOUND OR NOT unipathway_exam_roster.valid_plan(p_tenant,p_event) THEN
  RAISE EXCEPTION 'An unchanged approved internal exam plan is required';
 END IF;
 SELECT * INTO v_roster FROM unipathway_exam_roster.rosters
 WHERE tenant_id=p_tenant AND event_id=p_event FOR UPDATE;
 IF p_action='bind' THEN
  IF p_programme IS NULL OR NOT EXISTS(
   SELECT 1 FROM public.programmes x
   WHERE x.id=p_programme AND x.tenant_id=p_tenant AND x.status='active'
  ) THEN RAISE EXCEPTION 'An active programme at this centre is required';END IF;
  IF p_expected_revision=0 THEN
   INSERT INTO unipathway_exam_roster.rosters(
    tenant_id,event_id,programme_id,status,revision,updated_by
   ) VALUES(p_tenant,p_event,p_programme,'draft',1,v_actor)
   ON CONFLICT(tenant_id,event_id) DO NOTHING RETURNING * INTO v_roster;
  ELSE
   UPDATE unipathway_exam_roster.rosters SET programme_id=p_programme,
    revision=revision+1,updated_by=v_actor,updated_at=now()
   WHERE tenant_id=p_tenant AND event_id=p_event AND revision=p_expected_revision
    AND status='draft'
    AND NOT EXISTS(SELECT 1 FROM unipathway_exam_roster.seats s
      WHERE s.tenant_id=p_tenant AND s.event_id=p_event)
   RETURNING * INTO v_roster;
  END IF;
 ELSIF p_action IN('assign','remove','submit','approve') THEN
  IF v_roster.event_id IS NULL OR v_roster.revision<>p_expected_revision THEN
   RAISE EXCEPTION 'Roster revision is stale or unconfigured';
  END IF;
  IF p_action IN('assign','remove') THEN
   IF v_roster.status<>'draft' OR v_seat !~ '^[A-Z]{1,2}[0-9]{1,3}$' THEN
    RAISE EXCEPTION 'Only a draft roster and valid seat label may be edited';
   END IF;
   IF p_action='assign' THEN
    IF p_student IS NULL OR p_attested IS DISTINCT FROM true
     OR NOT EXISTS(SELECT 1 FROM public.profiles p
        WHERE p.user_id=p_student AND p.tenant_id=p_tenant)
     OR NOT EXISTS(SELECT 1 FROM public.student_enrolments e
       WHERE e.student_id=p_student AND e.tenant_id=p_tenant
        AND e.programme_id=v_roster.programme_id AND e.status='active')
    THEN RAISE EXCEPTION 'Active same-programme enrolment and recorded process attestation required';END IF;
    SELECT count(*) INTO v_count FROM unipathway_exam_roster.seats
    WHERE tenant_id=p_tenant AND event_id=p_event;
    IF v_count>=v_plan.planned_candidates AND NOT EXISTS(
     SELECT 1 FROM unipathway_exam_roster.seats
      WHERE tenant_id=p_tenant AND event_id=p_event AND student_id=p_student)
    THEN RAISE EXCEPTION 'Internal candidate count has reached the approved limit';END IF;
    INSERT INTO unipathway_exam_roster.seats(
      tenant_id,event_id,student_id,seat_label,consent_process_attested,assigned_by
    ) VALUES(p_tenant,p_event,p_student,v_seat,true,v_actor)
    ON CONFLICT(tenant_id,event_id,student_id) DO UPDATE
     SET seat_label=excluded.seat_label,consent_process_attested=true,
      assigned_by=v_actor,assigned_at=now();
   ELSE
    DELETE FROM unipathway_exam_roster.seats
    WHERE tenant_id=p_tenant AND event_id=p_event AND seat_label=v_seat
    RETURNING student_id INTO v_deleted;
    IF NOT FOUND THEN RAISE EXCEPTION 'Seat assignment was not found in this centre';END IF;
    p_student:=v_deleted.student_id;
   END IF;
   UPDATE unipathway_exam_roster.rosters SET revision=revision+1,
    updated_by=v_actor,updated_at=now()
   WHERE tenant_id=p_tenant AND event_id=p_event RETURNING * INTO v_roster;
  ELSIF p_action IN('submit','approve') THEN
   SELECT count(*) INTO v_count FROM unipathway_exam_roster.seats
   WHERE tenant_id=p_tenant AND event_id=p_event;
   IF v_count<>v_plan.planned_candidates OR v_count<1 OR EXISTS(
    SELECT 1 FROM unipathway_exam_roster.seats s
    WHERE s.tenant_id=p_tenant AND s.event_id=p_event
     AND (NOT EXISTS(SELECT 1 FROM public.profiles p
       WHERE p.user_id=s.student_id AND p.tenant_id=p_tenant)
      OR NOT EXISTS(SELECT 1 FROM public.student_enrolments e
       WHERE e.student_id=s.student_id AND e.tenant_id=p_tenant
        AND e.programme_id=v_roster.programme_id AND e.status='active'))
   ) THEN RAISE EXCEPTION 'Roster must match the approved count and current enrolment';END IF;
   IF p_action='submit' THEN
    UPDATE unipathway_exam_roster.rosters SET
      status='submitted',revision=revision+1,updated_by=v_actor,
      submitted_by=v_actor,submitted_at=now(),updated_at=now()
    WHERE tenant_id=p_tenant AND event_id=p_event AND status='draft'
    RETURNING * INTO v_roster;
   ELSE
    UPDATE unipathway_exam_roster.rosters SET
      status='internally_approved',revision=revision+1,approved_by=v_actor,
      approved_at=now(),updated_at=now()
    WHERE tenant_id=p_tenant AND event_id=p_event AND status='submitted'
     AND submitted_by IS NOT NULL AND submitted_by<>v_actor
    RETURNING * INTO v_roster;
   END IF;
  END IF;
 END IF;
 IF v_roster.event_id IS NULL THEN
  RAISE EXCEPTION 'Roster action rejected: stale state, approval separation or non-empty mapping';
 END IF;
 v_receipt:=jsonb_build_object('tenant_id',p_tenant,'event_id',p_event,
   'revision',v_roster.revision,'status',v_roster.status,'action',p_action);
 INSERT INTO unipathway_exam_roster.receipts(
  tenant_id,request_id,event_id,actor_id,action,payload,receipt
 ) VALUES(p_tenant,p_request_id,p_event,v_actor,p_action,v_payload,v_receipt);
 INSERT INTO unipathway_exam_roster.audit(
  tenant_id,event_id,actor_id,action,student_id,seat_label,revision
 ) VALUES(p_tenant,p_event,v_actor,p_action,p_student,
   CASE WHEN p_action IN('assign','remove') THEN v_seat ELSE NULL END,v_roster.revision);
 RETURN v_receipt;
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_exam_roster.command_impl(uuid,uuid,text,uuid,uuid,text,boolean,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_exam_roster.command_impl(uuid,uuid,text,uuid,uuid,text,boolean,integer,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_unipathway_exam_roster(p_tenant uuid,p_event uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_exam_roster.read_impl(p_tenant,p_event) $fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_exam_roster(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_exam_roster(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.mutate_unipathway_exam_roster(
 p_tenant uuid,p_event uuid,p_action text,p_programme uuid,p_student uuid,
 p_seat text,p_attested boolean,p_expected_revision integer,p_request_id uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_exam_roster.command_impl(p_tenant,p_event,p_action,
 p_programme,p_student,p_seat,p_attested,p_expected_revision,p_request_id) $fn$;
REVOKE ALL ON FUNCTION public.mutate_unipathway_exam_roster(uuid,uuid,text,uuid,uuid,text,boolean,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mutate_unipathway_exam_roster(uuid,uuid,text,uuid,uuid,text,boolean,integer,uuid) TO authenticated;
-- Jhelum student-fee commission foundation: SOURCE ONLY, not activated.
-- NEVER apply to Dishbee or replay historical migrations on live UniPathway.
-- Keep staff identities, signed commercial rates and agreements in a private database.
-- Three Admin/Admissions posts are staffing targets, not database enrolments.
-- Prerequisites: public.tenants/profiles, public.same_tenant and public.has_role.
create table if not exists public.centre_fee_referrers (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 user_id uuid,
 display_name text not null,
 designation text not null check(designation in ('centre_representative','referrer')),
 direct_bps int not null check(direct_bps between 0 and 10000),
 centre_bps int not null default 0 check(centre_bps between 0 and 10000),
 contract_ref text not null check(length(btrim(contract_ref))>=4),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
create unique index if not exists one_centre_fee_representative
 on public.centre_fee_referrers(tenant_id)
 where designation='centre_representative' and active;
create table if not exists public.centre_fee_attributions (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 student_user_id uuid not null,
 referrer_id uuid not null,
 evidence_ref text not null check(length(btrim(evidence_ref))>=4),
 approved_by uuid not null,
 locked_at timestamptz not null default now(),
 unique(tenant_id,student_user_id),
 foreign key(tenant_id,referrer_id) references public.centre_fee_referrers(tenant_id,id)
);
create table if not exists public.centre_fee_settlements (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 student_user_id uuid not null,
 payment_system text not null,
 source_payment_id text not null,
 kind text not null check(kind in ('settlement','refund')),
 original_event_id uuid references public.centre_fee_settlements(id),
 eligible_gross_pkr numeric(16,2) not null check(eligible_gross_pkr>0),
 verified_at timestamptz not null,
 verification_ref text not null check(length(btrim(verification_ref))>=4),
 created_at timestamptz not null default now(),
 unique(tenant_id,payment_system,source_payment_id),
 unique(tenant_id,id),
 check((kind='settlement' and original_event_id is null) or
       (kind='refund' and original_event_id is not null))
);
create table if not exists public.centre_fee_commission_lines (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 settlement_id uuid not null,
 payee_referrer_id uuid not null,
 kind text not null check(kind in ('direct','centre_share')),
 bps int not null check(bps between 0 and 10000),
 signed_pkr numeric(16,2) not null check(signed_pkr<>0),
 status text not null default 'pending_owner_approval'
  check(status in ('pending_owner_approval','approved','paid','disputed')),
 created_at timestamptz not null default now(),
 unique(tenant_id,settlement_id,payee_referrer_id,kind),
 foreign key(tenant_id,settlement_id) references public.centre_fee_settlements(tenant_id,id),
 foreign key(tenant_id,payee_referrer_id) references public.centre_fee_referrers(tenant_id,id)
);
-- A receipt is necessary even when the approved rate produces zero lines.
-- Lock the settlement and record completion once; a later rate/representative
-- change must not create new lines when the provider retries an old event.
create table if not exists public.centre_fee_accrual_receipts (
 tenant_id uuid not null,
 settlement_id uuid not null,
 accrued_at timestamptz not null default now(),
 primary key(tenant_id,settlement_id),
 foreign key(tenant_id,settlement_id) references public.centre_fee_settlements(tenant_id,id)
);
alter table public.centre_fee_accrual_receipts enable row level security;
revoke all on public.centre_fee_accrual_receipts from public,anon,authenticated;
grant select,insert on public.centre_fee_accrual_receipts to service_role;

create index if not exists centre_fee_lines_review on public.centre_fee_commission_lines(tenant_id,status,created_at desc);
create index if not exists centre_fee_payments_month on public.centre_fee_settlements(tenant_id,verified_at desc);

alter table public.centre_fee_referrers enable row level security;
alter table public.centre_fee_attributions enable row level security;
alter table public.centre_fee_settlements enable row level security;
alter table public.centre_fee_commission_lines enable row level security;
revoke all on public.centre_fee_referrers,public.centre_fee_attributions,
 public.centre_fee_settlements,public.centre_fee_commission_lines from anon,authenticated;
grant select on public.centre_fee_referrers,public.centre_fee_attributions,
 public.centre_fee_settlements,public.centre_fee_commission_lines to authenticated;
grant all on public.centre_fee_referrers,public.centre_fee_attributions,
 public.centre_fee_settlements,public.centre_fee_commission_lines to service_role;

create policy "centre fee referrer scoped read" on public.centre_fee_referrers for select to authenticated
 using (public.same_tenant(tenant_id) and
  (public.has_role(auth.uid(),'finance_officer'::public.app_role)
   or public.has_role(auth.uid(),'centre_director'::public.app_role)
   or public.has_role(auth.uid(),'superadmin'::public.app_role)
   or user_id=auth.uid()));
create policy "centre fee attribution finance only" on public.centre_fee_attributions for select to authenticated
 using (public.same_tenant(tenant_id) and
  (public.has_role(auth.uid(),'finance_officer'::public.app_role)
   or public.has_role(auth.uid(),'centre_director'::public.app_role)
   or public.has_role(auth.uid(),'superadmin'::public.app_role)));
create policy "centre fee settlement finance only" on public.centre_fee_settlements for select to authenticated
 using (public.same_tenant(tenant_id) and
  (public.has_role(auth.uid(),'finance_officer'::public.app_role)
   or public.has_role(auth.uid(),'centre_director'::public.app_role)
   or public.has_role(auth.uid(),'superadmin'::public.app_role)));
create policy "centre fee lines finance or own approved" on public.centre_fee_commission_lines for select to authenticated
 using (public.same_tenant(tenant_id) and
  (public.has_role(auth.uid(),'finance_officer'::public.app_role)
   or public.has_role(auth.uid(),'centre_director'::public.app_role)
   or public.has_role(auth.uid(),'superadmin'::public.app_role)
   or (status in ('approved','paid') and exists(
    select 1 from public.centre_fee_referrers r
    where r.id=payee_referrer_id and r.tenant_id=centre_fee_commission_lines.tenant_id
      and r.user_id=auth.uid()))));

-- Immutable ledger, locked attribution, and no retrospective commission claim.
create or replace function public.centre_fee_guard_attribution()
returns trigger language plpgsql security invoker set search_path=public as $$
begin
 if TG_OP<>'INSERT' then
  raise exception 'Referral attribution locked; changes require separately audited owner correction' using errcode='42501';
 end if;
 if not exists(select 1 from public.profiles p where p.user_id=NEW.student_user_id and p.tenant_id=NEW.tenant_id) then
  raise exception 'Student not verified in this centre' using errcode='23514';
 end if;
 if not exists(select 1 from public.centre_fee_referrers r where r.id=NEW.referrer_id and r.tenant_id=NEW.tenant_id and r.active) then
  raise exception 'Approved centre referrer required' using errcode='23514';
 end if;
 if exists(select 1 from public.centre_fee_settlements s where s.tenant_id=NEW.tenant_id and s.student_user_id=NEW.student_user_id) then
  raise exception 'No referral can be added after settlement' using errcode='42501';
 end if;
 return NEW;
end $$;
drop trigger if exists centre_fee_attribution_guard on public.centre_fee_attributions;
create trigger centre_fee_attribution_guard before insert or update or delete
 on public.centre_fee_attributions for each row execute function public.centre_fee_guard_attribution();
revoke all on function public.centre_fee_guard_attribution() from public,anon,authenticated;

create or replace function public.centre_fee_guard_settlement()
returns trigger language plpgsql security invoker set search_path=public as $$
declare previous public.centre_fee_settlements;
declare already_refunded numeric(16,2);
begin
 if TG_OP<>'INSERT' then raise exception 'Settlements are immutable; append another event' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles p where p.user_id=NEW.student_user_id and p.tenant_id=NEW.tenant_id) then
  raise exception 'Student not verified in this centre' using errcode='23514';
 end if;
 if NEW.kind='refund' then
  select * into previous from public.centre_fee_settlements s
   where s.id=NEW.original_event_id and s.tenant_id=NEW.tenant_id and s.kind='settlement' for update;
  if previous.id is null or previous.student_user_id<>NEW.student_user_id then
   raise exception 'Refund must match original same-student settlement' using errcode='23514';
  end if;
  select coalesce(sum(s.eligible_gross_pkr),0) into already_refunded
   from public.centre_fee_settlements s where s.kind='refund' and s.original_event_id=previous.id;
  if already_refunded+NEW.eligible_gross_pkr>previous.eligible_gross_pkr then
   raise exception 'Refund exceeds original settlement' using errcode='23514';
  end if;
 end if;
 return NEW;
end $$;
drop trigger if exists centre_fee_settlement_guard on public.centre_fee_settlements;
create trigger centre_fee_settlement_guard before insert or update or delete
 on public.centre_fee_settlements for each row execute function public.centre_fee_guard_settlement();
revoke all on function public.centre_fee_guard_settlement() from public,anon,authenticated;

-- Service-role only. A receipt adapter must VERIFY actual settlement first.
-- Idempotency: unique(tenant,receipt,payee,kind) with ON CONFLICT DO NOTHING.
-- A refund uses exactly the original accrual rate for a linked negative entry.
create or replace function public.accrue_centre_fee_commission(_event_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare e public.centre_fee_settlements;
declare mgr public.centre_fee_referrers;
declare ref public.centre_fee_referrers;
declare old_line record;
declare amount numeric(16,2);
declare rows_created integer:=0;
declare prior_refund_gross numeric(16,2);
begin
 select * into e from public.centre_fee_settlements where id=_event_id for update;
 if e.id is null then raise exception 'Verified fee event not found' using errcode='22023'; end if;
 if exists(select 1 from public.centre_fee_accrual_receipts r
   where r.tenant_id=e.tenant_id and r.settlement_id=e.id) then return 0; end if;
 if e.kind='refund' then
  -- Serialise adjustments against the original settlement. Compute deltas
  -- from cumulative refunded gross so many fractional refunds never reverse
  -- more than the original rounded commission.
  perform 1 from public.centre_fee_settlements s
   where s.tenant_id=e.tenant_id and s.id=e.original_event_id for update;
  if not exists(select 1 from public.centre_fee_accrual_receipts r
    where r.settlement_id=e.original_event_id and r.tenant_id=e.tenant_id) then
    raise exception 'Original settlement must be accrued before refund adjustment'
      using errcode='22023';
  end if;
  select coalesce(sum(s.eligible_gross_pkr),0) into prior_refund_gross
   from public.centre_fee_settlements s
   join public.centre_fee_accrual_receipts r on r.tenant_id=s.tenant_id and r.settlement_id=s.id
   where s.tenant_id=e.tenant_id and s.original_event_id=e.original_event_id and s.kind='refund';
  for old_line in select payee_referrer_id,kind,bps from public.centre_fee_commission_lines
     where settlement_id=e.original_event_id and tenant_id=e.tenant_id loop
   amount:=-(round((prior_refund_gross+e.eligible_gross_pkr)*old_line.bps/10000,2)-round(prior_refund_gross*old_line.bps/10000,2));
   if amount<>0 then
    insert into public.centre_fee_commission_lines(tenant_id,settlement_id,payee_referrer_id,kind,bps,signed_pkr)
    values(e.tenant_id,e.id,old_line.payee_referrer_id,old_line.kind,old_line.bps,amount)
    on conflict (tenant_id,settlement_id,payee_referrer_id,kind) do nothing;
    if found then rows_created:=rows_created+1; end if;
   end if;
  end loop;
  insert into public.centre_fee_accrual_receipts(tenant_id,settlement_id) values(e.tenant_id,e.id);
  return rows_created;
 end if;
 select * into mgr from public.centre_fee_referrers
  where tenant_id=e.tenant_id and active and designation='centre_representative';
 if mgr.id is null then raise exception 'Owner must configure one centre representative first' using errcode='22023'; end if;
 select r.* into ref from public.centre_fee_attributions a
 join public.centre_fee_referrers r on r.id=a.referrer_id and r.tenant_id=a.tenant_id
 where a.student_user_id=e.student_user_id and a.tenant_id=e.tenant_id;
 if ref.id=mgr.id then
  amount:=round(e.eligible_gross_pkr*mgr.direct_bps/10000,2);
  if amount<>0 then
   insert into public.centre_fee_commission_lines(tenant_id,settlement_id,payee_referrer_id,kind,bps,signed_pkr)
   values(e.tenant_id,e.id,mgr.id,'direct',mgr.direct_bps,amount)
   on conflict(tenant_id,settlement_id,payee_referrer_id,kind) do nothing;
   if found then rows_created:=rows_created+1; end if;
  end if;
 else
  amount:=round(e.eligible_gross_pkr*mgr.centre_bps/10000,2);
  if amount<>0 then
   insert into public.centre_fee_commission_lines(tenant_id,settlement_id,payee_referrer_id,kind,bps,signed_pkr)
   values(e.tenant_id,e.id,mgr.id,'centre_share',mgr.centre_bps,amount)
   on conflict(tenant_id,settlement_id,payee_referrer_id,kind) do nothing;
   if found then rows_created:=rows_created+1; end if;
  end if;
  if ref.id is not null then
   amount:=round(e.eligible_gross_pkr*ref.direct_bps/10000,2);
   if amount<>0 then
    insert into public.centre_fee_commission_lines(tenant_id,settlement_id,payee_referrer_id,kind,bps,signed_pkr)
    values(e.tenant_id,e.id,ref.id,'direct',ref.direct_bps,amount)
    on conflict(tenant_id,settlement_id,payee_referrer_id,kind) do nothing;
    if found then rows_created:=rows_created+1; end if;
   end if;
  end if;
 end if;
 insert into public.centre_fee_accrual_receipts(tenant_id,settlement_id) values(e.tenant_id,e.id);
 return rows_created;
end $$;
revoke all on function public.accrue_centre_fee_commission(uuid) from public,anon,authenticated;
grant execute on function public.accrue_centre_fee_commission(uuid) to service_role;

-- Activation gate:
-- 1. Confirm ONLY the live UniPathway schema/migrations, get backup, stage.
-- 2. Finance tests duplicate provider event, refund-before-accrual,
--    parallel partial refunds, RLS role isolation and owner payout workflow.
-- 3. Owner enters PRIVATE contracts/identities/rates in centre_fee_referrers.
-- 4. Admissions validates first-and-only referral assignment before payment.
-- 5. Trusted service reconciles bank/provider settlement before writing events.
-- 6. No line is a payout until separate owner approval and bank transfer.
-- Requires reviewed agent network and centre fee referral foundation migrations.
-- No seed, payout, provider activation, account creation or automatic commission.
create table if not exists uni_agent_network.subagent_links(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,parent_agent_id uuid not null,
 child_agent_id uuid not null,nomination_id uuid not null unique,approval_ref text not null,
 approved_by uuid not null,approved_at timestamptz not null default now(),
 unique(tenant_id,child_agent_id),check(parent_agent_id<>child_agent_id),
 foreign key(tenant_id,parent_agent_id,nomination_id) references uni_agent_network.entries(tenant_id,agent_id,id));
create table if not exists uni_agent_network.finance_gates(tenant_id uuid primary key,enabled boolean not null default false);
alter table uni_agent_network.subagent_links enable row level security;
alter table uni_agent_network.finance_gates enable row level security;
revoke all on uni_agent_network.subagent_links,uni_agent_network.finance_gates from public,anon,authenticated;
grant select,insert,update on uni_agent_network.finance_gates to service_role;
create or replace function uni_agent_network.assert_agent(p_tenant uuid,p_agent uuid)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
 where r.tenant_id=p_tenant and r.user_id=p_agent and r.role::text='agent') then
  raise exception 'Verified agent account required' using errcode='42501'; end if;
end $$;
revoke all on function uni_agent_network.assert_agent(uuid,uuid) from public,anon,authenticated;
create or replace function public.get_uni_agent_subagents(p_tenant uuid,p_role text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
begin
 if p_role not in ('agent','centre_director') then raise exception 'Not authorised' using errcode='42501';end if;
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) then
 return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',false);end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',true,'nominations',coalesce((
 select jsonb_agg(to_jsonb(n) order by n.name) from (
 select e.id,e.name,e.city,e.agent_id as parent_id,l.id as link_id,
 case when l.id is not null then (select count(*) from uni_agent_network.referrals r where r.tenant_id=p_tenant and r.agent_id=l.child_agent_id) else null end as referral_count,
 case when l.id is not null then (select count(*) from public.applications a where a.tenant_id=p_tenant and a.agent_id=l.child_agent_id and a.stage::text='enrolled') else null end as recorded_enrolments
 from uni_agent_network.entries e left join uni_agent_network.subagent_links l on l.tenant_id=e.tenant_id and l.nomination_id=e.id
 where e.tenant_id=p_tenant and e.kind='sub_agent' and (p_role='centre_director' or e.agent_id=u)
 order by e.created_at desc,e.id limit 101
 )n),'[]'::jsonb),'linked_as_subagent',exists(select 1 from uni_agent_network.subagent_links l where l.tenant_id=p_tenant and l.child_agent_id=u));
end $$;
revoke all on function public.get_uni_agent_subagents(uuid,text) from public,anon,authenticated;
grant execute on function public.get_uni_agent_subagents(uuid,text) to authenticated;
create or replace function public.approve_uni_agent_subagent(p_tenant uuid,p_nomination uuid,p_child uuid,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'centre_director'); e uni_agent_network.entries; existing uni_agent_network.subagent_links; result uuid;
begin
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) then raise exception 'Network not enabled';end if;
 if p_reference is null or length(btrim(p_reference)) not between 10 and 200 then raise exception 'Reviewed agreement reference required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text,65));
 select * into e from uni_agent_network.entries x where x.tenant_id=p_tenant and x.id=p_nomination and x.kind='sub_agent';
 if not found then raise exception 'Nomination unavailable';end if;
 perform uni_agent_network.assert_agent(p_tenant,e.agent_id);
 perform uni_agent_network.assert_agent(p_tenant,p_child);
 select * into existing from uni_agent_network.subagent_links l where l.nomination_id=e.id;
 if found then
  if existing.child_agent_id=p_child and existing.approval_ref=btrim(p_reference) then return existing.id;end if;
  raise exception 'Nomination already linked';
 end if;
 if p_child=e.agent_id or exists(select 1 from uni_agent_network.subagent_links l where l.tenant_id=p_tenant and (l.child_agent_id in (e.agent_id,p_child) or l.parent_agent_id=p_child))
 then raise exception 'Only one non-circular sub-agent tier is allowed';end if;
 insert into uni_agent_network.subagent_links(tenant_id,parent_agent_id,child_agent_id,nomination_id,approval_ref,approved_by)
 values(p_tenant,e.agent_id,p_child,e.id,btrim(p_reference),u) returning id into result;
 return result;
end $$;
revoke all on function public.approve_uni_agent_subagent(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.approve_uni_agent_subagent(uuid,uuid,uuid,text) to authenticated;
create or replace function uni_agent_network.assert_finance_gate(p_tenant uuid)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if p_tenant is null or not exists(select 1 from public.tenants t where t.id=p_tenant and t.slug='unipathway' and t.status::text='active')
 or not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled)
 or not exists(select 1 from uni_agent_network.finance_gates g where g.tenant_id=p_tenant and g.enabled)
 then raise exception 'Agent finance activation not confirmed';end if;
end $$;
revoke all on function uni_agent_network.assert_finance_gate(uuid) from public,anon,authenticated;
-- Resolve only accepted, centre-owned application lineage with a verified enrolled student.
create or replace function uni_agent_network.enrolled_referral_student(p_tenant uuid,p_referral uuid)
returns uuid language sql stable security definer set search_path='' as $$
 select case when count(distinct e.student_id)=1 then min(e.student_id::text)::uuid else null end
 from uni_agent_network.referrals r join public.applications a on a.id=r.application_id and a.tenant_id=r.tenant_id and a.agent_id=r.agent_id
 join public.student_enrolments e on e.application_id=a.id and e.tenant_id=a.tenant_id and e.student_id=a.user_id
 join public.profiles p on p.user_id=e.student_id and p.tenant_id=e.tenant_id
 where r.tenant_id=p_tenant and r.id=p_referral and r.state='accepted' and a.stage::text='enrolled' and e.status in ('active','completed')
 and exists(select 1 from public.user_roles ur where ur.tenant_id=e.tenant_id and ur.user_id=e.student_id and ur.role::text='student')
$$;
revoke all on function uni_agent_network.enrolled_referral_student(uuid,uuid) from public,anon,authenticated;
create or replace function public.get_uni_agent_commission_candidates(p_tenant uuid,p_role text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
begin
 if p_role not in ('centre_director','finance_officer') then raise exception 'Not authorised' using errcode='42501';end if;
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled)
 or not exists(select 1 from uni_agent_network.finance_gates g where g.tenant_id=p_tenant and g.enabled)
 then return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',false);end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',true,'candidates',coalesce((
 select jsonb_agg(to_jsonb(q) order by q.student_name) from (
 select r.id,r.student_name,r.programme,r.agent_id,
 uni_agent_network.enrolled_referral_student(p_tenant,r.id) is not null as enrolled_verified,
 (select count(*)=1 from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id and c.active and c.designation='referrer' and c.direct_bps=500) as contract_ready,
 exists(select 1 from public.centre_fee_attributions a join public.centre_fee_referrers c on c.tenant_id=a.tenant_id and c.id=a.referrer_id
 where a.tenant_id=p_tenant and a.student_user_id=uni_agent_network.enrolled_referral_student(p_tenant,r.id) and c.user_id=r.agent_id and a.evidence_ref='agent-referral:'||r.id::text) as attribution_locked
 from uni_agent_network.referrals r where r.tenant_id=p_tenant and r.state='accepted' order by r.created_at desc,r.id limit 101
 )q),'[]'::jsonb));
end $$;
revoke all on function public.get_uni_agent_commission_candidates(uuid,text) from public,anon,authenticated;
grant execute on function public.get_uni_agent_commission_candidates(uuid,text) to authenticated;
create or replace function public.approve_uni_agent_fee_contract(p_tenant uuid,p_referral uuid,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'centre_director');r uni_agent_network.referrals;existing public.centre_fee_referrers; result uuid; agent_name text;
begin
 perform uni_agent_network.assert_finance_gate(p_tenant);
 if p_reference is null or length(btrim(p_reference)) not between 10 and 200 then raise exception 'Signed agreement reference required';end if;
 select * into r from uni_agent_network.referrals x where x.tenant_id=p_tenant and x.id=p_referral and x.state='accepted';
 if not found then raise exception 'Accepted referral required';end if;
 perform uni_agent_network.assert_agent(p_tenant,r.agent_id);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||r.agent_id::text,66));
 if (select count(*) from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id)>1 then raise exception 'Ambiguous existing contract';end if;
 select * into existing from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id;
 if found then
  if existing.designation='referrer' and existing.active and existing.direct_bps=500 and existing.contract_ref=btrim(p_reference) then return existing.id;end if;
  raise exception 'Existing contract requires separate commercial review';
 end if;
 select p.full_name into agent_name from public.profiles p where p.tenant_id=p_tenant and p.user_id=r.agent_id;
 if agent_name is null or length(btrim(agent_name))<2 then raise exception 'Verified agent profile required';end if;
 insert into public.centre_fee_referrers(tenant_id,user_id,display_name,designation,direct_bps,centre_bps,contract_ref)
 values(p_tenant,r.agent_id,btrim(agent_name),'referrer',500,0,btrim(p_reference)) returning id into result;
 insert into uni_agent_network.requests(tenant_id,actor_id,request_id,action,payload,result_id)
 values(p_tenant,u,gen_random_uuid(),'contract',jsonb_build_object('referral',p_referral,'reference',btrim(p_reference),'bps',500),result);
 return result;
end $$;
revoke all on function public.approve_uni_agent_fee_contract(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.approve_uni_agent_fee_contract(uuid,uuid,text) to authenticated;
create or replace function public.lock_uni_agent_fee_attribution(p_tenant uuid,p_referral uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'finance_officer');r uni_agent_network.referrals; learner uuid;payee uuid;existing public.centre_fee_attributions;result uuid;
begin
 perform uni_agent_network.assert_finance_gate(p_tenant);
 select * into r from uni_agent_network.referrals x where x.id=p_referral and x.tenant_id=p_tenant and x.state='accepted';
 if not found then raise exception 'Accepted referral required';end if;
 perform uni_agent_network.assert_agent(p_tenant,r.agent_id);
 learner:=uni_agent_network.enrolled_referral_student(p_tenant,p_referral);
 if learner is null then raise exception 'Verified enrolment and application lineage required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||learner::text,67));
 if (select count(*) from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id and c.active and c.designation='referrer' and c.direct_bps=500)<>1 then raise exception 'Approved 5 percent agent contract required';end if;
 select c.id into payee from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id and c.active and c.designation='referrer' and c.direct_bps=500;
 select * into existing from public.centre_fee_attributions a where a.tenant_id=p_tenant and a.student_user_id=learner;
 if found then
  if existing.referrer_id=payee and existing.evidence_ref='agent-referral:'||p_referral::text then return existing.id;end if;
  raise exception 'Existing attribution requires independent owner review';
 end if;
 -- Never silently backdate a commission on already collected tuition.
 if exists(select 1 from public.invoices i where i.tenant_id=p_tenant and i.student_id=learner and i.type::text='tuition'
 and (i.paid>0 or exists(select 1 from public.payments p where p.invoice_id=i.id and p.tenant_id=p_tenant and p.status='verified')))
 then raise exception 'Prior fee receipts require separate reconciliation';end if;
 insert into public.centre_fee_attributions(tenant_id,student_user_id,referrer_id,evidence_ref,approved_by)
 values(p_tenant,learner,payee,'agent-referral:'||p_referral::text,u) returning id into result;
 return result;
end $$;
revoke all on function public.lock_uni_agent_fee_attribution(uuid,uuid) from public,anon,authenticated;
grant execute on function public.lock_uni_agent_fee_attribution(uuid,uuid) to authenticated;
-- Canonical invoice receipt adapter for a trusted reconciler only. No arbitrary client amount.
-- The verifier must separately confirm PKR, genuine bank/provider settlement and no refund.
create or replace function public.reconcile_uni_agent_tuition_receipt(p_tenant uuid,p_payment uuid,p_currency text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt record;existing public.centre_fee_settlements;event_id uuid;
begin
 perform uni_agent_network.assert_finance_gate(p_tenant);
 if p_currency is distinct from 'PKR' or p_reference is null or length(btrim(p_reference)) not between 10 and 200 then raise exception 'Verified PKR settlement reference required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||p_payment::text,68));
 select p.amount,p.verified_at,i.student_id,a.locked_at into receipt
 from public.payments p join public.invoices i on i.id=p.invoice_id and i.tenant_id=p.tenant_id
 join public.centre_fee_attributions a on a.tenant_id=i.tenant_id and a.student_user_id=i.student_id
 join public.centre_fee_referrers c on c.tenant_id=a.tenant_id and c.id=a.referrer_id
 join uni_agent_network.referrals r on a.evidence_ref='agent-referral:'||r.id::text and r.tenant_id=a.tenant_id and r.agent_id=c.user_id and r.state='accepted'
 where p.id=p_payment and p.tenant_id=p_tenant and p.status='verified' and p.verified_at is not null and p.verified_by is not null
 and p.verified_at<=now() and p.amount>0 and p.amount=round(p.amount,2) and p.amount<=i.paid and i.paid<=i.amount and i.type::text='tuition'
 and (select coalesce(sum(v.amount),0) from public.payments v where v.invoice_id=i.id and v.tenant_id=i.tenant_id and v.status='verified')<=i.paid
 and i.status::text in ('paid','partial') and coalesce(i.sponsor_amount,0)=0 and coalesce(i.sponsor_paid,0)=0
 and c.active and c.designation='referrer' and c.direct_bps=500 and p.verified_at>=a.locked_at
 and uni_agent_network.enrolled_referral_student(p_tenant,r.id)=i.student_id;
 if not found then raise exception 'No eligible verified tuition receipt with locked attribution';end if;
 -- Other receipt adapters must not book the same payment ID under a different rail.
 if (select count(*) from public.centre_fee_settlements s where s.tenant_id=p_tenant and s.source_payment_id=p_payment::text)>1 then raise exception 'Ambiguous duplicate settlement';end if;
 select * into existing from public.centre_fee_settlements s where s.tenant_id=p_tenant and s.source_payment_id=p_payment::text;
 if found then
  if existing.payment_system<>'uni-invoice-payment-v1' or existing.student_user_id<>receipt.student_id or existing.eligible_gross_pkr<>receipt.amount or existing.kind<>'settlement' then raise exception 'Existing receipt requires reconciliation';end if;
  perform public.accrue_centre_fee_commission(existing.id);return existing.id;
 end if;
 insert into public.centre_fee_settlements(tenant_id,student_user_id,payment_system,source_payment_id,kind,eligible_gross_pkr,verified_at,verification_ref)
 values(p_tenant,receipt.student_id,'uni-invoice-payment-v1',p_payment::text,'settlement',receipt.amount,receipt.verified_at,btrim(p_reference)) returning id into event_id;
 perform public.accrue_centre_fee_commission(event_id);
 return event_id;
end $$;
revoke all on function public.reconcile_uni_agent_tuition_receipt(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reconcile_uni_agent_tuition_receipt(uuid,uuid,text,text) to service_role;
-- SOURCE ONLY: requires reviewed agent network, governance and fee ledger migrations.
-- Separate default-off gate; no provider call, payout or production seed.
create table if not exists uni_agent_network.statement_gates(tenant_id uuid primary key,enabled boolean not null default false);
create table if not exists uni_agent_network.commission_reviews(
 line_id uuid primary key references public.centre_fee_commission_lines(id),
 tenant_id uuid not null,actor_id uuid not null,decision text not null check(decision in ('approved','disputed')),
 signed_pkr numeric(16,2) not null,review_reference text not null check(length(btrim(review_reference)) between 10 and 200),
 reviewed_at timestamptz not null default now()
);
alter table uni_agent_network.statement_gates enable row level security;
alter table uni_agent_network.commission_reviews enable row level security;
revoke all on uni_agent_network.statement_gates,uni_agent_network.commission_reviews from public,anon,authenticated;
grant select,insert,update on uni_agent_network.statement_gates to service_role;

create or replace function uni_agent_network.statement_enabled(p_tenant uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled)
 and exists(select 1 from uni_agent_network.finance_gates g where g.tenant_id=p_tenant and g.enabled)
 and exists(select 1 from uni_agent_network.statement_gates g where g.tenant_id=p_tenant and g.enabled)
$$;
revoke all on function uni_agent_network.statement_enabled(uuid) from public,anon,authenticated;
-- Only the direct 5% line of a locked, accepted agent-referral lineage and the
-- verified invoice receipt rail (including linked refund adjustments) qualify.
create or replace function uni_agent_network.statement_lines(p_tenant uuid)
returns table(id uuid,agent_id uuid,agent_name text,event_kind text,signed_pkr numeric,
 status text,verified_at timestamptz,reviewed boolean)
language sql stable security definer set search_path='' as $$
 select l.id,c.user_id,c.display_name,s.kind,l.signed_pkr,l.status,s.verified_at,
 exists(select 1 from uni_agent_network.commission_reviews rv where rv.line_id=l.id and rv.tenant_id=l.tenant_id and rv.signed_pkr=l.signed_pkr)
 from public.centre_fee_commission_lines l
 join public.centre_fee_referrers c on c.tenant_id=l.tenant_id and c.id=l.payee_referrer_id
 join public.centre_fee_settlements s on s.tenant_id=l.tenant_id and s.id=l.settlement_id
 join public.centre_fee_attributions a on a.tenant_id=s.tenant_id and a.student_user_id=s.student_user_id and a.referrer_id=c.id
 join uni_agent_network.referrals r on r.tenant_id=a.tenant_id and a.evidence_ref='agent-referral:'||r.id::text and r.agent_id=c.user_id and r.state='accepted'
 join public.centre_fee_accrual_receipts ar on ar.tenant_id=s.tenant_id and ar.settlement_id=s.id
 where l.tenant_id=p_tenant and l.kind='direct' and l.bps=500 and c.designation='referrer' and c.user_id is not null
 and ((s.kind='settlement' and s.payment_system='uni-invoice-payment-v1' and l.signed_pkr>0)
 or (s.kind='refund' and l.signed_pkr<0 and exists(select 1 from public.centre_fee_settlements original
 where original.tenant_id=s.tenant_id and original.id=s.original_event_id and original.student_user_id=s.student_user_id
 and original.kind='settlement' and original.payment_system='uni-invoice-payment-v1')))
$$;
revoke all on function uni_agent_network.statement_lines(uuid) from public,anon,authenticated;
create or replace function public.get_uni_agent_commission_statement(p_tenant uuid,p_role text,p_month date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
declare totals jsonb; items jsonb; total_count bigint;
begin
 if p_role not in ('agent','centre_director','finance_officer') then raise exception 'Not authorised' using errcode='42501';end if;
 if p_month is null or extract(day from p_month)<>1 or p_month<'2000-01-01'::date or p_month>='2100-01-01'::date then raise exception 'Valid statement month required';end if;
 if not uni_agent_network.statement_enabled(p_tenant) then return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'month',p_month::text,'enabled',false);end if;
 with scoped as materialized (
  select x.* from uni_agent_network.statement_lines(p_tenant) x
  where (p_role<>'agent' or (x.agent_id=u and x.status in ('approved','paid')))
  and (x.verified_at at time zone 'Asia/Karachi')::date>=p_month
  and (x.verified_at at time zone 'Asia/Karachi')::date<(p_month+interval '1 month')::date
 )
 select count(*),jsonb_build_object(
 'approved',coalesce(sum(signed_pkr) filter(where status='approved'),0)::text,
 'paid',coalesce(sum(signed_pkr) filter(where status='paid'),0)::text,
 'pending',case when p_role='agent' then null else coalesce(sum(signed_pkr) filter(where status='pending_owner_approval'),0)::text end,
 'disputed',case when p_role='agent' then null else coalesce(sum(signed_pkr) filter(where status='disputed'),0)::text end),
 coalesce((select jsonb_agg(to_jsonb(z) order by z.verified_at desc,z.id) from (
  select id,case when p_role='agent' then null else agent_name end as agent_name,event_kind,signed_pkr::text,status,verified_at,reviewed
  from scoped order by verified_at desc,id limit 101) z),'[]'::jsonb)
 into total_count,totals,items from scoped;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'month',p_month::text,'enabled',true,'count',total_count,'totals',totals,'items',items);
end $$;
revoke all on function public.get_uni_agent_commission_statement(uuid,text,date) from public,anon,authenticated;
grant execute on function public.get_uni_agent_commission_statement(uuid,text,date) to authenticated;
-- Director review only; never transfers money or records a payout.
create or replace function public.review_uni_agent_commission_line(p_tenant uuid,p_line uuid,p_expected_amount numeric,p_decision text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'centre_director');
declare existing uni_agent_network.commission_reviews;
declare line public.centre_fee_commission_lines;
declare e public.centre_fee_settlements;
begin
 if not uni_agent_network.statement_enabled(p_tenant) then raise exception 'Statement review not enabled';end if;
 if p_decision is null or p_decision not in ('approved','disputed') or p_reference is null or length(btrim(p_reference)) not between 10 and 200 or p_expected_amount is null then raise exception 'Review decision and evidence reference required';end if;
 select * into line from public.centre_fee_commission_lines l where l.id=p_line and l.tenant_id=p_tenant for update;
 if not found or not exists(select 1 from uni_agent_network.statement_lines(p_tenant) x where x.id=p_line) or line.signed_pkr<>p_expected_amount then raise exception 'Eligible commission line or expected amount could not be verified';end if;
 select * into existing from uni_agent_network.commission_reviews r where r.line_id=p_line and r.tenant_id=p_tenant;
 if found then
  if existing.actor_id=u and existing.decision=p_decision and existing.signed_pkr=p_expected_amount and existing.review_reference=btrim(p_reference) then return existing.line_id;end if;
  raise exception 'Already reviewed; separate reconciliation required';
 end if;
 if line.status<>'pending_owner_approval' then raise exception 'Commission line is no longer pending';end if;
 select * into e from public.centre_fee_settlements s where s.id=line.settlement_id and s.tenant_id=p_tenant;
 if p_decision='approved' and e.kind='settlement' and exists(
  select 1 from public.centre_fee_settlements refund where refund.tenant_id=p_tenant and refund.original_event_id=e.id and refund.kind='refund'
  and not exists(select 1 from public.centre_fee_accrual_receipts r where r.tenant_id=refund.tenant_id and r.settlement_id=refund.id))
 then raise exception 'Unaccrued refund requires reconciliation before approval';end if;
 insert into uni_agent_network.commission_reviews(line_id,tenant_id,actor_id,decision,signed_pkr,review_reference)
 values(line.id,p_tenant,u,p_decision,line.signed_pkr,btrim(p_reference));
 update public.centre_fee_commission_lines set status=p_decision where id=line.id and tenant_id=p_tenant and status='pending_owner_approval';
 if not found then raise exception 'Commission line changed';end if;
 return line.id;
end $$;
revoke all on function public.review_uni_agent_commission_line(uuid,uuid,numeric,text,text) from public,anon,authenticated;
grant execute on function public.review_uni_agent_commission_line(uuid,uuid,numeric,text,text) to authenticated;
