-- Forward-only: accept local classroom teaching plans without replacing existing access helpers.
CREATE OR REPLACE FUNCTION public.save_unipathway_teams_plan(p_session uuid,p_revision bigint,p_groups jsonb,p_instructions text,p_duration integer) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_revision bigint; g jsonb; member text; seen uuid[]:='{}'; clean jsonb:='[]'; members jsonb; v_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_manage_unipathway_class(p_session) THEN RAISE EXCEPTION 'Class management denied'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.live_class_sessions WHERE id=p_session AND status IN ('scheduled','live') AND provider IN ('microsoft_teams','local_classroom')) THEN RAISE EXCEPTION 'Active classroom required'; END IF;
 IF p_revision IS NULL OR p_groups IS NULL OR jsonb_typeof(p_groups)<>'array' OR jsonb_array_length(p_groups)>50
 OR p_instructions IS NULL OR length(p_instructions)>4000 OR p_duration IS NULL OR p_duration NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'Invalid teaching plan'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_session::text,17));
 SELECT revision INTO v_revision FROM public.unipathway_teams_teaching_plans WHERE session_id=p_session;
 IF coalesce(v_revision,0)<>p_revision THEN RAISE EXCEPTION 'Plan changed. Refresh before saving.'; END IF;
 FOR g IN SELECT value FROM jsonb_array_elements(p_groups) LOOP
  IF jsonb_typeof(g)<>'object' OR coalesce(length(trim(g->>'name')),0) NOT BETWEEN 1 AND 80
   OR coalesce(length(g->>'task'),0)>2000 OR jsonb_typeof(g->'members') IS DISTINCT FROM 'array'
   OR jsonb_array_length(g->'members') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Invalid group'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(clean) c WHERE c->>'name'=trim(g->>'name')) THEN RAISE EXCEPTION 'Group names must be unique'; END IF;
  members:='[]';
  FOR member IN SELECT value FROM jsonb_array_elements_text(g->'members') LOOP
   v_id:=member::uuid;
   IF v_id=ANY(seen) OR cardinality(seen)>=1000 THEN RAISE EXCEPTION 'Duplicate learner or plan too large'; END IF;
   IF NOT EXISTS(
    SELECT 1 FROM public.live_class_invitations i JOIN public.live_class_sessions s ON s.id=i.session_id AND s.tenant_id=i.tenant_id
    JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
    JOIN public.student_enrolments e ON e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=s.tenant_id AND e.status='active'
    WHERE i.session_id=p_session AND i.user_id=v_id AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
   ) THEN RAISE EXCEPTION 'Every group member must have an active enrolment and class invitation'; END IF;
   seen:=array_append(seen,v_id);members:=members||jsonb_build_array(v_id::text);
  END LOOP;
  clean:=clean||jsonb_build_array(jsonb_build_object('name',trim(g->>'name'),'task',coalesce(g->>'task',''),'members',members));
 END LOOP;
 INSERT INTO public.unipathway_teams_teaching_plans(session_id,groups,instructions,duration_minutes,revision,updated_by)
 VALUES(p_session,clean,p_instructions,p_duration,1,auth.uid())
 ON CONFLICT(session_id) DO UPDATE SET groups=EXCLUDED.groups,instructions=EXCLUDED.instructions,duration_minutes=EXCLUDED.duration_minutes,
 revision=unipathway_teams_teaching_plans.revision+1,updated_by=auth.uid(),updated_at=now() RETURNING revision INTO v_revision;
 RETURN v_revision;
END $$;

REVOKE ALL ON FUNCTION public.save_unipathway_teams_plan(uuid,bigint,jsonb,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_unipathway_teams_plan(uuid,bigint,jsonb,text,integer) TO authenticated;
-- Forward-only IELTS tutorial pilot. Install after verifying the hosted predecessor
-- and migration/restore path. No paid credits, Graph calls, learner marks or existing
-- calendar policy changes. Per-centre gate starts disabled; operator approval required.
CREATE SCHEMA unipathway_ielts_tutorial;
REVOKE ALL ON SCHEMA unipathway_ielts_tutorial FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_tutorial TO authenticated;
CREATE TABLE unipathway_ielts_tutorial.gates (
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id), enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE unipathway_ielts_tutorial.participants (
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),user_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('student','lecturer')),enabled boolean NOT NULL DEFAULT false,
 approved_by uuid NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,user_id,kind)
);
CREATE TABLE unipathway_ielts_tutorial.slots (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),tutor_id uuid NOT NULL,
 starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,
 mode text NOT NULL CHECK(mode IN ('online','in_class')),
 topic text NOT NULL CHECK(topic IN ('diagnostic','listening','reading','writing','speaking','grammar','pronunciation')),
 room text,student_id uuid,status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','booked','cancelled','completed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),created_by uuid NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(ends_at=starts_at+interval '25 minutes'),
 CHECK((mode='online' AND room IS NULL) OR (mode='in_class' AND room IS NOT NULL AND length(btrim(room)) BETWEEN 1 AND 120)),
 CHECK((status='open' AND student_id IS NULL) OR (status IN ('booked','completed') AND student_id IS NOT NULL) OR status='cancelled')
);
CREATE INDEX ielts_tutorial_slot_lookup ON unipathway_ielts_tutorial.slots(tenant_id,starts_at,id);
CREATE INDEX ielts_tutorial_tutor_lookup ON unipathway_ielts_tutorial.slots(tenant_id,tutor_id,starts_at);
CREATE INDEX ielts_tutorial_learner_lookup ON unipathway_ielts_tutorial.slots(tenant_id,student_id,starts_at);
CREATE TABLE unipathway_ielts_tutorial.audit (
 request_id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 actor_id uuid NOT NULL,action text NOT NULL,fingerprint text NOT NULL,
 slot_id uuid,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE unipathway_ielts_tutorial.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_tutorial.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_tutorial.slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_tutorial.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_tutorial FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION unipathway_ielts_tutorial.member(t uuid,u uuid,r text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT t IS NOT NULL AND u IS NOT NULL AND r IN ('student','lecturer','centre_director','programme_leader')
 AND EXISTS(SELECT 1 FROM public.tenants n WHERE n.id=t AND n.status::text='active')
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=u AND p.tenant_id=t)
 AND EXISTS(SELECT 1 FROM public.user_roles x WHERE x.user_id=u AND x.tenant_id=t AND x.role::text=r)
 AND (r<>'student' OR EXISTS(SELECT 1 FROM public.ielts_study_plans p WHERE p.tenant_id=t AND p.student_id=u))
$f$;
CREATE FUNCTION unipathway_ielts_tutorial.enabled(t uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.gates g WHERE g.tenant_id=t AND g.enabled)
$f$;
CREATE FUNCTION unipathway_ielts_tutorial.approved(t uuid,u uuid,r text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT unipathway_ielts_tutorial.member(t,u,r) AND EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.participants p WHERE p.tenant_id=t AND p.user_id=u AND p.kind=r AND p.enabled)
$f$;
CREATE FUNCTION unipathway_ielts_tutorial.fingerprint(v jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $f$ SELECT encode(sha256(convert_to(v::text,'UTF8')),'hex') $f$;
CREATE FUNCTION unipathway_ielts_tutorial.receipt(t uuid,a uuid,r uuid,k text,h text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
DECLARE previous unipathway_ielts_tutorial.audit;
BEGIN
 IF r IS NULL THEN RAISE EXCEPTION 'Request ID required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ielts-tutorial:'||r::text,0));
 SELECT * INTO previous FROM unipathway_ielts_tutorial.audit x WHERE x.request_id=r;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF ROW(previous.tenant_id,previous.actor_id,previous.action,previous.fingerprint) IS DISTINCT FROM ROW(t,a,k,h) THEN RAISE EXCEPTION 'Request differs from confirmed action'; END IF;
 RETURN previous.result;
END $f$;
CREATE FUNCTION unipathway_ielts_tutorial.workspace(t uuid,r text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); manager boolean:=r IN ('centre_director','programme_leader'); ok boolean; slot_rows jsonb:='[]'; candidates jsonb:='[]';
BEGIN
 IF NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified IELTS centre membership required' USING ERRCODE='42501'; END IF;
 IF NOT unipathway_ielts_tutorial.enabled(t) THEN RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',false,'eligible',false,'slots',slot_rows,'participants',candidates); END IF;
 ok:=manager OR unipathway_ielts_tutorial.approved(t,a,r);
 IF ok THEN
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.starts_at,q.id),'[]') INTO slot_rows FROM(
  SELECT s.id,s.tenant_id,s.tutor_id,coalesce(tp.full_name,'Assigned tutor') tutor_name,s.starts_at,s.ends_at,s.mode,s.topic,s.room,s.status,s.revision,
   CASE WHEN r='student' AND s.student_id IS DISTINCT FROM a THEN NULL ELSE s.student_id END student_id,
   CASE WHEN r='student' OR s.student_id IS NULL THEN NULL ELSE coalesce(sp.full_name,'Learner') END student_name
  FROM unipathway_ielts_tutorial.slots s
  LEFT JOIN public.profiles tp ON tp.user_id=s.tutor_id AND tp.tenant_id=t
  LEFT JOIN public.profiles sp ON sp.user_id=s.student_id AND sp.tenant_id=t
  WHERE s.tenant_id=t AND s.starts_at>=now()-interval '7 days' AND s.starts_at<=now()+interval '60 days'
   AND (manager OR (r='lecturer' AND s.tutor_id=a) OR (r='student' AND (s.student_id=a OR (s.status='open' AND s.starts_at>now() AND unipathway_ielts_tutorial.approved(t,s.tutor_id,'lecturer')))))
  ORDER BY s.starts_at,s.id LIMIT 201
 )q;
 IF jsonb_array_length(slot_rows)>200 THEN RAISE EXCEPTION 'Tutorial list exceeds verified review limit'; END IF;
 END IF;
 IF manager THEN
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id,q.kind),'[]') INTO candidates FROM(
 SELECT p.user_id id,coalesce(p.full_name,'Centre member') name,x.kind,
  coalesce((SELECT z.enabled FROM unipathway_ielts_tutorial.participants z WHERE z.tenant_id=t AND z.user_id=p.user_id AND z.kind=x.kind),false) approved
 FROM public.profiles p CROSS JOIN (VALUES ('student'),('lecturer')) x(kind)
 WHERE p.tenant_id=t AND unipathway_ielts_tutorial.member(t,p.user_id,x.kind)
 ORDER BY p.user_id,x.kind LIMIT 501
 )q;
 IF jsonb_array_length(candidates)>500 THEN RAISE EXCEPTION 'Participant list exceeds verified review limit'; END IF;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',true,'eligible',ok,'slots',slot_rows,'participants',candidates);
END $f$;
CREATE FUNCTION unipathway_ielts_tutorial.approve(t uuid,r text,req uuid,u uuid,k text,allow boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); h text; prev jsonb; answer jsonb;
BEGIN
 IF r NOT IN ('centre_director','programme_leader') OR NOT unipathway_ielts_tutorial.member(t,a,r) OR NOT unipathway_ielts_tutorial.enabled(t) THEN RAISE EXCEPTION 'Approved centre coordinator required' USING ERRCODE='42501'; END IF;
 IF k IS NULL OR k NOT IN ('student','lecturer') OR allow IS NULL OR u IS NULL OR (allow AND NOT unipathway_ielts_tutorial.member(t,u,k)) THEN RAISE EXCEPTION 'Eligible centre participant required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(r,u,k,allow));prev:=unipathway_ielts_tutorial.receipt(t,a,req,'approve',h);IF prev IS NOT NULL THEN RETURN prev;END IF;
 -- Existing bookings must be resolved explicitly before withdrawing a participant.
 IF NOT allow AND EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.status IN ('open','booked') AND s.ends_at>now() AND ((k='lecturer' AND s.tutor_id=u) OR (k='student' AND s.student_id=u))) THEN RAISE EXCEPTION 'Resolve future tutorial slots before removing approval'; END IF;
 INSERT INTO unipathway_ielts_tutorial.participants(tenant_id,user_id,kind,enabled,approved_by) VALUES(t,u,k,allow,a)
 ON CONFLICT(tenant_id,user_id,kind) DO UPDATE SET enabled=EXCLUDED.enabled,approved_by=a,updated_at=now();
 answer:=jsonb_build_object('tenant_id',t,'user_id',u,'kind',k,'approved',allow);
 INSERT INTO unipathway_ielts_tutorial.audit(request_id,tenant_id,actor_id,action,fingerprint,result) VALUES(req,t,a,'approve',h,answer);
 RETURN answer;
END $f$;
CREATE FUNCTION unipathway_ielts_tutorial.clash(t uuid,slot uuid,tutor uuid,learner uuid,b timestamptz,e timestamptz,rm text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.id<>slot AND s.status IN ('open','booked') AND s.starts_at<e AND s.ends_at>b
 AND (s.tutor_id=tutor OR (learner IS NOT NULL AND s.student_id=learner) OR (rm IS NOT NULL AND lower(btrim(s.room))=lower(btrim(rm)))))
 OR EXISTS(SELECT 1 FROM public.live_class_sessions c LEFT JOIN public.modules m ON m.id=c.module_id AND m.tenant_id=t
 WHERE c.tenant_id=t AND c.status NOT IN ('cancelled','deleted','ended','completed') AND c.starts_at<e AND c.ends_at>b
 AND (c.organiser_user_id=tutor OR m.lecturer_id=tutor OR (rm IS NOT NULL AND c.delivery_mode IN ('hybrid','in_class') AND lower(btrim(c.room_name))=lower(btrim(rm)))
 OR (learner IS NOT NULL AND EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.tenant_id=t AND i.session_id=c.id AND i.user_id=learner AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())))))
