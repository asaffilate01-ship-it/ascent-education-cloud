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
