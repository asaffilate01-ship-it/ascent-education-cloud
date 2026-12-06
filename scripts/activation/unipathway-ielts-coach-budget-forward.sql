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