$f$;
CREATE FUNCTION unipathway_ielts_tutorial.command(t uuid,r text,req uuid,action text,slot uuid,rev integer,tutor uuid,b timestamptz,md text,topic_value text,rm text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); manager boolean:=r IN ('centre_director','programme_leader'); h text; prior jsonb; s unipathway_ielts_tutorial.slots; answer jsonb;
BEGIN
 IF NOT unipathway_ielts_tutorial.member(t,a,r) OR NOT unipathway_ielts_tutorial.enabled(t) THEN RAISE EXCEPTION 'Tutorial service not authorised' USING ERRCODE='42501'; END IF;
 IF NOT manager AND NOT unipathway_ielts_tutorial.approved(t,a,r) THEN RAISE EXCEPTION 'Approved tutorial participant required' USING ERRCODE='42501'; END IF;
 IF action IS NULL OR action NOT IN ('publish','book','cancel','complete') OR slot IS NULL OR rev IS NULL OR rev<0 THEN RAISE EXCEPTION 'Valid tutorial action required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(r,action,slot,rev,tutor,b,md,topic_value,rm));prior:=unipathway_ielts_tutorial.receipt(t,a,req,action,h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 IF action='publish' THEN
  IF (NOT manager AND (r<>'lecturer' OR a IS DISTINCT FROM tutor)) OR NOT unipathway_ielts_tutorial.approved(t,tutor,'lecturer') THEN RAISE EXCEPTION 'Approved tutor or centre coordinator required'; END IF;
  IF rev<>0 OR b IS NULL OR b<=now() OR b>now()+interval '60 days' OR md IS NULL OR md NOT IN ('online','in_class') OR topic_value IS NULL OR topic_value NOT IN ('diagnostic','listening','reading','writing','speaking','grammar','pronunciation') OR (md='online' AND rm IS NOT NULL) OR (md='in_class' AND (rm IS NULL OR length(btrim(rm)) NOT BETWEEN 1 AND 120)) THEN RAISE EXCEPTION 'Valid future 25-minute appointment required'; END IF;
  IF unipathway_ielts_tutorial.clash(t,slot,tutor,NULL,b,b+interval '25 minutes',rm) THEN RAISE EXCEPTION 'Tutor or room timetable clash'; END IF;
  INSERT INTO unipathway_ielts_tutorial.slots(id,tenant_id,tutor_id,starts_at,ends_at,mode,topic,room,created_by) VALUES(slot,t,tutor,b,b+interval '25 minutes',md,topic_value,btrim(rm),a) RETURNING * INTO s;
 ELSE
  SELECT * INTO s FROM unipathway_ielts_tutorial.slots x WHERE x.id=slot AND x.tenant_id=t FOR UPDATE;
  IF NOT FOUND OR s.revision IS DISTINCT FROM rev THEN RAISE EXCEPTION 'Tutorial changed or is unavailable; refresh'; END IF;
  IF action='book' THEN
   IF r<>'student' OR s.status<>'open' OR s.starts_at<=now() OR NOT unipathway_ielts_tutorial.approved(t,s.tutor_id,'lecturer') THEN RAISE EXCEPTION 'Available future slot required'; END IF;
   IF unipathway_ielts_tutorial.clash(t,slot,s.tutor_id,a,s.starts_at,s.ends_at,s.room) THEN RAISE EXCEPTION 'Tutorial or class timetable clash'; END IF;
   UPDATE unipathway_ielts_tutorial.slots x SET student_id=a,status='booked',revision=x.revision+1,updated_at=now() WHERE x.id=slot AND x.tenant_id=t RETURNING * INTO s;
  ELSIF action='cancel' THEN
   IF NOT (manager OR (r='lecturer' AND s.tutor_id=a) OR (r='student' AND s.student_id=a AND s.starts_at>now())) OR s.status NOT IN ('open','booked') THEN RAISE EXCEPTION 'Cancellation not authorised'; END IF;
   UPDATE unipathway_ielts_tutorial.slots x SET status='cancelled',revision=x.revision+1,updated_at=now() WHERE x.id=slot AND x.tenant_id=t RETURNING * INTO s;
  ELSE
   IF NOT (manager OR (r='lecturer' AND s.tutor_id=a)) OR s.status<>'booked' OR s.ends_at>now() THEN RAISE EXCEPTION 'Only staff may confirm a completed appointment after its end'; END IF;
   UPDATE unipathway_ielts_tutorial.slots x SET status='completed',revision=x.revision+1,updated_at=now() WHERE x.id=slot AND x.tenant_id=t RETURNING * INTO s;
  END IF;
 END IF;
 answer:=jsonb_build_object('id',s.id,'tenant_id',s.tenant_id,'revision',s.revision,'status',s.status);
 INSERT INTO unipathway_ielts_tutorial.audit(request_id,tenant_id,actor_id,action,fingerprint,slot_id,result) VALUES(req,t,a,action,h,s.id,answer);
 RETURN answer;
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_tutorial FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_tutorial.workspace(uuid,text),unipathway_ielts_tutorial.approve(uuid,text,uuid,uuid,text,boolean),unipathway_ielts_tutorial.command(uuid,text,uuid,text,uuid,integer,uuid,timestamptz,text,text,text) TO authenticated;
CREATE FUNCTION public.get_ielts_tutorial_workspace(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.set_ielts_tutorial_participant(p_tenant uuid,p_role text,p_request uuid,p_user uuid,p_kind text,p_enabled boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.approve(p_tenant,p_role,p_request,p_user,p_kind,p_enabled) $f$;
CREATE FUNCTION public.manage_ielts_tutorial_slot(p_tenant uuid,p_role text,p_request uuid,p_action text,p_slot uuid,p_revision integer,p_tutor uuid DEFAULT NULL,p_start timestamptz DEFAULT NULL,p_mode text DEFAULT NULL,p_topic text DEFAULT NULL,p_room text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.command(p_tenant,p_role,p_request,p_action,p_slot,p_revision,p_tutor,p_start,p_mode,p_topic,p_room) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_tutorial_workspace(uuid,text),public.set_ielts_tutorial_participant(uuid,text,uuid,uuid,text,boolean),public.manage_ielts_tutorial_slot(uuid,text,uuid,text,uuid,integer,uuid,timestamptz,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_tutorial_workspace(uuid,text),public.set_ielts_tutorial_participant(uuid,text,uuid,uuid,text,boolean),public.manage_ielts_tutorial_slot(uuid,text,uuid,text,uuid,integer,uuid,timestamptz,text,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
-- Install only after the reviewed classroom delivery and IELTS tutorial candidates.
-- All authenticated scheduler ACLs, return contracts and provider operations are preserved.
-- Reconcile existing function bodies against those candidates before hosted installation.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.clash(uuid,uuid,uuid,uuid,timestamptz,timestamptz,text)') IS NULL
 OR to_regprocedure('public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean)') IS NULL
 OR to_regprocedure('public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer)') IS NULL
 THEN RAISE EXCEPTION 'Classroom and tutorial predecessor migrations must be installed'; END IF;
 IF position('chosen_organiser' IN pg_get_functiondef('public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer)'::regprocedure))=0
 OR position('Use the delivery-mode scheduler' IN pg_get_functiondef('public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean)'::regprocedure))=0
 THEN RAISE EXCEPTION 'Scheduler differs from reviewed delivery predecessor; reconcile before replacement'; END IF;
END $preflight$;

-- The calling calendar command already holds the tenant advisory transaction lock (salt 654).
-- Keep existing open/booked commitments protected even when new tutorial bookings are disabled.
CREATE FUNCTION unipathway_ielts_tutorial.assert_calendar_clear(t uuid,organiser uuid,lecturer uuid,learners uuid[],b timestamptz,e timestamptz,rm text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE people uuid[]:=array_remove(ARRAY[organiser,lecturer]||coalesce(learners,ARRAY[]::uuid[]),NULL);
BEGIN
 IF EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s
  WHERE s.tenant_id=t AND s.status IN ('open','booked') AND s.starts_at<e AND s.ends_at>b
  AND (s.tutor_id=ANY(people) OR s.student_id=ANY(people)
    OR (rm IS NOT NULL AND s.mode='in_class' AND lower(btrim(s.room))=lower(btrim(rm)))))
 THEN RAISE EXCEPTION 'IELTS tutorial timetable clash; reconcile tutor, learner or room reservation before saving' USING ERRCODE='23P01'; END IF;
END $f$;
REVOKE ALL ON FUNCTION unipathway_ielts_tutorial.assert_calendar_clear(uuid,uuid,uuid,uuid[],timestamptz,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role;

-- Reciprocal tutorial checks include people with more than one academic role.
CREATE OR REPLACE FUNCTION unipathway_ielts_tutorial.clash(t uuid,slot uuid,tutor uuid,learner uuid,b timestamptz,e timestamptz,rm text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.id<>slot AND s.status IN ('open','booked') AND s.starts_at<e AND s.ends_at>b
 AND (s.tutor_id IN (tutor,learner) OR s.student_id IN (tutor,learner) OR (rm IS NOT NULL AND s.mode='in_class' AND lower(btrim(s.room))=lower(btrim(rm)))))
 OR EXISTS(SELECT 1 FROM public.live_class_sessions c LEFT JOIN public.modules m ON m.id=c.module_id AND m.tenant_id=t
 WHERE c.tenant_id=t AND c.status NOT IN ('cancelled','deleted','ended','completed') AND c.starts_at<e AND c.ends_at>b
 AND (c.organiser_user_id IN (tutor,learner) OR m.lecturer_id IN (tutor,learner)
 OR (rm IS NOT NULL AND c.delivery_mode IN ('hybrid','in_class') AND lower(btrim(c.room_name))=lower(btrim(rm)))
 OR EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.tenant_id=t AND i.session_id=c.id AND i.user_id IN (tutor,learner) AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now()))))
$f$;
REVOKE ALL ON FUNCTION unipathway_ielts_tutorial.clash(uuid,uuid,uuid,uuid,timestamptz,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.save_uni_calendar_class(p_id uuid,p_module uuid,p_organiser uuid,p_title text,p_start timestamptz,p_end timestamptz,p_students uuid[],p_revision integer DEFAULT 0,p_cancel boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.modules;s public.live_class_sessions;j public.uni_calendar_jobs;v uuid; old_state jsonb;
BEGIN
 SELECT * INTO m FROM public.modules WHERE id=p_module;
 IF auth.uid() IS NULL OR m.id IS NULL OR NOT unipathway_acl.module_access(m.id,m.tenant_id,true) THEN RAISE EXCEPTION 'Assigned module required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(m.tenant_id::text,654));
 SELECT * INTO j FROM public.uni_calendar_jobs WHERE session_id=p_id FOR UPDATE;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_id FOR UPDATE;
 IF s.id IS NOT NULL AND (s.module_id<>p_module OR s.tenant_id<>m.tenant_id OR s.organiser_user_id<>p_organiser OR j.session_id IS NULL OR j.revision<>p_revision) THEN RAISE EXCEPTION 'Class changed or belongs to another scope';END IF;
 IF s.id IS NOT NULL AND s.delivery_mode<>'online' THEN RAISE EXCEPTION 'Use the delivery-mode scheduler for this class';END IF;
 IF p_revision IS NULL OR p_revision<0 OR p_organiser IS NULL THEN RAISE EXCEPTION 'Current revision and organiser required';END IF;
 IF s.id IS NULL AND p_revision<>0 THEN RAISE EXCEPTION 'Class no longer exists';END IF;
 IF j.status IN ('processing','needs_review') THEN RAISE EXCEPTION 'Provider operation must be reviewed before changing this class';END IF;
 IF p_id IS NULL OR p_cancel IS NULL OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end-p_start>interval '12 hours' OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 120 OR p_students IS NULL OR cardinality(p_students)>300 THEN RAISE EXCEPTION 'Valid title, times and up to 300 students required';END IF;
 IF NOT p_cancel AND p_end<=now() THEN RAISE EXCEPTION 'Future class required';END IF;
 IF p_cancel AND s.id IS NULL THEN RAISE EXCEPTION 'Existing class required';END IF;
 IF NOT p_cancel AND NOT EXISTS(SELECT 1 FROM public.microsoft_education_accounts a WHERE a.tenant_id=m.tenant_id AND a.user_id=p_organiser AND a.disabled_at IS NULL AND a.entra_object_id IS NOT NULL AND a.role_type IN ('lecturer','staff','moderator') AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled')) THEN RAISE EXCEPTION 'Connected and enabled Microsoft organiser required';END IF;
 IF NOT p_cancel THEN
  PERFORM unipathway_ielts_tutorial.assert_calendar_clear(m.tenant_id,p_organiser,m.lecturer_id,p_students,p_start,p_end,NULL);
  IF EXISTS(SELECT 1 FROM unnest(p_students) u WHERE u IS NULL OR NOT EXISTS(SELECT 1 FROM public.student_enrolments e JOIN public.profiles p ON p.user_id=e.student_id AND p.tenant_id=e.tenant_id WHERE e.student_id=u AND e.programme_id=m.programme_id AND e.tenant_id=m.tenant_id AND e.status='active')) THEN RAISE EXCEPTION 'Every invitee needs an active module programme enrolment';END IF;
  IF EXISTS(SELECT 1 FROM public.live_class_sessions x JOIN public.modules xm ON xm.id=x.module_id
    WHERE x.tenant_id=m.tenant_id AND x.id<>p_id AND x.status NOT IN ('cancelled','deleted') AND tstzrange(x.starts_at,x.ends_at,'[)')&&tstzrange(p_start,p_end,'[)')
    AND (x.organiser_user_id=p_organiser OR xm.lecturer_id=m.lecturer_id OR x.module_id=m.id OR EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.session_id=x.id AND i.user_id=ANY(p_students) AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())))) THEN RAISE EXCEPTION 'Organiser, teacher, module or student timetable clash';END IF;
 END IF;
 old_state:=CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END;
 INSERT INTO public.live_class_sessions(id,tenant_id,module_id,organiser_user_id,title,starts_at,ends_at,status,capacity,teams_sync_status)
 VALUES(p_id,m.tenant_id,m.id,p_organiser,trim(p_title),p_start,p_end,CASE WHEN p_cancel THEN 'cancelled' ELSE 'scheduled' END,greatest(20,cardinality(p_students)),'queued')
 ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,status=EXCLUDED.status,capacity=EXCLUDED.capacity,teams_sync_status='queued';
 UPDATE public.live_class_invitations SET status='revoked' WHERE session_id=p_id AND (p_cancel OR NOT(user_id=ANY(p_students)));
 IF NOT p_cancel THEN
  INSERT INTO public.live_class_invitations(tenant_id,session_id,user_id,invited_by,status)
  SELECT m.tenant_id,p_id,u,auth.uid(),'invited' FROM (SELECT DISTINCT unnest(p_students) u) x
  ON CONFLICT(session_id,user_id) DO UPDATE SET status='invited',expires_at=NULL;
 END IF;
 INSERT INTO public.uni_calendar_jobs(session_id,tenant_id,requested_by) VALUES(p_id,m.tenant_id,auth.uid()) ON CONFLICT(session_id) DO UPDATE SET revision=uni_calendar_jobs.revision+1,status='queued',verify_only=false,requested_by=auth.uid(),error_code=NULL,updated_at=now();
 INSERT INTO public.uni_calendar_audit(session_id,tenant_id,actor,action,details) VALUES(p_id,m.tenant_id,auth.uid(),CASE WHEN p_cancel THEN 'cancellation_queued' ELSE 'calendar_change_queued' END,jsonb_build_object('previous',old_state,'start',p_start,'end',p_end,'students',p_students));
 RETURN p_id;
END $$;

CREATE OR REPLACE FUNCTION public.save_uni_delivery_class(p_id uuid,p_module uuid,p_organiser uuid,p_title text,p_start timestamptz,p_end timestamptz,p_students uuid[],p_remote_students uuid[],p_delivery text,p_room text,p_revision integer DEFAULT 0) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.modules;s public.live_class_sessions;j public.uni_calendar_jobs;v uuid; old_state jsonb; p_cancel constant boolean := false; local_only boolean := p_delivery='in_class'; deferred boolean := p_delivery='hybrid' AND p_organiser IS NULL; chosen_organiser uuid; held boolean := false;
BEGIN
 IF p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'Current class revision required'; END IF;
 IF p_delivery IS NULL OR p_delivery NOT IN ('online','hybrid','in_class') OR p_students IS NULL OR p_remote_students IS NULL OR array_position(p_remote_students,NULL) IS NOT NULL OR NOT (p_remote_students <@ p_students) THEN RAISE EXCEPTION 'Valid delivery and learner allocation required';END IF;
 IF (p_delivery='online' AND NOT (p_students <@ p_remote_students)) OR (local_only AND cardinality(p_remote_students)<>0) THEN RAISE EXCEPTION 'Learner allocation conflicts with delivery mode';END IF;
 IF (p_delivery='online' AND p_room IS NOT NULL) OR (p_delivery<>'online' AND (p_room IS NULL OR length(trim(p_room)) NOT BETWEEN 1 AND 120)) THEN RAISE EXCEPTION 'Valid classroom location required';END IF;
 SELECT * INTO m FROM public.modules WHERE id=p_module;
 IF auth.uid() IS NULL OR m.id IS NULL OR NOT unipathway_acl.module_access(m.id,m.tenant_id,true) THEN RAISE EXCEPTION 'Assigned module required';END IF;
 chosen_organiser:=CASE WHEN deferred THEN m.lecturer_id ELSE p_organiser END;
 IF chosen_organiser IS NULL THEN RAISE EXCEPTION 'Assigned lecturer or connected organiser required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(m.tenant_id::text,654));
 SELECT * INTO j FROM public.uni_calendar_jobs WHERE session_id=p_id FOR UPDATE;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_id FOR UPDATE;
 held:=coalesce(s.delivery_mode='hybrid' AND s.teams_sync_status='setup_required' AND s.provider_event_id IS NULL AND s.provider_meeting_id IS NULL AND s.join_url IS NULL AND j.status='completed',false);
 IF s.id IS NOT NULL AND (s.module_id IS DISTINCT FROM p_module OR s.tenant_id IS DISTINCT FROM m.tenant_id OR (s.organiser_user_id IS DISTINCT FROM chosen_organiser AND NOT held) OR j.session_id IS NULL OR j.tenant_id IS DISTINCT FROM m.tenant_id OR j.revision IS DISTINCT FROM p_revision OR s.status IN ('cancelled','deleted','ended','completed')) THEN RAISE EXCEPTION 'Class changed or belongs to another scope';END IF;
 IF deferred AND s.id IS NOT NULL AND NOT held THEN RAISE EXCEPTION 'Only a hybrid plan without a provider meeting may stay on hold'; END IF;
 IF s.id IS NOT NULL AND s.delivery_mode<>p_delivery THEN RAISE EXCEPTION 'Cancel and reschedule to change class delivery mode';END IF;
 IF s.id IS NULL AND p_revision<>0 THEN RAISE EXCEPTION 'Class no longer exists';END IF;
 IF j.status IN ('processing','needs_review') THEN RAISE EXCEPTION 'Provider operation must be reviewed before changing this class';END IF;
 IF p_id IS NULL OR p_cancel IS NULL OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end-p_start>interval '12 hours' OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 120 OR p_students IS NULL OR cardinality(p_students)>300 THEN RAISE EXCEPTION 'Valid title, times and up to 300 students required';END IF;
 IF NOT p_cancel AND p_end<=now() THEN RAISE EXCEPTION 'Future class required';END IF;
 IF p_cancel AND s.id IS NULL THEN RAISE EXCEPTION 'Existing class required';END IF;
 IF (local_only OR deferred) AND (chosen_organiser IS DISTINCT FROM m.lecturer_id OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=chosen_organiser AND p.tenant_id=m.tenant_id)) THEN RAISE EXCEPTION 'Assigned centre lecturer required for local planning';END IF;
 IF NOT local_only AND NOT deferred AND NOT p_cancel AND NOT EXISTS(SELECT 1 FROM public.microsoft_education_accounts a WHERE a.tenant_id=m.tenant_id AND a.user_id=p_organiser AND a.disabled_at IS NULL AND a.entra_object_id IS NOT NULL AND a.role_type IN ('lecturer','staff','moderator') AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled')) THEN RAISE EXCEPTION 'Connected and enabled Microsoft organiser required';END IF;
 IF NOT p_cancel THEN
  PERFORM unipathway_ielts_tutorial.assert_calendar_clear(m.tenant_id,chosen_organiser,m.lecturer_id,p_students,p_start,p_end,CASE WHEN p_delivery='online' THEN NULL ELSE p_room END);
  IF EXISTS(SELECT 1 FROM unnest(p_students) u WHERE u IS NULL OR NOT EXISTS(SELECT 1 FROM public.student_enrolments e JOIN public.profiles p ON p.user_id=e.student_id AND p.tenant_id=e.tenant_id WHERE e.student_id=u AND e.programme_id=m.programme_id AND e.tenant_id=m.tenant_id AND e.status='active')) THEN RAISE EXCEPTION 'Every invitee needs an active module programme enrolment';END IF;
  IF EXISTS(SELECT 1 FROM public.live_class_sessions x JOIN public.modules xm ON xm.id=x.module_id
    WHERE x.tenant_id=m.tenant_id AND x.id<>p_id AND x.status NOT IN ('cancelled','deleted') AND tstzrange(x.starts_at,x.ends_at,'[)')&&tstzrange(p_start,p_end,'[)')
    AND ((p_delivery<>'online' AND x.delivery_mode<>'online' AND lower(x.room_name)=lower(trim(p_room))) OR x.organiser_user_id=chosen_organiser OR xm.lecturer_id=m.lecturer_id OR x.module_id=m.id OR EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.session_id=x.id AND i.user_id=ANY(p_students) AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())))) THEN RAISE EXCEPTION 'Organiser, teacher, module or student timetable clash';END IF;
 END IF;
 old_state:=CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END;
 INSERT INTO public.live_class_sessions(id,tenant_id,module_id,organiser_user_id,title,starts_at,ends_at,status,capacity,teams_sync_status,delivery_mode,room_name,provider,recording_enabled,transcript_enabled)
 VALUES(p_id,m.tenant_id,m.id,chosen_organiser,trim(p_title),p_start,p_end,CASE WHEN p_cancel THEN 'cancelled' ELSE 'scheduled' END,greatest(20,cardinality(p_students)),CASE WHEN local_only THEN 'not_required' WHEN deferred THEN 'setup_required' ELSE 'queued' END,p_delivery,trim(p_room),CASE WHEN local_only THEN 'local_classroom' ELSE 'microsoft_teams' END,NOT local_only,NOT local_only)
 ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,status=EXCLUDED.status,capacity=EXCLUDED.capacity,teams_sync_status=EXCLUDED.teams_sync_status,room_name=EXCLUDED.room_name,organiser_user_id=EXCLUDED.organiser_user_id;
 UPDATE public.live_class_invitations SET status='revoked' WHERE session_id=p_id AND (p_cancel OR NOT(user_id=ANY(p_students)));
 IF NOT p_cancel THEN
  INSERT INTO public.live_class_invitations(tenant_id,session_id,user_id,invited_by,status,attendance_mode)
  SELECT m.tenant_id,p_id,u,auth.uid(),'invited',CASE WHEN u=ANY(p_remote_students) THEN 'remote' ELSE 'in_class' END FROM (SELECT DISTINCT unnest(p_students) u) x
  ON CONFLICT(session_id,user_id) DO UPDATE SET status='invited',expires_at=NULL,attendance_mode=EXCLUDED.attendance_mode;
 END IF;
 INSERT INTO public.uni_calendar_jobs(session_id,tenant_id,requested_by,status) VALUES(p_id,m.tenant_id,auth.uid(),CASE WHEN local_only OR deferred THEN 'completed' ELSE 'queued' END) ON CONFLICT(session_id) DO UPDATE SET revision=uni_calendar_jobs.revision+1,status=EXCLUDED.status,verify_only=false,requested_by=auth.uid(),error_code=NULL,updated_at=now();
 INSERT INTO public.uni_calendar_audit(session_id,tenant_id,actor,action,details) VALUES(p_id,m.tenant_id,auth.uid(),CASE WHEN local_only THEN 'local_class_saved' WHEN deferred THEN 'hybrid_plan_saved_without_provider' ELSE 'calendar_change_queued' END,jsonb_build_object('previous',old_state,'start',p_start,'end',p_end,'students',p_students,'remote_students',p_remote_students,'delivery_mode',p_delivery,'room',p_room));
 RETURN p_id;
END $$;

REVOKE ALL ON FUNCTION public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean),public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean),public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer) TO authenticated;
NOTIFY pgrst,'reload schema';
-- Forward-only waiting-list requests and read-time availability notices.
-- Requires installed tutorial booking candidate. No external messages, automatic bookings,
-- payments or reserved queue priority. Per-centre existing tutorial gate is authoritative.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.clash(uuid,uuid,uuid,uuid,timestamptz,timestamptz,text)') IS NULL THEN RAISE EXCEPTION 'Install reviewed tutorial predecessor first'; END IF;
END $preflight$;
CREATE TABLE unipathway_ielts_tutorial.waitlist (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),student_id uuid NOT NULL,
 topic text NOT NULL CHECK(topic IN ('diagnostic','listening','reading','writing','speaking','grammar','pronunciation')),
 mode text NOT NULL CHECK(mode IN ('online','in_class')),
 status text NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','withdrawn','fulfilled')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 requested_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days',
 fulfilled_slot uuid REFERENCES unipathway_ielts_tutorial.slots(id),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,student_id,topic,mode),
 CHECK(expires_at>requested_at),
 CHECK((status='fulfilled')=(fulfilled_slot IS NOT NULL))
);
CREATE INDEX ielts_waitlist_centre_queue ON unipathway_ielts_tutorial.waitlist(tenant_id,status,requested_at,id);
ALTER TABLE unipathway_ielts_tutorial.waitlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_ielts_tutorial.waitlist FROM PUBLIC,anon,authenticated,service_role;

