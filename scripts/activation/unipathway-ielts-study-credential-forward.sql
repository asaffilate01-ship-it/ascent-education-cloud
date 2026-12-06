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
