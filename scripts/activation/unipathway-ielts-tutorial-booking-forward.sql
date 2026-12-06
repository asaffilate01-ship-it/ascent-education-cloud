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