-- Count only open, approved, non-conflicting actual slots. No private details leak to peers.
CREATE FUNCTION unipathway_ielts_tutorial.wait_matches(t uuid,u uuid,k text,md text) RETURNS integer
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT count(*)::integer FROM unipathway_ielts_tutorial.slots s
 WHERE s.tenant_id=t AND s.topic=k AND s.mode=md AND s.status='open'
 AND s.starts_at>now() AND s.starts_at<=now()+interval '30 days'
 AND unipathway_ielts_tutorial.approved(t,u,'student') AND unipathway_ielts_tutorial.approved(t,s.tutor_id,'lecturer')
 AND NOT unipathway_ielts_tutorial.clash(t,s.id,s.tutor_id,u,s.starts_at,s.ends_at,s.room)
$f$;
CREATE FUNCTION unipathway_ielts_tutorial.wait_workspace(t uuid,r text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); manager boolean:=r IN ('centre_director','programme_leader'); rows jsonb:='[]'; ok boolean;
BEGIN
 IF r NOT IN ('student','centre_director','programme_leader') OR NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified centre membership required' USING ERRCODE='42501'; END IF;
 IF NOT unipathway_ielts_tutorial.enabled(t) THEN RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',false,'eligible',false,'requests',rows); END IF;
 ok:=manager OR unipathway_ielts_tutorial.approved(t,a,'student');
 IF ok THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.requested_at,q.id),'[]') INTO rows FROM(
   SELECT w.id,w.tenant_id,w.student_id,CASE WHEN manager THEN coalesce(p.full_name,'Learner') ELSE NULL END student_name,w.topic,w.mode,w.status,w.revision,w.requested_at,w.expires_at,w.fulfilled_slot,
    CASE WHEN w.status='waiting' AND w.expires_at>now() THEN unipathway_ielts_tutorial.wait_matches(t,w.student_id,w.topic,w.mode) ELSE 0 END matching_count
   FROM unipathway_ielts_tutorial.waitlist w LEFT JOIN public.profiles p ON p.user_id=w.student_id AND p.tenant_id=t
   WHERE w.tenant_id=t AND ((r='student' AND w.student_id=a) OR (manager AND w.status='waiting' AND w.expires_at>now() AND unipathway_ielts_tutorial.approved(t,w.student_id,'student')))
   ORDER BY w.requested_at,w.id LIMIT 201
  ) q;
  IF jsonb_array_length(rows)>200 THEN RAISE EXCEPTION 'Waiting list exceeds verified review limit'; END IF;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',true,'eligible',ok,'requests',rows);
