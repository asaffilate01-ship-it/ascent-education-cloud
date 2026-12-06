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