END $f$;
CREATE FUNCTION unipathway_ielts_tutorial.wait_command(t uuid,req uuid,action text,entry uuid,rev integer,k text,md text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); h text; prior jsonb; w unipathway_ielts_tutorial.waitlist; answer jsonb;
BEGIN
 IF NOT unipathway_ielts_tutorial.approved(t,a,'student') OR NOT unipathway_ielts_tutorial.enabled(t) THEN RAISE EXCEPTION 'Approved learner required' USING ERRCODE='42501'; END IF;
 IF action IS NULL OR action NOT IN ('join','withdraw') OR entry IS NULL OR rev IS NULL OR rev<0 OR k IS NULL OR k NOT IN ('diagnostic','listening','reading','writing','speaking','grammar','pronunciation') OR md IS NULL OR md NOT IN ('online','in_class') THEN RAISE EXCEPTION 'Valid waiting-list action required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(action,entry,rev,k,md));
 prior:=unipathway_ielts_tutorial.receipt(t,a,req,'waitlist_'||action,h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 SELECT * INTO w FROM unipathway_ielts_tutorial.waitlist x WHERE x.tenant_id=t AND x.student_id=a AND x.topic=k AND x.mode=md FOR UPDATE;
 IF FOUND AND (w.id IS DISTINCT FROM entry OR w.revision IS DISTINCT FROM rev) THEN RAISE EXCEPTION 'Waiting-list request changed; refresh'; END IF;
 IF NOT FOUND AND rev<>0 THEN RAISE EXCEPTION 'Waiting-list request unavailable; refresh'; END IF;
 IF action='join' THEN
  IF w.id IS NOT NULL AND w.status='waiting' AND w.expires_at>now() THEN RAISE EXCEPTION 'Already waiting for this topic and delivery mode'; END IF;
  IF EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.student_id=a AND s.topic=k AND s.mode=md AND s.status='booked' AND s.ends_at>now()) THEN RAISE EXCEPTION 'Existing matching tutorial reservation'; END IF;
  IF w.id IS NULL THEN
   INSERT INTO unipathway_ielts_tutorial.waitlist(id,tenant_id,student_id,topic,mode) VALUES(entry,t,a,k,md) RETURNING * INTO w;
  ELSE
   UPDATE unipathway_ielts_tutorial.waitlist x SET status='waiting',requested_at=now(),expires_at=now()+interval '30 days',fulfilled_slot=NULL,revision=x.revision+1,updated_at=now()
    WHERE x.id=entry AND x.tenant_id=t AND x.student_id=a RETURNING * INTO w;
  END IF;
 ELSE
  IF w.id IS NULL OR w.status<>'waiting' THEN RAISE EXCEPTION 'Active waiting-list request required'; END IF;
  UPDATE unipathway_ielts_tutorial.waitlist x SET status='withdrawn',revision=x.revision+1,updated_at=now() WHERE x.id=entry AND x.tenant_id=t AND x.student_id=a RETURNING * INTO w;
 END IF;
 answer:=jsonb_build_object('id',w.id,'tenant_id',w.tenant_id,'student_id',w.student_id,'topic',w.topic,'mode',w.mode,'revision',w.revision,'status',w.status);
 INSERT INTO unipathway_ielts_tutorial.audit(request_id,tenant_id,actor_id,action,fingerprint,result) VALUES(req,t,a,'waitlist_'||action,h,answer);
 RETURN answer;
END $f$;
-- Mark a matching request fulfilled only after the actual booking is saved.
-- A later cancellation is not an automatic rejoin or a new reservation.
CREATE FUNCTION unipathway_ielts_tutorial.fulfil_waitlist() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE w unipathway_ielts_tutorial.waitlist;
BEGIN
 IF NEW.status='booked' AND OLD.status='open' AND NEW.student_id IS NOT NULL THEN
  UPDATE unipathway_ielts_tutorial.waitlist x SET status='fulfilled',fulfilled_slot=NEW.id,revision=x.revision+1,updated_at=now()
   WHERE x.tenant_id=NEW.tenant_id AND x.student_id=NEW.student_id AND x.topic=NEW.topic AND x.mode=NEW.mode AND x.status='waiting' AND x.expires_at>now()
   RETURNING * INTO w;
  IF FOUND THEN
   INSERT INTO unipathway_ielts_tutorial.audit(request_id,tenant_id,actor_id,action,fingerprint,slot_id,result)
    VALUES(gen_random_uuid(),w.tenant_id,NEW.student_id,'waitlist_fulfilled',unipathway_ielts_tutorial.fingerprint(jsonb_build_array(w.id,w.revision,NEW.id)),NEW.id,jsonb_build_object('id',w.id,'revision',w.revision,'status','fulfilled'));
  END IF;
 END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_tutorial_waitlist_fulfil AFTER UPDATE OF status ON unipathway_ielts_tutorial.slots FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_tutorial.fulfil_waitlist();
REVOKE ALL ON FUNCTION unipathway_ielts_tutorial.wait_matches(uuid,uuid,text,text),unipathway_ielts_tutorial.wait_workspace(uuid,text),unipathway_ielts_tutorial.wait_command(uuid,uuid,text,uuid,integer,text,text),unipathway_ielts_tutorial.fulfil_waitlist() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_tutorial.wait_workspace(uuid,text),unipathway_ielts_tutorial.wait_command(uuid,uuid,text,uuid,integer,text,text) TO authenticated;
CREATE FUNCTION public.get_ielts_tutorial_waitlist(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.wait_workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.manage_ielts_tutorial_waitlist(p_tenant uuid,p_request uuid,p_action text,p_entry uuid,p_revision integer,p_topic text,p_mode text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.wait_command(p_tenant,p_request,p_action,p_entry,p_revision,p_topic,p_mode) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_tutorial_waitlist(uuid,text),public.manage_ielts_tutorial_waitlist(uuid,uuid,text,uuid,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_tutorial_waitlist(uuid,text),public.manage_ielts_tutorial_waitlist(uuid,uuid,text,uuid,integer,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
-- Independent IELTS study-time evidence. Requires accepted classroom register, Teams
-- evidence and tutorial foundations. No historical backfill, official certificates or marks.
DO $preflight$
BEGIN
 IF to_regclass('public.uni_session_register') IS NULL OR to_regclass('public.uni_teams_attendance_imports') IS NULL OR to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.member(uuid,uuid,text)') IS NULL
 OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='live_class_sessions' AND column_name='actual_ended_at' AND data_type='timestamp with time zone')
 OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='live_class_sessions' AND column_name='end_evidence_reference')
 THEN RAISE EXCEPTION 'Reconcile classroom end, register, provider and tutorial predecessors first'; END IF;
END $preflight$;
CREATE SCHEMA unipathway_ielts_study;
REVOKE ALL ON SCHEMA unipathway_ielts_study FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_study TO authenticated;
CREATE TABLE unipathway_ielts_study.gates(tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false);
CREATE TABLE unipathway_ielts_study.classifications(
 session_id uuid PRIMARY KEY REFERENCES public.live_class_sessions(id),tenant_id uuid NOT NULL REFERENCES public.tenants(id),enabled boolean NOT NULL,
 revision integer NOT NULL CHECK(revision>0),classified_by uuid NOT NULL,updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE unipathway_ielts_study.records(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),student_id uuid NOT NULL,
 source_kind text NOT NULL CHECK(source_kind IN ('class','tutorial')),source_id uuid NOT NULL,
 title text NOT NULL,starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,
 minutes integer NOT NULL CHECK(minutes BETWEEN 1 AND 720),source_hash text NOT NULL,
 evidence_note text NOT NULL CHECK(length(btrim(evidence_note)) BETWEEN 5 AND 500),submitted_by uuid NOT NULL,submitted_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),reviewed_by uuid,reviewed_at timestamptz,review_note text,
 UNIQUE(tenant_id,student_id,source_kind,source_id),
 CHECK(ends_at>starts_at),
 CHECK((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL) OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_by<>submitted_by AND reviewed_at IS NOT NULL AND length(btrim(review_note)) BETWEEN 5 AND 500))
);
CREATE INDEX ielts_study_student ON unipathway_ielts_study.records(tenant_id,student_id,starts_at);
CREATE TABLE unipathway_ielts_study.audit(
 request_id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor_id uuid NOT NULL,
 action text NOT NULL,fingerprint text NOT NULL,source_id uuid NOT NULL,result jsonb NOT NULL,previous jsonb,after_state jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE unipathway_ielts_study.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_study.classifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_study.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_study.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_study FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION unipathway_ielts_study.enabled(t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM unipathway_ielts_study.gates g WHERE g.tenant_id=t AND g.enabled)
$f$;
CREATE FUNCTION unipathway_ielts_study.receipt(t uuid,a uuid,req uuid,k text,h text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
DECLARE v unipathway_ielts_study.audit;
BEGIN
 IF req IS NULL THEN RAISE EXCEPTION 'Request ID required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ielts-study:'||req::text,0));
 SELECT * INTO v FROM unipathway_ielts_study.audit x WHERE x.request_id=req;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF ROW(v.tenant_id,v.actor_id,v.action,v.fingerprint) IS DISTINCT FROM ROW(t,a,k,h) THEN RAISE EXCEPTION 'Request differs from recorded action';END IF;
 RETURN v.result;
END $f$;
-- Only the assigned module lecturer / tutorial tutor or verified coordinator is a staff actor.
CREATE FUNCTION unipathway_ielts_study.staff_source(t uuid,a uuid,r text,k text,source uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT unipathway_ielts_tutorial.member(t,a,r) AND (r IN ('centre_director','programme_leader') OR (r='lecturer' AND (
  (k='class' AND EXISTS(SELECT 1 FROM public.live_class_sessions s JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=t WHERE s.id=source AND s.tenant_id=t AND m.lecturer_id=a))
  OR (k='tutorial' AND EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.id=source AND s.tenant_id=t AND s.tutor_id=a)))))
$f$;
-- Returns an authoritative cap and source fingerprint. The cap is not attendance duration:
-- a staff attestation and separate approval are required, and stale evidence is never counted.
CREATE FUNCTION unipathway_ielts_study.evidence(t uuid,k text,source uuid,u uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE s public.live_class_sessions; h unipathway_ielts_study.classifications; i public.live_class_invitations; reg public.uni_session_register; imp public.uni_teams_attendance_imports; slot unipathway_ielts_tutorial.slots; cap integer; secs integer; matches integer; v jsonb;
BEGIN
 IF NOT unipathway_ielts_tutorial.member(t,u,'student') THEN RETURN NULL;END IF;
 IF k='tutorial' THEN
  SELECT * INTO slot FROM unipathway_ielts_tutorial.slots x WHERE x.id=source AND x.tenant_id=t AND x.student_id=u AND x.status='completed' AND x.ends_at<=now();
  IF NOT FOUND THEN RETURN NULL;END IF;
  v:=jsonb_build_object('title',initcap(slot.topic)||' tutorial','starts_at',slot.starts_at,'ends_at',slot.ends_at,'max_minutes',25,'source_revision',slot.revision,'student_id',u,'source_id',source,'source_kind',k);
 ELSIF k='class' THEN
  SELECT * INTO h FROM unipathway_ielts_study.classifications x WHERE x.session_id=source AND x.tenant_id=t AND x.enabled;
  IF NOT FOUND THEN RETURN NULL;END IF;
  SELECT * INTO s FROM public.live_class_sessions x WHERE x.id=source AND x.tenant_id=t AND x.status='ended' AND x.actual_ended_at IS NOT NULL AND x.actual_ended_at<=now() AND x.actual_ended_at>x.starts_at AND x.ends_at<=now() AND length(btrim(coalesce(x.end_evidence_reference,'')))>=5;
  IF NOT FOUND THEN RETURN NULL;END IF;
  SELECT * INTO i FROM public.live_class_invitations x WHERE x.session_id=s.id AND x.tenant_id=t AND x.user_id=u AND x.status IN ('invited','accepted') AND (x.expires_at IS NULL OR x.expires_at>=s.ends_at);
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.modules m JOIN public.student_enrolments e ON e.programme_id=m.programme_id AND e.tenant_id=t AND e.student_id=u AND e.status='active' WHERE m.id=s.module_id AND m.tenant_id=t) THEN RETURN NULL;END IF;
  SELECT * INTO reg FROM public.uni_session_register x WHERE x.session_id=s.id AND x.tenant_id=t AND x.student_id=u AND x.mark IN ('present','late');
  IF NOT FOUND THEN RETURN NULL;END IF;
  cap:=least(720,floor(extract(epoch FROM least(s.actual_ended_at,s.ends_at)-s.starts_at)/60)::integer);
  IF i.attendance_mode='in_class' THEN
   IF reg.evidence_source<>'room_observation' OR s.delivery_mode NOT IN ('hybrid','in_class') THEN RETURN NULL;END IF;
  ELSIF i.attendance_mode='remote' THEN
   IF reg.evidence_source<>'reviewed_teams_report' OR s.delivery_mode='in_class' OR s.provider<>'microsoft_teams' THEN RETURN NULL;END IF;
   SELECT * INTO imp FROM public.uni_teams_attendance_imports x WHERE x.session_id=s.id AND x.tenant_id=t AND x.status='complete' AND x.imported_at IS NOT NULL;
   IF NOT FOUND THEN RETURN NULL;END IF;
   SELECT count(*)::integer,min(CASE WHEN (z.value->>'seconds') ~ '^[0-9]{1,6}$' THEN (z.value->>'seconds')::integer ELSE NULL END) INTO matches,secs FROM jsonb_array_elements(imp.evidence) z WHERE z.value->>'student_id'=u::text;
   IF matches<>1 OR secs IS NULL OR secs<=0 THEN RETURN NULL;END IF;
   cap:=least(cap,floor(secs/60.0)::integer);
  ELSE RETURN NULL;END IF;
  IF cap<1 THEN RETURN NULL;END IF;
  v:=jsonb_build_object('title',s.title,'starts_at',s.starts_at,'ends_at',least(s.actual_ended_at,s.ends_at),'max_minutes',cap,'class_end',s.actual_ended_at,'end_reference',unipathway_ielts_tutorial.fingerprint(to_jsonb(s.end_evidence_reference)),'classification_revision',h.revision,'register_revision',reg.revision,'register_evidence',unipathway_ielts_tutorial.fingerprint(jsonb_build_array(reg.marked_by,reg.marked_at,reg.evidence_note,reg.evidence_source)),'mark',reg.mark,'allocation',i.attendance_mode,'imported_at',imp.imported_at,'seconds',secs,'student_id',u,'source_id',source,'source_kind',k);
 ELSE RETURN NULL;END IF;
 RETURN jsonb_build_object('title',v->>'title','starts_at',v->'starts_at','ends_at',v->'ends_at','max_minutes',v->'max_minutes','hash',unipathway_ielts_tutorial.fingerprint(v));
END $f$;
CREATE FUNCTION unipathway_ielts_study.classify(t uuid,r text,req uuid,source uuid,rev integer,allow boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); s public.live_class_sessions; v unipathway_ielts_study.classifications; old jsonb; h text; prior jsonb; result jsonb;
BEGIN
 IF r NOT IN ('centre_director','programme_leader') OR NOT unipathway_ielts_tutorial.member(t,a,r) OR NOT unipathway_ielts_study.enabled(t) THEN RAISE EXCEPTION 'Verified coordinator required' USING ERRCODE='42501';END IF;
 IF source IS NULL OR rev IS NULL OR rev<0 OR allow IS NULL THEN RAISE EXCEPTION 'Valid classification required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(r,source,rev,allow));prior:=unipathway_ielts_study.receipt(t,a,req,'classify',h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 SELECT * INTO s FROM public.live_class_sessions x WHERE x.id=source AND x.tenant_id=t FOR UPDATE;
 IF NOT FOUND OR (allow AND (s.status<>'ended' OR s.actual_ended_at IS NULL OR s.actual_ended_at>now() OR s.ends_at>now() OR length(btrim(coalesce(s.end_evidence_reference,'')))<5)) THEN RAISE EXCEPTION 'Verified ended lesson required';END IF;
 SELECT * INTO v FROM unipathway_ielts_study.classifications x WHERE x.session_id=source AND x.tenant_id=t FOR UPDATE;
 IF coalesce(v.revision,0)<>rev OR (v.session_id IS NULL AND NOT allow) THEN RAISE EXCEPTION 'Classification changed; refresh';END IF;
 IF v.session_id IS NOT NULL AND v.enabled=allow THEN RAISE EXCEPTION 'Classification is unchanged';END IF;
 old:=CASE WHEN v.session_id IS NULL THEN NULL ELSE to_jsonb(v) END;
 INSERT INTO unipathway_ielts_study.classifications(session_id,tenant_id,enabled,revision,classified_by) VALUES(source,t,allow,1,a)
 ON CONFLICT(session_id) DO UPDATE SET enabled=EXCLUDED.enabled,revision=unipathway_ielts_study.classifications.revision+1,classified_by=a,updated_at=now() RETURNING * INTO v;
 result:=jsonb_build_object('id',source,'tenant_id',t,'enabled',v.enabled,'revision',v.revision);
 INSERT INTO unipathway_ielts_study.audit(request_id,tenant_id,actor_id,action,fingerprint,source_id,result,previous,after_state) VALUES(req,t,a,'classify',h,source,result,old,to_jsonb(v));
 RETURN result;
END $f$;
CREATE FUNCTION unipathway_ielts_study.command(t uuid,r text,req uuid,action text,entry uuid,k text,source uuid,u uuid,rev integer,mins integer,expected_hash text,note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); manager boolean:=r IN ('centre_director','programme_leader'); v unipathway_ielts_study.records; ev jsonb; h text; prior jsonb; old jsonb; result jsonb;
BEGIN
 IF NOT unipathway_ielts_study.enabled(t) OR NOT unipathway_ielts_study.staff_source(t,a,r,k,source) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 IF action IS NULL OR action NOT IN ('submit','approve','reject','revoke') OR entry IS NULL OR k IS NULL OR k NOT IN ('class','tutorial') OR source IS NULL OR u IS NULL OR rev IS NULL OR rev<0 OR note IS NULL OR length(btrim(note)) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Valid evidence action required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(r,action,entry,k,source,u,rev,mins,expected_hash,btrim(note)));prior:=unipathway_ielts_study.receipt(t,a,req,action,h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 SELECT * INTO v FROM unipathway_ielts_study.records x WHERE x.tenant_id=t AND x.source_kind=k AND x.source_id=source AND x.student_id=u FOR UPDATE;
 IF coalesce(v.revision,0)<>rev OR (v.id IS NOT NULL AND v.id<>entry) THEN RAISE EXCEPTION 'Study record changed; refresh';END IF;
 old:=CASE WHEN v.id IS NULL THEN NULL ELSE to_jsonb(v) END;
 ev:=unipathway_ielts_study.evidence(t,k,source,u);
 IF action='submit' THEN
  IF v.id IS NOT NULL AND v.status NOT IN ('rejected','revoked') THEN RAISE EXCEPTION 'Resolve the existing record before resubmitting';END IF;
  IF ev IS NULL OR expected_hash IS DISTINCT FROM ev->>'hash' OR mins IS NULL OR mins NOT BETWEEN 1 AND (ev->>'max_minutes')::integer THEN RAISE EXCEPTION 'Verified source and actual minutes within the evidence cap required';END IF;
  INSERT INTO unipathway_ielts_study.records(id,tenant_id,student_id,source_kind,source_id,title,starts_at,ends_at,minutes,source_hash,evidence_note,submitted_by)
   VALUES(entry,t,u,k,source,ev->>'title',(ev->>'starts_at')::timestamptz,(ev->>'ends_at')::timestamptz,mins,expected_hash,btrim(note),a)
  ON CONFLICT(tenant_id,student_id,source_kind,source_id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,minutes=EXCLUDED.minutes,source_hash=EXCLUDED.source_hash,evidence_note=EXCLUDED.evidence_note,submitted_by=a,submitted_at=now(),status='pending',revision=unipathway_ielts_study.records.revision+1,reviewed_by=NULL,reviewed_at=NULL,review_note=NULL RETURNING * INTO v;
 ELSE
  IF NOT manager OR v.id IS NULL OR v.submitted_by=a OR (action IN ('approve','reject') AND v.status<>'pending') OR (action='revoke' AND v.status<>'approved') THEN RAISE EXCEPTION 'Independent coordinator decision required';END IF;
  IF action='approve' THEN
   IF ev IS NULL OR v.source_hash IS DISTINCT FROM ev->>'hash' OR v.minutes>(ev->>'max_minutes')::integer THEN RAISE EXCEPTION 'Underlying evidence changed; reject and reconcile';END IF;
   IF EXISTS(SELECT 1 FROM unipathway_ielts_study.records x WHERE x.tenant_id=t AND x.student_id=u AND x.id<>v.id AND x.status='approved' AND x.starts_at<v.ends_at AND x.ends_at>v.starts_at) THEN RAISE EXCEPTION 'Overlapping approved study record; reconcile first';END IF;
  END IF;
  UPDATE unipathway_ielts_study.records x SET status=CASE action WHEN 'approve' THEN 'approved' WHEN 'reject' THEN 'rejected' ELSE 'revoked' END,revision=x.revision+1,reviewed_by=a,reviewed_at=now(),review_note=btrim(note) WHERE x.id=entry AND x.tenant_id=t RETURNING * INTO v;
 END IF;
 result:=jsonb_build_object('id',v.id,'tenant_id',t,'student_id',u,'source_kind',k,'source_id',source,'revision',v.revision,'status',v.status,'minutes',v.minutes);
 INSERT INTO unipathway_ielts_study.audit(request_id,tenant_id,actor_id,action,fingerprint,source_id,result,previous,after_state) VALUES(req,t,a,action,h,source,result,old,to_jsonb(v));
 RETURN result;
END $f$;
CREATE FUNCTION unipathway_ielts_study.workspace(t uuid,r text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); manager boolean:=r IN ('centre_director','programme_leader'); staff boolean:=r IN ('centre_director','programme_leader','lecturer'); classes jsonb:='[]'; candidates jsonb:='[]'; records jsonb:='[]'; total integer:=0;
BEGIN
 IF NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified IELTS centre membership required' USING ERRCODE='42501';END IF;
 IF NOT unipathway_ielts_study.enabled(t) THEN RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',false,'classes',classes,'candidates',candidates,'records',records,'verified_minutes',NULL);END IF;
 IF manager THEN
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.starts_at DESC,q.id),'[]') INTO classes FROM(
 SELECT s.id,s.tenant_id,s.title,s.starts_at,coalesce(h.enabled,false) classified,coalesce(h.revision,0) revision
 FROM public.live_class_sessions s LEFT JOIN unipathway_ielts_study.classifications h ON h.session_id=s.id AND h.tenant_id=t
 WHERE s.tenant_id=t AND s.starts_at>=now()-interval '90 days' AND (h.session_id IS NOT NULL OR (s.status='ended' AND s.actual_ended_at IS NOT NULL AND s.actual_ended_at<=now() AND s.ends_at<=now() AND length(btrim(coalesce(s.end_evidence_reference,'')))>=5))
 ORDER BY s.starts_at DESC,s.id LIMIT 201)q;
 IF jsonb_array_length(classes)>200 THEN RAISE EXCEPTION 'Class list exceeds verified review limit';END IF;
 END IF;
 IF staff THEN
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.starts_at DESC,q.source_id,q.student_id),'[]') INTO candidates FROM(
 SELECT t tenant_id,x.k source_kind,x.source source_id,x.u student_id,coalesce(p.full_name,'Learner') student_name,ev.v->>'title' title,ev.v->>'starts_at' starts_at,ev.v->>'ends_at' ends_at,(ev.v->>'max_minutes')::integer max_minutes,ev.v->>'hash' source_hash,
  rec.id record_id,coalesce(rec.revision,0) revision,rec.status record_status
 FROM (
  SELECT 'class'::text k,s.id source,reg.student_id u FROM public.live_class_sessions s JOIN unipathway_ielts_study.classifications h ON h.session_id=s.id AND h.tenant_id=t AND h.enabled JOIN public.uni_session_register reg ON reg.session_id=s.id AND reg.tenant_id=t AND reg.mark IN ('present','late')
   WHERE s.tenant_id=t AND s.starts_at>=now()-interval '90 days'
  UNION ALL SELECT 'tutorial',s.id,s.student_id FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.status='completed' AND s.starts_at>=now()-interval '90 days'
 ) x JOIN public.profiles p ON p.user_id=x.u AND p.tenant_id=t
 CROSS JOIN LATERAL (SELECT unipathway_ielts_study.evidence(t,x.k,x.source,x.u) v) ev
 LEFT JOIN unipathway_ielts_study.records rec ON rec.tenant_id=t AND rec.source_kind=x.k AND rec.source_id=x.source AND rec.student_id=x.u
 WHERE unipathway_ielts_study.staff_source(t,a,r,x.k,x.source) AND ev.v IS NOT NULL
 ORDER BY starts_at DESC,x.source,x.u LIMIT 201)q;
 IF jsonb_array_length(candidates)>200 THEN RAISE EXCEPTION 'Evidence list exceeds verified review limit';END IF;
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.starts_at DESC,q.id),'[]') INTO records FROM(
 SELECT x.id,x.tenant_id,x.student_id,CASE WHEN staff THEN coalesce(p.full_name,'Learner') ELSE NULL END student_name,x.source_kind,x.source_id,x.title,x.starts_at,x.ends_at,x.minutes,x.status,x.revision,
  coalesce(x.source_hash=ev.v->>'hash',false) source_current,
  CASE WHEN staff THEN x.evidence_note ELSE NULL END evidence_note,CASE WHEN staff THEN x.review_note ELSE NULL END review_note,
  (manager AND x.submitted_by<>a) can_review
 FROM unipathway_ielts_study.records x LEFT JOIN public.profiles p ON p.user_id=x.student_id AND p.tenant_id=t
 CROSS JOIN LATERAL (SELECT unipathway_ielts_study.evidence(t,x.source_kind,x.source_id,x.student_id) v) ev
 WHERE x.tenant_id=t AND ((r='student' AND x.student_id=a) OR (staff AND unipathway_ielts_study.staff_source(t,a,r,x.source_kind,x.source_id)))
 ORDER BY x.starts_at DESC,x.id LIMIT 201)q;
 IF jsonb_array_length(records)>200 THEN RAISE EXCEPTION 'Study record list exceeds verified review limit';END IF;
 IF r='student' THEN SELECT coalesce(sum((z.value->>'minutes')::integer),0)::integer INTO total FROM jsonb_array_elements(records) z WHERE z.value->>'status'='approved' AND z.value->>'source_current'='true';END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',true,'classes',classes,'candidates',candidates,'records',records,'verified_minutes',CASE WHEN r='student' THEN total ELSE NULL END);
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_study FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_study.workspace(uuid,text),unipathway_ielts_study.classify(uuid,text,uuid,uuid,integer,boolean),unipathway_ielts_study.command(uuid,text,uuid,text,uuid,text,uuid,uuid,integer,integer,text,text) TO authenticated;
CREATE FUNCTION public.get_ielts_study_workspace(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_study.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.classify_ielts_study_lesson(p_tenant uuid,p_role text,p_request uuid,p_session uuid,p_revision integer,p_enabled boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_study.classify(p_tenant,p_role,p_request,p_session,p_revision,p_enabled) $f$;
CREATE FUNCTION public.manage_ielts_study_record(p_tenant uuid,p_role text,p_request uuid,p_action text,p_record uuid,p_source_kind text,p_source uuid,p_student uuid,p_revision integer,p_minutes integer,p_source_hash text,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_study.command(p_tenant,p_role,p_request,p_action,p_record,p_source_kind,p_source,p_student,p_revision,p_minutes,p_source_hash,p_note) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_study_workspace(uuid,text),public.classify_ielts_study_lesson(uuid,text,uuid,uuid,integer,boolean),public.manage_ielts_study_record(uuid,text,uuid,text,uuid,text,uuid,uuid,integer,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_study_workspace(uuid,text),public.classify_ielts_study_lesson(uuid,text,uuid,uuid,integer,boolean),public.manage_ielts_study_record(uuid,text,uuid,text,uuid,text,uuid,uuid,integer,integer,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
-- Private IELTS tutorial alerts. Install only after accepted tutorial and waiting-list patches.
-- Optional email is transactional, consent-bound and separately disabled. No backfill.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regclass('unipathway_ielts_tutorial.waitlist') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.wait_matches(uuid,uuid,text,text)') IS NULL OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='auth' AND table_name='users' AND column_name='email_confirmed_at') THEN RAISE EXCEPTION 'Reconcile tutorial and verified identity predecessors';END IF;
END $preflight$;
CREATE SCHEMA unipathway_ielts_notice;
REVOKE ALL ON SCHEMA unipathway_ielts_notice FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_notice TO authenticated,service_role;
CREATE TABLE unipathway_ielts_notice.gates(tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false,email_enabled boolean NOT NULL DEFAULT false,CHECK(NOT email_enabled OR enabled));
CREATE TABLE unipathway_ielts_notice.preferences(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),user_id uuid NOT NULL,role text NOT NULL CHECK(role IN ('student','lecturer')),
 email_opt_in boolean NOT NULL DEFAULT false,email_hash text,revision integer NOT NULL DEFAULT 1 CHECK(revision>0),updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,user_id,role),CHECK(email_opt_in=(email_hash IS NOT NULL))
);
CREATE TABLE unipathway_ielts_notice.events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES public.tenants(id),user_id uuid NOT NULL,role text NOT NULL CHECK(role IN ('student','lecturer')),
 kind text NOT NULL CHECK(kind IN ('booked','cancelled','reminder','availability')),source_id uuid NOT NULL,source_revision integer NOT NULL CHECK(source_revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),read_at timestamptz,
 email_state text NOT NULL DEFAULT 'not_requested' CHECK(email_state IN ('not_requested','queued','processing','accepted','suppressed','needs_review')),
 consent_revision integer,email_hash text,lease uuid,leased_at timestamptz,provider_id text,updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,user_id,role,kind,source_id,source_revision),
 CHECK((email_state='processing')=(lease IS NOT NULL)),
 CHECK(email_state<>'accepted' OR provider_id IS NOT NULL)
);
CREATE INDEX ielts_notice_owner ON unipathway_ielts_notice.events(tenant_id,user_id,role,created_at DESC);
CREATE INDEX ielts_notice_queue ON unipathway_ielts_notice.events(tenant_id,email_state,created_at);
ALTER TABLE unipathway_ielts_notice.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_notice.preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_notice.events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_notice FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION unipathway_ielts_notice.enabled(t uuid,mail boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT unipathway_ielts_tutorial.enabled(t) AND EXISTS(SELECT 1 FROM unipathway_ielts_notice.gates g WHERE g.tenant_id=t AND g.enabled AND (NOT mail OR g.email_enabled))
$f$;
CREATE FUNCTION unipathway_ielts_notice.address(u uuid) RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT lower(btrim(a.email)) FROM auth.users a WHERE a.id=u AND a.email_confirmed_at IS NOT NULL AND a.deleted_at IS NULL AND NOT coalesce(a.is_anonymous,true) AND (a.banned_until IS NULL OR a.banned_until<=now()) AND length(a.email)<=254 AND a.email ~ '^[A-Za-z0-9.!#$%&*+/=?^_{}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$'
$f$;
CREATE FUNCTION unipathway_ielts_notice.email_hash(v text) RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.fingerprint(to_jsonb(v)) $f$;
CREATE FUNCTION unipathway_ielts_notice.add_event(t uuid,u uuid,r text,k text,source uuid,rev integer) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
DECLARE p unipathway_ielts_notice.preferences; addr text; queue boolean:=false; inserted uuid;
BEGIN
 IF NOT unipathway_ielts_notice.enabled(t) OR NOT unipathway_ielts_tutorial.approved(t,u,r) THEN RETURN false;END IF;
 IF unipathway_ielts_notice.enabled(t,true) THEN
  SELECT * INTO p FROM unipathway_ielts_notice.preferences x WHERE x.tenant_id=t AND x.user_id=u AND x.role=r AND x.email_opt_in;
  IF FOUND THEN addr:=unipathway_ielts_notice.address(u);queue:=coalesce(p.email_hash=unipathway_ielts_notice.email_hash(addr),false);END IF;
 END IF;
 INSERT INTO unipathway_ielts_notice.events(tenant_id,user_id,role,kind,source_id,source_revision,email_state,consent_revision,email_hash)
 VALUES(t,u,r,k,source,rev,CASE WHEN queue THEN 'queued' ELSE 'not_requested' END,CASE WHEN queue THEN p.revision END,CASE WHEN queue THEN p.email_hash END)
 ON CONFLICT(tenant_id,user_id,role,kind,source_id,source_revision) DO NOTHING RETURNING id INTO inserted;
 RETURN inserted IS NOT NULL;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.slot_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE k text;
BEGIN
 IF OLD.status='open' AND NEW.status='booked' THEN k:='booked';
 ELSIF OLD.status='booked' AND NEW.status='cancelled' THEN k:='cancelled';
 ELSE RETURN NEW;END IF;
 PERFORM unipathway_ielts_notice.add_event(NEW.tenant_id,NEW.student_id,'student',k,NEW.id,NEW.revision);
 PERFORM unipathway_ielts_notice.add_event(NEW.tenant_id,NEW.tutor_id,'lecturer',k,NEW.id,NEW.revision);
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_tutorial_notice_slot AFTER UPDATE OF status ON unipathway_ielts_tutorial.slots FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_notice.slot_event();
CREATE FUNCTION unipathway_ielts_notice.current_event(v unipathway_ielts_notice.events) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
BEGIN
 IF NOT unipathway_ielts_notice.enabled(v.tenant_id,true) OR NOT unipathway_ielts_tutorial.approved(v.tenant_id,v.user_id,v.role) OR v.created_at<now()-interval '24 hours' THEN RETURN false;END IF;
 IF v.kind='availability' THEN
  RETURN EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.waitlist w WHERE w.id=v.source_id AND w.tenant_id=v.tenant_id AND w.student_id=v.user_id AND v.role='student' AND w.revision=v.source_revision AND w.status='waiting' AND w.expires_at>now() AND unipathway_ielts_tutorial.wait_matches(w.tenant_id,w.student_id,w.topic,w.mode)>0);
 END IF;
 RETURN EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.id=v.source_id AND s.tenant_id=v.tenant_id AND s.revision=v.source_revision AND ((v.role='student' AND s.student_id=v.user_id) OR (v.role='lecturer' AND s.tutor_id=v.user_id)) AND ((v.kind='cancelled' AND s.status='cancelled') OR (v.kind IN ('booked','reminder') AND s.status='booked' AND s.starts_at>now() AND unipathway_ielts_tutorial.approved(s.tenant_id,s.tutor_id,'lecturer') AND unipathway_ielts_tutorial.approved(s.tenant_id,s.student_id,'student'))));
END $f$;
CREATE FUNCTION unipathway_ielts_notice.mail_address(v unipathway_ielts_notice.events) RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE addr text;
BEGIN
 IF NOT unipathway_ielts_notice.current_event(v) THEN RETURN NULL;END IF;
 addr:=unipathway_ielts_notice.address(v.user_id);
 IF addr IS NULL OR v.email_hash IS DISTINCT FROM unipathway_ielts_notice.email_hash(addr) OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_notice.preferences p WHERE p.tenant_id=v.tenant_id AND p.user_id=v.user_id AND p.role=v.role AND p.email_opt_in AND p.revision=v.consent_revision AND p.email_hash=v.email_hash) THEN RETURN NULL;END IF;
 RETURN addr;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.workspace(t uuid,r text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); p unipathway_ielts_notice.preferences; addr text; enabled boolean; ok boolean; rows jsonb:='[]';
BEGIN
 IF r NOT IN ('student','lecturer') OR NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified centre participant required' USING ERRCODE='42501';END IF;
 enabled:=unipathway_ielts_notice.enabled(t);ok:=enabled AND unipathway_ielts_tutorial.approved(t,a,r);
 IF ok THEN
  SELECT * INTO p FROM unipathway_ielts_notice.preferences x WHERE x.tenant_id=t AND x.user_id=a AND x.role=r;
  addr:=unipathway_ielts_notice.address(a);
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]') INTO rows FROM(SELECT e.id,e.tenant_id,e.kind,e.source_id,e.created_at,e.read_at,e.email_state FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.user_id=a AND e.role=r ORDER BY e.created_at DESC,e.id LIMIT 101)q;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',enabled,'eligible',ok,'email_enabled',ok AND unipathway_ielts_notice.enabled(t,true),'verified_email',addr IS NOT NULL,'email_opt_in',coalesce(p.email_opt_in,false) AND addr IS NOT NULL AND p.email_hash=unipathway_ielts_notice.email_hash(addr),'revision',coalesce(p.revision,0),'events',rows);
END $f$;
CREATE FUNCTION unipathway_ielts_notice.preference(t uuid,r text,rev integer,allow boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); p unipathway_ielts_notice.preferences; addr text; h text;
BEGIN
 IF r NOT IN ('student','lecturer') OR NOT unipathway_ielts_tutorial.member(t,a,r) OR allow IS NULL OR rev IS NULL OR rev<0 OR (allow AND (NOT unipathway_ielts_notice.enabled(t,true) OR NOT unipathway_ielts_tutorial.approved(t,a,r))) THEN RAISE EXCEPTION 'Verified participant required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 IF allow THEN addr:=unipathway_ielts_notice.address(a);IF addr IS NULL THEN RAISE EXCEPTION 'Verified email required';END IF;h:=unipathway_ielts_notice.email_hash(addr);END IF;
 SELECT * INTO p FROM unipathway_ielts_notice.preferences x WHERE x.tenant_id=t AND x.user_id=a AND x.role=r FOR UPDATE;
 IF coalesce(p.revision,0)<>rev THEN RAISE EXCEPTION 'Preference changed; refresh';END IF;
 INSERT INTO unipathway_ielts_notice.preferences(tenant_id,user_id,role,email_opt_in,email_hash) VALUES(t,a,r,allow,h)
 ON CONFLICT(tenant_id,user_id,role) DO UPDATE SET email_opt_in=EXCLUDED.email_opt_in,email_hash=EXCLUDED.email_hash,revision=unipathway_ielts_notice.preferences.revision+1,updated_at=now() RETURNING * INTO p;
 UPDATE unipathway_ielts_notice.events e SET email_state='suppressed',updated_at=now() WHERE e.tenant_id=t AND e.user_id=a AND e.role=r AND e.email_state='queued';
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'email_opt_in',allow,'revision',p.revision);
END $f$;
CREATE FUNCTION unipathway_ielts_notice.mark_read(t uuid,r text,entry uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();found_id uuid;
BEGIN
 IF r NOT IN ('student','lecturer') OR NOT unipathway_ielts_tutorial.approved(t,a,r) OR NOT unipathway_ielts_notice.enabled(t) THEN RAISE EXCEPTION 'Approved participant required';END IF;
 UPDATE unipathway_ielts_notice.events e SET read_at=coalesce(e.read_at,now()) WHERE e.id=entry AND e.tenant_id=t AND e.user_id=a AND e.role=r RETURNING e.id INTO found_id;
 IF found_id IS NULL THEN RAISE EXCEPTION 'Notice unavailable';END IF;RETURN found_id;
END $f$;
-- Bounded scan, one reminder per booked revision and one availability notice per waiting request.
CREATE FUNCTION unipathway_ielts_notice.scan(t uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v record;n integer:=0;
BEGIN
 IF NOT unipathway_ielts_notice.enabled(t) THEN RETURN 0;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 FOR v IN SELECT s.id,s.revision,z.u,z.r FROM unipathway_ielts_tutorial.slots s CROSS JOIN LATERAL (VALUES(s.student_id,'student'::text),(s.tutor_id,'lecturer'::text)) z(u,r)
  WHERE s.tenant_id=t AND s.status='booked' AND s.starts_at>now() AND s.starts_at<=now()+interval '24 hours'
  AND unipathway_ielts_tutorial.approved(t,s.student_id,'student') AND unipathway_ielts_tutorial.approved(t,s.tutor_id,'lecturer')
  AND NOT EXISTS(SELECT 1 FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.user_id=z.u AND e.role=z.r AND e.kind='reminder' AND e.source_id=s.id AND e.source_revision=s.revision)
  ORDER BY s.starts_at,s.id,z.r LIMIT 100
 LOOP IF unipathway_ielts_notice.add_event(t,v.u,v.r,'reminder',v.id,v.revision) THEN n:=n+1;END IF;END LOOP;
 FOR v IN SELECT w.id,w.revision,w.student_id FROM unipathway_ielts_tutorial.waitlist w WHERE w.tenant_id=t AND w.status='waiting' AND w.expires_at>now() AND unipathway_ielts_tutorial.approved(t,w.student_id,'student')
  AND NOT EXISTS(SELECT 1 FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.user_id=w.student_id AND e.role='student' AND e.kind='availability' AND e.source_id=w.id AND e.source_revision=w.revision)
  AND unipathway_ielts_tutorial.wait_matches(t,w.student_id,w.topic,w.mode)>0 ORDER BY w.requested_at,w.id LIMIT 100
 LOOP IF unipathway_ielts_notice.add_event(t,v.student_id,'student','availability',v.id,v.revision) THEN n:=n+1;END IF;END LOOP;
 RETURN n;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.claim(t uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v unipathway_ielts_notice.events;addr text;
BEGIN
 -- Unknown sends are not automatically retried, even after a worker lease expires.
 UPDATE unipathway_ielts_notice.events e SET email_state='needs_review',lease=NULL,updated_at=now() WHERE e.tenant_id=t AND e.email_state='processing' AND e.leased_at<now()-interval '10 minutes';
 IF NOT unipathway_ielts_notice.enabled(t,true) THEN RETURN NULL;END IF;
 FOR v IN SELECT * FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.email_state='queued' ORDER BY e.created_at,e.id LIMIT 50 FOR UPDATE SKIP LOCKED LOOP
  addr:=unipathway_ielts_notice.mail_address(v);
  IF addr IS NULL THEN UPDATE unipathway_ielts_notice.events e SET email_state='suppressed',updated_at=now() WHERE e.id=v.id;CONTINUE;END IF;
  UPDATE unipathway_ielts_notice.events e SET email_state='processing',lease=gen_random_uuid(),leased_at=now(),updated_at=now() WHERE e.id=v.id RETURNING * INTO v;
  RETURN jsonb_build_object('id',v.id,'tenant_id',v.tenant_id,'kind',v.kind,'lease',v.lease,'recipient',addr);
 END LOOP;
 RETURN NULL;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.authorize_send(t uuid,entry uuid,l uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v unipathway_ielts_notice.events;addr text;
BEGIN
 SELECT * INTO v FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.id=entry AND e.lease=l AND e.email_state='processing' AND e.leased_at>=now()-interval '10 minutes' FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL;END IF;
 addr:=unipathway_ielts_notice.mail_address(v);
 IF addr IS NULL THEN UPDATE unipathway_ielts_notice.events e SET email_state='suppressed',lease=NULL,updated_at=now() WHERE e.id=v.id;RETURN NULL;END IF;
 RETURN jsonb_build_object('id',v.id,'tenant_id',t,'kind',v.kind,'lease',l,'recipient',addr);
END $f$;
CREATE FUNCTION unipathway_ielts_notice.finish(t uuid,entry uuid,l uuid,outcome text,provider text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v uuid;
BEGIN
 IF outcome IS NULL OR outcome NOT IN ('accepted','needs_review') OR (outcome='accepted' AND (provider IS NULL OR provider !~ '^[a-zA-Z0-9_-]{1,100}$')) OR (outcome='needs_review' AND provider IS NOT NULL) THEN RAISE EXCEPTION 'Valid provider receipt required';END IF;
 UPDATE unipathway_ielts_notice.events e SET email_state=outcome,provider_id=provider,lease=NULL,updated_at=now() WHERE e.tenant_id=t AND e.id=entry AND e.lease=l AND e.email_state='processing' RETURNING e.id INTO v;
 RETURN v IS NOT NULL;
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_notice FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_notice.workspace(uuid,text),unipathway_ielts_notice.preference(uuid,text,integer,boolean),unipathway_ielts_notice.mark_read(uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION unipathway_ielts_notice.scan(uuid),unipathway_ielts_notice.claim(uuid),unipathway_ielts_notice.authorize_send(uuid,uuid,uuid),unipathway_ielts_notice.finish(uuid,uuid,uuid,text,text) TO service_role;
CREATE FUNCTION public.get_ielts_tutorial_notices(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.set_ielts_notice_preference(p_tenant uuid,p_role text,p_revision integer,p_enabled boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.preference(p_tenant,p_role,p_revision,p_enabled) $f$;
CREATE FUNCTION public.read_ielts_tutorial_notice(p_tenant uuid,p_role text,p_id uuid) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.mark_read(p_tenant,p_role,p_id) $f$;
CREATE FUNCTION public.scan_ielts_tutorial_notices(p_tenant uuid) RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.scan(p_tenant) $f$;
CREATE FUNCTION public.claim_ielts_tutorial_notice(p_tenant uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.claim(p_tenant) $f$;
CREATE FUNCTION public.authorize_ielts_tutorial_notice(p_tenant uuid,p_id uuid,p_lease uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.authorize_send(p_tenant,p_id,p_lease) $f$;
CREATE FUNCTION public.finish_ielts_tutorial_notice(p_tenant uuid,p_id uuid,p_lease uuid,p_outcome text,p_provider_id text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.finish(p_tenant,p_id,p_lease,p_outcome,p_provider_id) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_tutorial_notices(uuid,text),public.set_ielts_notice_preference(uuid,text,integer,boolean),public.read_ielts_tutorial_notice(uuid,text,uuid),public.scan_ielts_tutorial_notices(uuid),public.claim_ielts_tutorial_notice(uuid),public.authorize_ielts_tutorial_notice(uuid,uuid,uuid),public.finish_ielts_tutorial_notice(uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_tutorial_notices(uuid,text),public.set_ielts_notice_preference(uuid,text,integer,boolean),public.read_ielts_tutorial_notice(uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scan_ielts_tutorial_notices(uuid),public.claim_ielts_tutorial_notice(uuid),public.authorize_ielts_tutorial_notice(uuid,uuid,uuid),public.finish_ielts_tutorial_notice(uuid,uuid,uuid,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
-- Direct provider formative transcript coaching. All switches off by default.
-- No transcript, feedback or provider key is persisted.
CREATE SCHEMA unipathway_ielts_coach;
REVOKE ALL ON SCHEMA unipathway_ielts_coach FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_coach TO authenticated,service_role;
CREATE TABLE unipathway_ielts_coach.platform_gate(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT false,monthly_requests integer NOT NULL DEFAULT 100 CHECK(monthly_requests BETWEEN 1 AND 10000));
INSERT INTO unipathway_ielts_coach.platform_gate(singleton) VALUES(true);
CREATE TABLE unipathway_ielts_coach.gates(tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false,daily_per_learner integer NOT NULL DEFAULT 3 CHECK(daily_per_learner BETWEEN 1 AND 5),monthly_requests integer NOT NULL DEFAULT 100 CHECK(monthly_requests BETWEEN 1 AND 1000));
CREATE TABLE unipathway_ielts_coach.approvals(tenant_id uuid NOT NULL REFERENCES public.tenants(id),student_id uuid NOT NULL,enabled boolean NOT NULL,approved_by uuid NOT NULL,revision integer NOT NULL DEFAULT 1 CHECK(revision>0),updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,student_id));
CREATE TABLE unipathway_ielts_coach.requests(id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),student_id uuid NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','complete','failed')),finished_at timestamptz,CHECK((state='reserved')=(finished_at IS NULL)));
CREATE INDEX ielts_coach_budget ON unipathway_ielts_coach.requests(tenant_id,student_id,requested_at);
CREATE INDEX ielts_coach_platform_budget ON unipathway_ielts_coach.requests(requested_at);
ALTER TABLE unipathway_ielts_coach.platform_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_coach.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_coach.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_coach.requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_coach FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION unipathway_ielts_coach.eligible(t uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT unipathway_ielts_tutorial.member(t,u,'student')
 AND EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u AND a.deleted_at IS NULL AND NOT coalesce(a.is_anonymous,true) AND (a.banned_until IS NULL OR a.banned_until<=now()))
 AND EXISTS(SELECT 1 FROM unipathway_ielts_coach.approvals x WHERE x.tenant_id=t AND x.student_id=u AND x.enabled)
$f$;
CREATE FUNCTION unipathway_ielts_coach.workspace(t uuid,r text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();g unipathway_ielts_coach.gates;p unipathway_ielts_coach.platform_gate;ok boolean;rows jsonb:='[]';
BEGIN
 IF r IS NULL OR r NOT IN ('student','centre_director','programme_leader') OR NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified IELTS membership required';END IF;
 SELECT * INTO g FROM unipathway_ielts_coach.gates x WHERE x.tenant_id=t;SELECT * INTO p FROM unipathway_ielts_coach.platform_gate x WHERE x.singleton;
 ok:=coalesce(g.enabled AND p.enabled,false);
 IF ok AND r<>'student' THEN
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]') INTO rows FROM(
 SELECT v.user_id id,coalesce(v.full_name,'Learner') name,coalesce(x.enabled,false) approved,coalesce(x.revision,0) revision
 FROM public.profiles v LEFT JOIN unipathway_ielts_coach.approvals x ON x.tenant_id=t AND x.student_id=v.user_id
 WHERE v.tenant_id=t AND unipathway_ielts_tutorial.member(t,v.user_id,'student') ORDER BY v.user_id LIMIT 501)q;
 IF jsonb_array_length(rows)>500 THEN RAISE EXCEPTION 'Approval list exceeds review limit';END IF;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',ok,'eligible',ok AND r='student' AND unipathway_ielts_coach.eligible(t,a),'daily_limit',CASE WHEN ok THEN g.daily_per_learner END,'participants',rows);
END $f$;
CREATE FUNCTION unipathway_ielts_coach.approve(t uuid,r text,u uuid,rev integer,allow boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();x unipathway_ielts_coach.approvals;
BEGIN
 IF r IS NULL OR r NOT IN ('centre_director','programme_leader') OR NOT unipathway_ielts_tutorial.member(t,a,r) OR u IS NULL OR u=a OR allow IS NULL OR rev IS NULL OR rev<0 OR (allow AND (NOT unipathway_ielts_tutorial.member(t,u,'student') OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_coach.gates g WHERE g.tenant_id=t AND g.enabled) OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_coach.platform_gate g WHERE g.singleton AND g.enabled))) THEN RAISE EXCEPTION 'Separate coordinator and eligible learner required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 SELECT * INTO x FROM unipathway_ielts_coach.approvals v WHERE v.tenant_id=t AND v.student_id=u FOR UPDATE;
 IF coalesce(x.revision,0)<>rev THEN RAISE EXCEPTION 'Approval changed; refresh';END IF;
 INSERT INTO unipathway_ielts_coach.approvals(tenant_id,student_id,enabled,approved_by) VALUES(t,u,allow,a)
 ON CONFLICT(tenant_id,student_id) DO UPDATE SET enabled=EXCLUDED.enabled,approved_by=a,revision=unipathway_ielts_coach.approvals.revision+1,updated_at=now() RETURNING * INTO x;
 RETURN jsonb_build_object('tenant_id',t,'student_id',u,'approved',x.enabled,'revision',x.revision);
END $f$;
CREATE FUNCTION unipathway_ielts_coach.reserve(t uuid,u uuid,req uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE p unipathway_ielts_coach.platform_gate;g unipathway_ielts_coach.gates;v unipathway_ielts_coach.requests;d timestamptz;mo timestamptz;
BEGIN
 IF t IS NULL OR u IS NULL OR req IS NULL THEN RETURN 'denied';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ielts-coach-budget-v1',0));
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 SELECT * INTO p FROM unipathway_ielts_coach.platform_gate x WHERE x.singleton;
 SELECT * INTO g FROM unipathway_ielts_coach.gates x WHERE x.tenant_id=t;
 IF NOT coalesce(p.enabled AND g.enabled,false) OR NOT unipathway_ielts_coach.eligible(t,u) THEN RETURN 'denied';END IF;
 SELECT * INTO v FROM unipathway_ielts_coach.requests x WHERE x.id=req;
 IF FOUND THEN RETURN CASE WHEN v.tenant_id=t AND v.student_id=u THEN 'already_used' ELSE 'denied' END;END IF;
 d:=date_trunc('day',now() AT TIME ZONE 'Asia/Karachi') AT TIME ZONE 'Asia/Karachi';
 mo:=date_trunc('month',now() AT TIME ZONE 'Asia/Karachi') AT TIME ZONE 'Asia/Karachi';
 IF (SELECT count(*) FROM unipathway_ielts_coach.requests x WHERE x.requested_at>=mo)>=p.monthly_requests
 OR (SELECT count(*) FROM unipathway_ielts_coach.requests x WHERE x.tenant_id=t AND x.requested_at>=mo)>=g.monthly_requests
 OR (SELECT count(*) FROM unipathway_ielts_coach.requests x WHERE x.tenant_id=t AND x.student_id=u AND x.requested_at>=d)>=g.daily_per_learner THEN RETURN 'limit';END IF;
 INSERT INTO unipathway_ielts_coach.requests(id,tenant_id,student_id) VALUES(req,t,u);
 RETURN 'reserved';
END $f$;
CREATE FUNCTION unipathway_ielts_coach.finish(t uuid,u uuid,req uuid,outcome text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v uuid;
BEGIN
 IF outcome IS NULL OR outcome NOT IN ('complete','failed') THEN RETURN false;END IF;
 UPDATE unipathway_ielts_coach.requests x SET state=outcome,finished_at=now() WHERE x.id=req AND x.tenant_id=t AND x.student_id=u AND x.state='reserved' RETURNING x.id INTO v;
 RETURN v IS NOT NULL;
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_coach FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_coach.workspace(uuid,text),unipathway_ielts_coach.approve(uuid,text,uuid,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION unipathway_ielts_coach.reserve(uuid,uuid,uuid),unipathway_ielts_coach.finish(uuid,uuid,uuid,text) TO service_role;
CREATE FUNCTION public.get_ielts_coach_workspace(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_coach.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.approve_ielts_coach_learner(p_tenant uuid,p_role text,p_student uuid,p_revision integer,p_enabled boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_coach.approve(p_tenant,p_role,p_student,p_revision,p_enabled) $f$;
CREATE FUNCTION public.reserve_ielts_coach_request(p_tenant uuid,p_student uuid,p_request uuid) RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_coach.reserve(p_tenant,p_student,p_request) $f$;
CREATE FUNCTION public.finish_ielts_coach_request(p_tenant uuid,p_student uuid,p_request uuid,p_outcome text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_coach.finish(p_tenant,p_student,p_request,p_outcome) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_coach_workspace(uuid,text),public.approve_ielts_coach_learner(uuid,text,uuid,integer,boolean),public.reserve_ielts_coach_request(uuid,uuid,uuid),public.finish_ielts_coach_request(uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_coach_workspace(uuid,text),public.approve_ielts_coach_learner(uuid,text,uuid,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ielts_coach_request(uuid,uuid,uuid),public.finish_ielts_coach_request(uuid,uuid,uuid,text) TO service_role;
NOTIFY pgrst,'reload schema';
-- Revocable verification of independently approved IELTS study-time records.
-- Not an official IELTS qualification, award, identity check or signed diploma.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_study.records') IS NULL OR to_regprocedure('unipathway_ielts_study.evidence(uuid,text,uuid,uuid)') IS NULL THEN RAISE EXCEPTION 'Install reviewed study-time predecessor first';END IF;
END $preflight$;
CREATE SCHEMA unipathway_ielts_credential;
REVOKE ALL ON SCHEMA unipathway_ielts_credential FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_credential TO anon,authenticated;
CREATE TABLE unipathway_ielts_credential.gates(tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false);
CREATE TABLE unipathway_ielts_credential.credentials(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),student_id uuid NOT NULL,
 records jsonb NOT NULL CHECK(jsonb_typeof(records)='array' AND jsonb_array_length(records) BETWEEN 1 AND 200),
 minutes integer NOT NULL CHECK(minutes BETWEEN 1 AND 144000),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','issued','rejected','withdrawn','revoked')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),requested_at timestamptz NOT NULL DEFAULT now(),
 issued_by uuid,issued_at timestamptz,expires_at timestamptz,decision_note text,
 share_hash text UNIQUE CHECK(share_hash IS NULL OR share_hash ~ '^[0-9a-f]{64}$'),
 CHECK((issued_by IS NULL)=(issued_at IS NULL)),CHECK((issued_at IS NULL)=(expires_at IS NULL)),
 CHECK(issued_by IS NULL OR issued_by<>student_id),CHECK(expires_at IS NULL OR expires_at>issued_at),
 CHECK(state NOT IN ('issued','revoked') OR issued_at IS NOT NULL),
 CHECK(share_hash IS NULL OR state IN ('issued','revoked'))
);
CREATE UNIQUE INDEX ielts_credential_one_active ON unipathway_ielts_credential.credentials(tenant_id,student_id) WHERE state IN ('pending','issued');
CREATE INDEX ielts_credential_owner ON unipathway_ielts_credential.credentials(tenant_id,student_id,requested_at DESC);
CREATE TABLE unipathway_ielts_credential.audit(
 request_id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor_id uuid NOT NULL,
 action text NOT NULL,fingerprint text NOT NULL,credential_id uuid NOT NULL REFERENCES unipathway_ielts_credential.credentials(id),
 result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE unipathway_ielts_credential.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_credential.credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_credential.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_credential FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION unipathway_ielts_credential.enabled(t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT unipathway_ielts_study.enabled(t) AND EXISTS(SELECT 1 FROM unipathway_ielts_credential.gates g WHERE g.tenant_id=t AND g.enabled)
$f$;
CREATE FUNCTION unipathway_ielts_credential.snapshot(t uuid,u uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE v jsonb;n integer;
BEGIN
 IF NOT unipathway_ielts_tutorial.member(t,u,'student') THEN RETURN NULL;END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',q.id,'revision',q.revision,'minutes',q.minutes,'source_hash',q.source_hash) ORDER BY q.id),'[]'),coalesce(sum(q.minutes),0)::integer INTO v,n FROM(
 SELECT x.id,x.revision,x.minutes,x.source_hash
 FROM unipathway_ielts_study.records x
 WHERE x.tenant_id=t AND x.student_id=u AND x.status='approved' AND x.source_hash=unipathway_ielts_study.evidence(t,x.source_kind,x.source_id,u)->>'hash'
 ORDER BY x.id LIMIT 201)q;
 IF jsonb_array_length(v)>200 THEN RAISE EXCEPTION 'Study record set exceeds verified review limit';END IF;
 RETURN jsonb_build_object('records',v,'minutes',n);
END $f$;
CREATE FUNCTION unipathway_ielts_credential.current_snapshot(v unipathway_ielts_credential.credentials) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE n integer;m integer;
BEGIN
 IF NOT unipathway_ielts_tutorial.member(v.tenant_id,v.student_id,'student') THEN RETURN false;END IF;
 SELECT count(*)::integer,coalesce(sum(x.minutes),0)::integer INTO n,m
 FROM jsonb_array_elements(v.records) j
 JOIN unipathway_ielts_study.records x ON x.id=(j->>'id')::uuid AND x.tenant_id=v.tenant_id AND x.student_id=v.student_id AND x.status='approved'
  AND x.revision=(j->>'revision')::integer AND x.minutes=(j->>'minutes')::integer AND x.source_hash=j->>'source_hash'
 WHERE x.source_hash=unipathway_ielts_study.evidence(v.tenant_id,x.source_kind,x.source_id,v.student_id)->>'hash';
 RETURN n=jsonb_array_length(v.records) AND m=v.minutes;
END $f$;
CREATE FUNCTION unipathway_ielts_credential.workspace(t uuid,r text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();ok boolean;v jsonb:='[]';n integer;
BEGIN
 IF r IS NULL OR r NOT IN ('student','centre_director') OR NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified centre membership required';END IF;
 ok:=unipathway_ielts_credential.enabled(t);
 IF ok THEN
  IF r='student' THEN n:=coalesce((unipathway_ielts_credential.snapshot(t,a)->>'minutes')::integer,0);END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.requested_at DESC,q.id),'[]') INTO v FROM(
   SELECT x.id,x.tenant_id,x.student_id,CASE WHEN r='centre_director' THEN coalesce(p.full_name,'Learner') ELSE NULL END student_name,x.minutes,x.state,x.revision,x.requested_at,x.issued_at,x.expires_at,
    x.share_hash IS NOT NULL share_active,unipathway_ielts_credential.current_snapshot(x) source_current
   FROM unipathway_ielts_credential.credentials x LEFT JOIN public.profiles p ON p.user_id=x.student_id AND p.tenant_id=t
   WHERE x.tenant_id=t AND (r='centre_director' OR x.student_id=a)
   ORDER BY x.requested_at DESC,x.id LIMIT 201)q;
  IF jsonb_array_length(v)>200 THEN RAISE EXCEPTION 'Credential list exceeds verified review limit';END IF;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',ok,'verified_minutes',n,'credentials',v);
END $f$;
CREATE FUNCTION unipathway_ielts_credential.command(t uuid,r text,req uuid,action text,entry uuid,rev integer,note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();v unipathway_ielts_credential.credentials;old unipathway_ielts_credential.audit;snap jsonb;h text;answer jsonb;
BEGIN
 IF r IS NULL OR r NOT IN ('student','centre_director') OR NOT unipathway_ielts_tutorial.member(t,a,r) OR NOT unipathway_ielts_credential.enabled(t) THEN RAISE EXCEPTION 'Credential service not authorised';END IF;
 IF req IS NULL OR entry IS NULL OR rev IS NULL OR rev<0 OR action IS NULL OR action NOT IN ('request','withdraw','issue','reject','revoke') OR (r='student' AND action NOT IN ('request','withdraw')) OR (r='centre_director' AND action NOT IN ('issue','reject','revoke')) THEN RAISE EXCEPTION 'Valid credential action required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 PERFORM pg_advisory_xact_lock(hashtextextended('ielts-credential:'||req::text,0));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(r,action,entry,rev,btrim(note)));
 SELECT * INTO old FROM unipathway_ielts_credential.audit x WHERE x.request_id=req;
 IF FOUND THEN IF ROW(old.tenant_id,old.actor_id,old.action,old.fingerprint) IS DISTINCT FROM ROW(t,a,action,h) THEN RAISE EXCEPTION 'Request differs from recorded action';END IF;RETURN old.result;END IF;
 IF action='request' THEN
  IF rev<>0 OR EXISTS(SELECT 1 FROM unipathway_ielts_credential.credentials x WHERE x.tenant_id=t AND x.student_id=a AND x.state IN ('pending','issued')) THEN RAISE EXCEPTION 'Resolve the existing credential request first';END IF;
  snap:=unipathway_ielts_credential.snapshot(t,a);
  IF snap IS NULL OR coalesce((snap->>'minutes')::integer,0)<1 THEN RAISE EXCEPTION 'Approved current study-time evidence required';END IF;
  INSERT INTO unipathway_ielts_credential.credentials(id,tenant_id,student_id,records,minutes) VALUES(entry,t,a,snap->'records',(snap->>'minutes')::integer) RETURNING * INTO v;
 ELSE
  SELECT * INTO v FROM unipathway_ielts_credential.credentials x WHERE x.id=entry AND x.tenant_id=t FOR UPDATE;
  IF NOT FOUND OR v.revision<>rev OR (r='student' AND v.student_id<>a) OR (r='centre_director' AND (v.student_id=a OR note IS NULL OR length(btrim(note)) NOT BETWEEN 5 AND 500)) THEN RAISE EXCEPTION 'Current authorised credential decision required';END IF;
  IF action='withdraw' THEN
   IF v.state<>'pending' THEN RAISE EXCEPTION 'Pending request required';END IF;
   UPDATE unipathway_ielts_credential.credentials x SET state='withdrawn',revision=x.revision+1 WHERE x.id=entry RETURNING * INTO v;
  ELSIF action='issue' THEN
   IF v.state<>'pending' OR NOT unipathway_ielts_credential.current_snapshot(v) THEN RAISE EXCEPTION 'Current independent study evidence required';END IF;
   UPDATE unipathway_ielts_credential.credentials x SET state='issued',issued_by=a,issued_at=now(),expires_at=now()+interval '1 year',decision_note=btrim(note),revision=x.revision+1 WHERE x.id=entry RETURNING * INTO v;
  ELSIF action='reject' THEN
   IF v.state<>'pending' THEN RAISE EXCEPTION 'Pending request required';END IF;
   UPDATE unipathway_ielts_credential.credentials x SET state='rejected',decision_note=btrim(note),revision=x.revision+1 WHERE x.id=entry RETURNING * INTO v;
  ELSE
   IF v.state<>'issued' THEN RAISE EXCEPTION 'Issued credential required';END IF;
   UPDATE unipathway_ielts_credential.credentials x SET state='revoked',decision_note=btrim(note),revision=x.revision+1 WHERE x.id=entry RETURNING * INTO v;
  END IF;
 END IF;
 answer:=jsonb_build_object('id',v.id,'tenant_id',t,'student_id',v.student_id,'state',v.state,'minutes',v.minutes,'revision',v.revision);
 INSERT INTO unipathway_ielts_credential.audit(request_id,tenant_id,actor_id,action,fingerprint,credential_id,result) VALUES(req,t,a,action,h,v.id,answer);
 RETURN answer;
END $f$;
CREATE FUNCTION unipathway_ielts_credential.share(t uuid,entry uuid,rev integer,allow boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();v unipathway_ielts_credential.credentials;code text;answer jsonb;
BEGIN
 IF NOT unipathway_ielts_tutorial.member(t,a,'student') OR entry IS NULL OR rev IS NULL OR allow IS NULL THEN RAISE EXCEPTION 'Verified credential owner required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 SELECT * INTO v FROM unipathway_ielts_credential.credentials x WHERE x.id=entry AND x.tenant_id=t AND x.student_id=a FOR UPDATE;
 IF NOT FOUND OR v.revision<>rev OR (allow AND (NOT unipathway_ielts_credential.enabled(t) OR v.state<>'issued' OR v.expires_at<=now() OR NOT unipathway_ielts_credential.current_snapshot(v))) OR (NOT allow AND v.share_hash IS NULL) THEN RAISE EXCEPTION 'Current shareable credential required';END IF;
 IF allow THEN code:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');END IF;
 UPDATE unipathway_ielts_credential.credentials x SET share_hash=CASE WHEN allow THEN unipathway_ielts_tutorial.fingerprint(to_jsonb(code)) END,revision=x.revision+1 WHERE x.id=entry RETURNING * INTO v;
 answer:=jsonb_build_object('id',entry,'tenant_id',t,'student_id',a,'revision',v.revision,'share_active',allow);
 INSERT INTO unipathway_ielts_credential.audit(request_id,tenant_id,actor_id,action,fingerprint,credential_id,result) VALUES(gen_random_uuid(),t,a,CASE WHEN allow THEN 'rotate_share' ELSE 'stop_share' END,unipathway_ielts_tutorial.fingerprint(jsonb_build_array(entry,rev,allow)),entry,answer);
 -- The raw code is returned once to its owner; not stored in audit or a URL.
 RETURN answer||jsonb_build_object('code',code);
END $f$;
CREATE FUNCTION unipathway_ielts_credential.verify(code text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v unipathway_ielts_credential.credentials;state text:='not_found';n integer;
BEGIN
 IF code IS NULL OR code !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Exact verification code required' USING ERRCODE='22023';END IF;
 SELECT * INTO v FROM unipathway_ielts_credential.credentials x WHERE x.share_hash=unipathway_ielts_tutorial.fingerprint(to_jsonb(code));
 IF FOUND AND unipathway_ielts_credential.enabled(v.tenant_id) THEN
  IF v.state='revoked' THEN state:='revoked';
  ELSIF v.state<>'issued' OR v.issued_at>now() THEN state:='review_required';
  ELSIF v.expires_at<=now() THEN state:='expired';
  ELSIF NOT unipathway_ielts_credential.current_snapshot(v) THEN state:='review_required';
  ELSE state:='valid';n:=v.minutes;END IF;
 END IF;
 RETURN jsonb_build_object('kind','unipathway_study_time','status',state,'verified_minutes',n,'checked_on',(now() AT TIME ZONE 'UTC')::date);
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_credential FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_credential.workspace(uuid,text),unipathway_ielts_credential.command(uuid,text,uuid,text,uuid,integer,text),unipathway_ielts_credential.share(uuid,uuid,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION unipathway_ielts_credential.verify(text) TO anon,authenticated;
CREATE FUNCTION public.get_ielts_credential_workspace(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_credential.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.manage_ielts_credential(p_tenant uuid,p_role text,p_request uuid,p_action text,p_id uuid,p_revision integer,p_note text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_credential.command(p_tenant,p_role,p_request,p_action,p_id,p_revision,p_note) $f$;
CREATE FUNCTION public.share_ielts_credential(p_tenant uuid,p_id uuid,p_revision integer,p_enabled boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_credential.share(p_tenant,p_id,p_revision,p_enabled) $f$;
CREATE FUNCTION public.verify_ielts_study_time(p_code text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_credential.verify(p_code) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_credential_workspace(uuid,text),public.manage_ielts_credential(uuid,text,uuid,text,uuid,integer,text),public.share_ielts_credential(uuid,uuid,integer,boolean),public.verify_ielts_study_time(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_credential_workspace(uuid,text),public.manage_ielts_credential(uuid,text,uuid,text,uuid,integer,text),public.share_ielts_credential(uuid,uuid,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_ielts_study_time(text) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
