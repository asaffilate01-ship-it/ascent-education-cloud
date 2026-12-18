-- Controlled forward activation. Private teaching claims, not payroll or attendance.
CREATE SCHEMA unipathway_teaching_ops;
REVOKE ALL ON SCHEMA unipathway_teaching_ops FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_teaching_ops TO authenticated;
CREATE TABLE unipathway_teaching_ops.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reads_enabled boolean NOT NULL DEFAULT false,
 writes_enabled boolean NOT NULL DEFAULT false,
 CHECK(NOT writes_enabled OR reads_enabled)
);
INSERT INTO unipathway_teaching_ops.activation_gate DEFAULT VALUES;
CREATE TABLE unipathway_teaching_ops.timesheets(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 lecturer_id uuid NOT NULL REFERENCES public.profiles(user_id),
 schedule_id uuid NOT NULL REFERENCES public.scheduled_lectures(id),
 module_id uuid NOT NULL REFERENCES public.modules(id),
 module_title text NOT NULL,
 teaching_date date NOT NULL,
 scheduled_start time NOT NULL,
 scheduled_end time NOT NULL,
 scheduled_revision timestamptz NOT NULL,
 planned_minutes integer NOT NULL CHECK(planned_minutes BETWEEN 1 AND 1440),
 actual_minutes integer NOT NULL CHECK(actual_minutes BETWEEN 1 AND planned_minutes),
 evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 5 AND 500),
 status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','approved','rejected')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision BETWEEN 1 AND 2),
 submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_by uuid REFERENCES public.profiles(user_id),
 reviewed_at timestamptz,
 review_note text,
 CHECK(scheduled_start<scheduled_end),
 CHECK((status='submitted' AND revision=1 AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL)
 OR (status IN ('approved','rejected') AND revision=2 AND reviewed_by IS NOT NULL AND reviewed_by<>lecturer_id AND reviewed_at IS NOT NULL AND length(btrim(review_note)) BETWEEN 5 AND 500)),
 UNIQUE(tenant_id,schedule_id,teaching_date)
);
CREATE INDEX teaching_timesheets_month ON unipathway_teaching_ops.timesheets(tenant_id,teaching_date,status);
CREATE INDEX teaching_timesheets_lecturer ON unipathway_teaching_ops.timesheets(tenant_id,lecturer_id,teaching_date);
ALTER TABLE unipathway_teaching_ops.activation_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_teaching_ops.timesheets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_teaching_ops FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_teaching_ops.actor_tenant(p_role text,p_write boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 IF auth.uid() IS NULL OR p_role IS NULL OR p_role NOT IN ('lecturer','centre_director','finance_officer') THEN RAISE EXCEPTION 'Verified teaching operations role required' USING ERRCODE='42501'; END IF;
 t:=public.get_user_tenant_id(auth.uid());
 IF t IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text=p_role) THEN RAISE EXCEPTION 'Verified centre membership required' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM unipathway_teaching_ops.activation_gate g WHERE g.singleton AND g.reads_enabled AND (NOT p_write OR g.writes_enabled)) THEN RAISE EXCEPTION 'Teaching timesheets not activated' USING ERRCODE='55000'; END IF;
 RETURN t;
END $$;

CREATE FUNCTION unipathway_teaching_ops.slots(p_date date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; rows jsonb;
BEGIN
 t:=unipathway_teaching_ops.actor_tenant('lecturer');
 IF p_date IS NULL OR p_date<'2000-01-01'::date OR p_date>(now() AT TIME ZONE 'Asia/Karachi')::date THEN RAISE EXCEPTION 'Choose a past or current Pakistan teaching date'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.start_time,x.schedule_id),'[]'::jsonb) INTO rows FROM (
  SELECT s.id AS schedule_id,m.id AS module_id,m.title AS module_title,s.start_time,s.end_time,s.updated_at,
   (extract(epoch FROM (s.end_time-s.start_time))/60)::integer AS planned_minutes
  FROM public.scheduled_lectures s JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id AND m.lecturer_id=s.lecturer_id
  WHERE s.tenant_id=t AND s.lecturer_id=auth.uid() AND s.is_active AND s.recurrence='weekly'
   AND extract(isodow FROM p_date)=s.day_of_week AND p_date>=s.effective_from AND (s.effective_until IS NULL OR p_date<=s.effective_until)
   AND s.start_time<s.end_time AND mod(extract(epoch FROM (s.end_time-s.start_time)),60)=0
   AND (p_date+s.end_time) AT TIME ZONE 'Asia/Karachi'<=now()
   AND NOT EXISTS(SELECT 1 FROM unipathway_teaching_ops.timesheets v WHERE v.tenant_id=t AND v.schedule_id=s.id AND v.teaching_date=p_date)
  ORDER BY s.start_time,s.id LIMIT 101
 ) x;
 IF jsonb_array_length(rows)>100 THEN RAISE EXCEPTION 'Too many timetable slots; contact your centre'; END IF;
 RETURN jsonb_build_object('tenant_id',t,'role','lecturer','date',p_date,'slots',rows);
END $$;

CREATE FUNCTION unipathway_teaching_ops.submit(p_schedule uuid,p_date date,p_minutes integer,p_evidence text,p_expected_updated_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; s public.scheduled_lectures%ROWTYPE; v unipathway_teaching_ops.timesheets%ROWTYPE; title text; planned integer; note text;
BEGIN
 t:=unipathway_teaching_ops.actor_tenant('lecturer',true);note:=btrim(p_evidence);
 IF p_schedule IS NULL OR p_date IS NULL OR p_date<'2000-01-01'::date OR p_date>(now() AT TIME ZONE 'Asia/Karachi')::date
 OR p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 1440 OR note IS NULL OR length(note) NOT BETWEEN 5 AND 500 OR p_expected_updated_at IS NULL THEN RAISE EXCEPTION 'Valid date, actual minutes and evidence reference required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text||':'||auth.uid()::text||':'||p_date::text,0));
 SELECT * INTO v FROM unipathway_teaching_ops.timesheets WHERE tenant_id=t AND schedule_id=p_schedule AND teaching_date=p_date FOR UPDATE;
 IF FOUND THEN
  IF v.lecturer_id<>auth.uid() OR v.actual_minutes<>p_minutes OR v.evidence_reference<>note OR v.scheduled_revision<>p_expected_updated_at THEN RAISE EXCEPTION 'Existing claim differs; refresh and contact your centre'; END IF;
  RETURN jsonb_build_object('id',v.id,'tenant_id',t,'lecturer_id',v.lecturer_id,'schedule_id',v.schedule_id,'status',v.status,'revision',v.revision,'teaching_date',v.teaching_date,'actual_minutes',v.actual_minutes);
 END IF;
 SELECT * INTO s FROM public.scheduled_lectures WHERE id=p_schedule AND tenant_id=t AND lecturer_id=auth.uid() FOR SHARE;
 IF NOT FOUND OR NOT s.is_active OR s.recurrence<>'weekly' OR s.updated_at IS DISTINCT FROM p_expected_updated_at
 OR extract(isodow FROM p_date)<>s.day_of_week OR p_date<s.effective_from OR (s.effective_until IS NOT NULL AND p_date>s.effective_until)
 OR s.end_time<=s.start_time OR mod(extract(epoch FROM (s.end_time-s.start_time)),60)<>0
 OR (p_date+s.end_time) AT TIME ZONE 'Asia/Karachi'>now() THEN RAISE EXCEPTION 'Current completed timetable occurrence required; refresh timetable'; END IF;
 SELECT m.title INTO title FROM public.modules m WHERE m.id=s.module_id AND m.tenant_id=t AND m.lecturer_id=auth.uid() FOR SHARE;
 IF NOT FOUND OR title IS NULL OR btrim(title)='' THEN RAISE EXCEPTION 'Current assigned teaching module required'; END IF;
 planned:=(extract(epoch FROM (s.end_time-s.start_time))/60)::integer;
 IF p_minutes>planned THEN RAISE EXCEPTION 'Claimed minutes exceed the scheduled session; contact your centre'; END IF;
 IF EXISTS(SELECT 1 FROM unipathway_teaching_ops.timesheets a WHERE a.tenant_id=t AND a.lecturer_id=auth.uid() AND a.teaching_date=p_date AND a.status<>'rejected' AND a.scheduled_start<s.end_time AND s.start_time<a.scheduled_end) THEN RAISE EXCEPTION 'Another claim overlaps this teaching session'; END IF;
 INSERT INTO unipathway_teaching_ops.timesheets(tenant_id,lecturer_id,schedule_id,module_id,module_title,teaching_date,scheduled_start,scheduled_end,scheduled_revision,planned_minutes,actual_minutes,evidence_reference)
 VALUES(t,auth.uid(),s.id,s.module_id,title,p_date,s.start_time,s.end_time,s.updated_at,planned,p_minutes,note)
 RETURNING * INTO v;
 RETURN jsonb_build_object('id',v.id,'tenant_id',t,'lecturer_id',v.lecturer_id,'schedule_id',v.schedule_id,'status',v.status,'revision',v.revision,'teaching_date',v.teaching_date,'actual_minutes',v.actual_minutes);
END $$;

CREATE FUNCTION unipathway_teaching_ops.review(p_claim uuid,p_revision integer,p_decision text,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; v unipathway_teaching_ops.timesheets%ROWTYPE; note text;
BEGIN
 t:=unipathway_teaching_ops.actor_tenant('centre_director',true);note:=btrim(p_note);
 IF p_claim IS NULL OR p_revision IS DISTINCT FROM 1 OR p_decision IS NULL OR p_decision NOT IN ('approved','rejected') OR note IS NULL OR length(note) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Review decision and evidence note required'; END IF;
 SELECT * INTO v FROM unipathway_teaching_ops.timesheets WHERE id=p_claim AND tenant_id=t FOR UPDATE;
 IF NOT FOUND OR v.lecturer_id=auth.uid() THEN RAISE EXCEPTION 'Independent centre reviewer required' USING ERRCODE='42501'; END IF;
 IF v.revision<>1 THEN
  IF v.reviewed_by<>auth.uid() OR v.status<>p_decision OR v.review_note<>note THEN RAISE EXCEPTION 'Claim already reviewed; refresh records'; END IF;
 ELSE
  UPDATE unipathway_teaching_ops.timesheets SET status=p_decision,revision=2,reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),review_note=note WHERE id=v.id RETURNING * INTO v;
 END IF;
 RETURN jsonb_build_object('id',v.id,'tenant_id',t,'lecturer_id',v.lecturer_id,'schedule_id',v.schedule_id,'status',v.status,'revision',v.revision,'teaching_date',v.teaching_date,'actual_minutes',v.actual_minutes);
END $$;

CREATE FUNCTION unipathway_teaching_ops.monthly(p_month date,p_role text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; rows jsonb;
BEGIN
 t:=unipathway_teaching_ops.actor_tenant(p_role);
 IF p_month IS NULL OR p_month<'2000-01-01'::date OR extract(day FROM p_month)<>1 OR p_month>date_trunc('month',now() AT TIME ZONE 'Asia/Karachi')::date THEN RAISE EXCEPTION 'Choose a valid teaching month'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.teaching_date DESC,x.scheduled_start,x.id),'[]'::jsonb) INTO rows FROM (
 SELECT v.id,v.tenant_id,v.lecturer_id,coalesce(nullif(p.full_name,''),'Lecturer account') AS lecturer_name,
 v.schedule_id,v.module_id,v.module_title,v.teaching_date,v.scheduled_start,v.scheduled_end,v.planned_minutes,v.actual_minutes,v.status,v.revision,v.submitted_at,v.reviewed_at,
 CASE WHEN p_role<>'finance_officer' THEN v.evidence_reference END AS evidence_reference,
 CASE WHEN p_role<>'finance_officer' THEN v.review_note END AS review_note
 FROM unipathway_teaching_ops.timesheets v LEFT JOIN public.profiles p ON p.user_id=v.lecturer_id AND p.tenant_id=v.tenant_id
 WHERE v.tenant_id=t AND v.teaching_date>=p_month AND v.teaching_date<(p_month+interval '1 month')::date
 AND (p_role='centre_director' OR (p_role='lecturer' AND v.lecturer_id=auth.uid()) OR (p_role='finance_officer' AND v.status='approved'))
 ORDER BY v.teaching_date DESC,v.scheduled_start,v.id LIMIT 501
 ) x;
 IF jsonb_array_length(rows)>500 THEN RAISE EXCEPTION 'Monthly review exceeds 500 claims; request a paginated centre report'; END IF;
 RETURN jsonb_build_object('tenant_id',t,'role',p_role,'month',p_month,'rows',rows);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_teaching_ops FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_teaching_ops.slots(date),unipathway_teaching_ops.submit(uuid,date,integer,text,timestamptz),unipathway_teaching_ops.review(uuid,integer,text,text),unipathway_teaching_ops.monthly(date,text) TO authenticated;
CREATE FUNCTION public.get_unipathway_teaching_slots(p_date date) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_ops.slots(p_date)$$;
CREATE FUNCTION public.submit_unipathway_teaching_timesheet(p_schedule uuid,p_date date,p_minutes integer,p_evidence text,p_expected_updated_at timestamptz) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_ops.submit(p_schedule,p_date,p_minutes,p_evidence,p_expected_updated_at)$$;
CREATE FUNCTION public.review_unipathway_teaching_timesheet(p_claim uuid,p_revision integer,p_decision text,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_ops.review(p_claim,p_revision,p_decision,p_note)$$;
CREATE FUNCTION public.get_unipathway_teaching_timesheets(p_month date,p_role text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_ops.monthly(p_month,p_role)$$;
REVOKE ALL ON FUNCTION public.get_unipathway_teaching_slots(date),public.submit_unipathway_teaching_timesheet(uuid,date,integer,text,timestamptz),public.review_unipathway_teaching_timesheet(uuid,integer,text,text),public.get_unipathway_teaching_timesheets(date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_teaching_slots(date),public.submit_unipathway_teaching_timesheet(uuid,date,integer,text,timestamptz),public.review_unipathway_teaching_timesheet(uuid,integer,text,text),public.get_unipathway_teaching_timesheets(date,text) TO authenticated;
NOTIFY pgrst,'reload schema';

-- Controlled forward candidate. Requires the teaching timesheet schema from PR #258.
-- This is an agreed-rate register and gross preparation preview, NOT payroll or a payment authorisation.
CREATE SCHEMA unipathway_teaching_rates;
REVOKE ALL ON SCHEMA unipathway_teaching_rates FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_teaching_rates TO authenticated;
CREATE TABLE unipathway_teaching_rates.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reads_enabled boolean NOT NULL DEFAULT false,writes_enabled boolean NOT NULL DEFAULT false,
 CHECK(NOT writes_enabled OR reads_enabled)
);
INSERT INTO unipathway_teaching_rates.activation_gate DEFAULT VALUES;
CREATE TABLE unipathway_teaching_rates.agreements(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),lecturer_id uuid NOT NULL REFERENCES public.profiles(user_id),
 effective_from date NOT NULL,effective_until date NOT NULL,basis text NOT NULL CHECK(basis IN ('hourly','session')),
 rate_paisa integer NOT NULL CHECK(rate_paisa BETWEEN 1 AND 999999999),currency text NOT NULL DEFAULT 'PKR' CHECK(currency='PKR'),
 agreement_reference text NOT NULL CHECK(length(btrim(agreement_reference)) BETWEEN 5 AND 500),
 proposed_by uuid NOT NULL REFERENCES public.profiles(user_id),proposed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewed_by uuid REFERENCES public.profiles(user_id),reviewed_at timestamptz,review_note text,
 CHECK(effective_from>=DATE '2000-01-01' AND effective_until<=DATE '2099-12-31' AND effective_until>=effective_from),
 CHECK(proposed_by<>lecturer_id),
 CHECK((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL) OR
 (status IN ('approved','rejected') AND reviewed_by IS NOT NULL AND reviewed_by<>proposed_by AND reviewed_by<>lecturer_id AND reviewed_at IS NOT NULL AND review_note IS NOT NULL AND length(btrim(review_note)) BETWEEN 5 AND 500))
);
CREATE INDEX teaching_rates_lookup ON unipathway_teaching_rates.agreements(tenant_id,lecturer_id,effective_from,effective_until,status);
ALTER TABLE unipathway_teaching_rates.activation_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_teaching_rates.agreements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_teaching_rates FROM PUBLIC,anon,authenticated;
CREATE FUNCTION unipathway_teaching_rates.actor(p_role text,p_write boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 IF p_role IS NULL OR p_role NOT IN ('centre_director','finance_officer') THEN RAISE EXCEPTION 'Authorised rate management role required' USING ERRCODE='42501'; END IF;
 t:=unipathway_teaching_ops.actor_tenant(p_role,false);
 IF NOT EXISTS(SELECT 1 FROM unipathway_teaching_rates.activation_gate g WHERE g.singleton AND g.reads_enabled AND (NOT p_write OR g.writes_enabled)) THEN RAISE EXCEPTION 'Teaching rate service not activated' USING ERRCODE='55000'; END IF;
 RETURN t;
END $$;
CREATE FUNCTION unipathway_teaching_rates.receipt(a unipathway_teaching_rates.agreements) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',a.id,'tenant_id',a.tenant_id,'lecturer_id',a.lecturer_id,'effective_from',a.effective_from,'effective_until',a.effective_until,'basis',a.basis,'rate_paisa',a.rate_paisa,'currency',a.currency,'status',a.status,'agreement_reference',a.agreement_reference)
$$;
CREATE FUNCTION unipathway_teaching_rates.propose(p_id uuid,p_lecturer uuid,p_from date,p_until date,p_basis text,p_rate integer,p_reference text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; a unipathway_teaching_rates.agreements%ROWTYPE; ref text;
BEGIN
 t:=unipathway_teaching_rates.actor('centre_director',true);ref:=btrim(p_reference);
 IF p_id IS NULL OR p_lecturer IS NULL OR p_lecturer=auth.uid() OR p_from IS NULL OR p_until IS NULL OR p_from<DATE '2000-01-01' OR p_until>DATE '2099-12-31' OR p_until<p_from
 OR p_basis IS NULL OR p_basis NOT IN ('hourly','session') OR p_rate IS NULL OR p_rate NOT BETWEEN 1 AND 999999999 OR ref IS NULL OR length(ref) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Valid independent dated rate agreement required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id WHERE p.user_id=p_lecturer AND p.tenant_id=t AND r.role::text='lecturer') THEN RAISE EXCEPTION 'Verified centre lecturer required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('teaching-rate:'||t::text||':'||p_lecturer::text,0));
 SELECT * INTO a FROM unipathway_teaching_rates.agreements WHERE id=p_id AND tenant_id=t;
 IF FOUND THEN
  IF ROW(a.lecturer_id,a.effective_from,a.effective_until,a.basis,a.rate_paisa,a.agreement_reference,a.proposed_by) IS DISTINCT FROM ROW(p_lecturer,p_from,p_until,p_basis,p_rate,ref,auth.uid()) THEN RAISE EXCEPTION 'Existing request differs; refresh'; END IF;
  RETURN unipathway_teaching_rates.receipt(a);
 END IF;
 IF EXISTS(SELECT 1 FROM unipathway_teaching_rates.agreements r WHERE r.tenant_id=t AND r.lecturer_id=p_lecturer AND r.status IN ('pending','approved') AND r.effective_from<=p_until AND r.effective_until>=p_from) THEN RAISE EXCEPTION 'A pending or approved rate overlaps this period'; END IF;
 INSERT INTO unipathway_teaching_rates.agreements(id,tenant_id,lecturer_id,effective_from,effective_until,basis,rate_paisa,agreement_reference,proposed_by)
 VALUES(p_id,t,p_lecturer,p_from,p_until,p_basis,p_rate,ref,auth.uid()) RETURNING * INTO a;
 RETURN unipathway_teaching_rates.receipt(a);
END $$;
CREATE FUNCTION unipathway_teaching_rates.review(p_id uuid,p_decision text,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; a unipathway_teaching_rates.agreements%ROWTYPE; target uuid; note text;
BEGIN
 t:=unipathway_teaching_rates.actor('finance_officer',true);note:=btrim(p_note);
 IF p_id IS NULL OR p_decision IS NULL OR p_decision NOT IN ('approved','rejected') OR note IS NULL OR length(note) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Independent decision and review note required'; END IF;
 SELECT lecturer_id INTO target FROM unipathway_teaching_rates.agreements WHERE id=p_id AND tenant_id=t;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rate unavailable' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('teaching-rate:'||t::text||':'||target::text,0));
 SELECT * INTO a FROM unipathway_teaching_rates.agreements WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF NOT FOUND OR auth.uid() IN (a.proposed_by,a.lecturer_id) THEN RAISE EXCEPTION 'Independent finance reviewer required' USING ERRCODE='42501'; END IF;
 IF a.status<>'pending' THEN
  IF a.status<>p_decision OR a.reviewed_by<>auth.uid() OR a.review_note<>note THEN RAISE EXCEPTION 'Rate already reviewed; refresh'; END IF;
  RETURN unipathway_teaching_rates.receipt(a);
 END IF;
 IF p_decision='approved' AND (NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id WHERE p.user_id=a.lecturer_id AND p.tenant_id=t AND r.role::text='lecturer')
 OR EXISTS(SELECT 1 FROM unipathway_teaching_rates.agreements r WHERE r.tenant_id=t AND r.lecturer_id=a.lecturer_id AND r.id<>a.id AND r.status='approved' AND r.effective_from<=a.effective_until AND r.effective_until>=a.effective_from)) THEN RAISE EXCEPTION 'Lecturer membership or effective dates require review'; END IF;
 UPDATE unipathway_teaching_rates.agreements SET status=p_decision,reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),review_note=note WHERE id=a.id RETURNING * INTO a;
 RETURN unipathway_teaching_rates.receipt(a);
END $$;
CREATE FUNCTION unipathway_teaching_rates.register(p_month date,p_role text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; roster jsonb:='[]'::jsonb; rates jsonb;
BEGIN
 t:=unipathway_teaching_rates.actor(p_role,false);
 IF p_month IS NULL OR extract(day FROM p_month)<>1 OR p_month<DATE '2000-01-01' OR p_month>DATE '2099-12-01' THEN RAISE EXCEPTION 'Valid agreement month required'; END IF;
 IF p_role='centre_director' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name,x.id),'[]'::jsonb) INTO roster FROM(
   SELECT p.user_id AS id,coalesce(nullif(btrim(p.full_name),''),'Lecturer account') AS name FROM public.profiles p
   WHERE p.tenant_id=t AND p.user_id<>auth.uid() AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p.user_id AND r.tenant_id=t AND r.role::text='lecturer')
   ORDER BY p.full_name,p.user_id LIMIT 501) x;
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.effective_from DESC,x.id),'[]'::jsonb) INTO rates FROM(
  SELECT a.id,a.tenant_id,a.lecturer_id,coalesce(nullif(btrim(p.full_name),''),'Lecturer account') AS lecturer_name,
   a.effective_from,a.effective_until,a.basis,a.rate_paisa,a.currency,a.agreement_reference,a.proposed_by,a.proposed_at,a.status,a.reviewed_by,a.reviewed_at,a.review_note
  FROM unipathway_teaching_rates.agreements a LEFT JOIN public.profiles p ON p.user_id=a.lecturer_id AND p.tenant_id=a.tenant_id
  WHERE a.tenant_id=t AND a.effective_from<(p_month+interval '1 month')::date AND a.effective_until>=p_month
  ORDER BY a.effective_from DESC,a.id LIMIT 501) x;
 IF jsonb_array_length(roster)>500 OR jsonb_array_length(rates)>500 THEN RAISE EXCEPTION 'Register exceeds bounded review size; request a centre report'; END IF;
 RETURN jsonb_build_object('tenant_id',t,'role',p_role,'month',p_month,'roster',roster,'rates',rates);
END $$;
CREATE FUNCTION unipathway_teaching_rates.preview(p_month date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; rows jsonb; n integer; pending integer;
BEGIN
 t:=unipathway_teaching_rates.actor('finance_officer',false);
 IF p_month IS NULL OR extract(day FROM p_month)<>1 OR p_month<DATE '2000-01-01' OR p_month>date_trunc('month',now() AT TIME ZONE 'Asia/Karachi')::date THEN RAISE EXCEPTION 'Valid teaching month required'; END IF;
 SELECT count(*) FILTER(WHERE status='approved'),count(*) FILTER(WHERE status='submitted') INTO n,pending FROM unipathway_teaching_ops.timesheets v WHERE v.tenant_id=t AND v.teaching_date>=p_month AND v.teaching_date<(p_month+interval '1 month')::date;
 IF n>500 THEN RAISE EXCEPTION 'Too many approved claims; request a paginated report'; END IF;
 IF EXISTS(SELECT 1 FROM unipathway_teaching_ops.timesheets v JOIN unipathway_teaching_rates.agreements a ON a.tenant_id=v.tenant_id AND a.lecturer_id=v.lecturer_id AND a.status='approved' AND v.teaching_date BETWEEN a.effective_from AND a.effective_until WHERE v.tenant_id=t AND v.status='approved' AND v.teaching_date>=p_month AND v.teaching_date<(p_month+interval '1 month')::date GROUP BY v.id HAVING count(*)>1) THEN RAISE EXCEPTION 'Overlapping approved rates; reconcile before preparing remuneration'; END IF;
 WITH eligible AS (
  SELECT v.lecturer_id,coalesce(nullif(btrim(p.full_name),''),'Lecturer account') AS lecturer_name,v.actual_minutes,a.id AS agreement_id,a.basis,a.rate_paisa,
   CASE WHEN a.id IS NULL THEN 'missing_rate' WHEN a.basis='session' AND v.actual_minutes<>v.planned_minutes THEN 'partial_session' ELSE 'calculated' END AS resolution
  FROM unipathway_teaching_ops.timesheets v LEFT JOIN public.profiles p ON p.user_id=v.lecturer_id AND p.tenant_id=v.tenant_id
  LEFT JOIN unipathway_teaching_rates.agreements a ON a.tenant_id=v.tenant_id AND a.lecturer_id=v.lecturer_id AND a.status='approved' AND v.teaching_date BETWEEN a.effective_from AND a.effective_until
  WHERE v.tenant_id=t AND v.status='approved' AND v.teaching_date>=p_month AND v.teaching_date<(p_month+interval '1 month')::date
 ), grouped AS (
  SELECT lecturer_id,lecturer_name,agreement_id,basis,rate_paisa,resolution,count(*)::integer AS sessions,sum(actual_minutes)::integer AS minutes,
  CASE WHEN resolution='calculated' THEN CASE WHEN basis='hourly' THEN round(rate_paisa::numeric*sum(actual_minutes)/60)::bigint ELSE rate_paisa::bigint*count(*) END END AS gross_paisa
  FROM eligible GROUP BY lecturer_id,lecturer_name,agreement_id,basis,rate_paisa,resolution
 )
 SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.lecturer_name,g.lecturer_id,g.agreement_id,g.resolution),'[]'::jsonb) INTO rows FROM grouped g;
 RETURN jsonb_build_object('tenant_id',t,'role','finance_officer','month',p_month,'currency','PKR','approved_claims',n,'pending_claims',pending,'rows',rows);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_teaching_rates FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_teaching_rates.propose(uuid,uuid,date,date,text,integer,text),unipathway_teaching_rates.review(uuid,text,text),unipathway_teaching_rates.register(date,text),unipathway_teaching_rates.preview(date) TO authenticated;
CREATE FUNCTION public.propose_unipathway_teaching_rate(p_id uuid,p_lecturer uuid,p_from date,p_until date,p_basis text,p_rate integer,p_reference text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_rates.propose(p_id,p_lecturer,p_from,p_until,p_basis,p_rate,p_reference)$$;
CREATE FUNCTION public.review_unipathway_teaching_rate(p_id uuid,p_decision text,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_rates.review(p_id,p_decision,p_note)$$;
CREATE FUNCTION public.get_unipathway_teaching_rates(p_month date,p_role text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_rates.register(p_month,p_role)$$;
CREATE FUNCTION public.preview_unipathway_teaching_remuneration(p_month date) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_teaching_rates.preview(p_month)$$;
REVOKE ALL ON FUNCTION public.propose_unipathway_teaching_rate(uuid,uuid,date,date,text,integer,text),public.review_unipathway_teaching_rate(uuid,text,text),public.get_unipathway_teaching_rates(date,text),public.preview_unipathway_teaching_remuneration(date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.propose_unipathway_teaching_rate(uuid,uuid,date,date,text,integer,text),public.review_unipathway_teaching_rate(uuid,text,text),public.get_unipathway_teaching_rates(date,text),public.preview_unipathway_teaching_remuneration(date) TO authenticated;
NOTIFY pgrst,'reload schema';

-- Reviewed forward-only candidate; depends on teaching timesheets and approved rates.
-- This freezes gross preparation evidence, NOT deductions, payroll finalisation or payment.
CREATE SCHEMA unipathway_payroll_prep;
REVOKE ALL ON SCHEMA unipathway_payroll_prep FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_payroll_prep TO authenticated;
CREATE TABLE unipathway_payroll_prep.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),reads_enabled boolean NOT NULL DEFAULT false,
 writes_enabled boolean NOT NULL DEFAULT false,CHECK(NOT writes_enabled OR reads_enabled)
);
INSERT INTO unipathway_payroll_prep.activation_gate DEFAULT VALUES;
CREATE TABLE unipathway_payroll_prep.batches(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),month date NOT NULL,
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),fingerprint text NOT NULL CHECK(fingerprint~'^[0-9a-f]{64}$'),
 status text NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','reviewed','rejected')),
 prepared_by uuid NOT NULL REFERENCES public.profiles(user_id),prepared_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_by uuid REFERENCES public.profiles(user_id),reviewed_at timestamptz,review_note text,
 CHECK(extract(day FROM month)=1),
 CHECK((status='prepared' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL) OR
 (status IN ('reviewed','rejected') AND reviewed_by IS NOT NULL AND reviewed_by<>prepared_by AND reviewed_at IS NOT NULL AND review_note IS NOT NULL AND length(btrim(review_note)) BETWEEN 5 AND 500))
);
CREATE UNIQUE INDEX one_active_gross_preparation ON unipathway_payroll_prep.batches(tenant_id,month) WHERE status IN ('prepared','reviewed');
ALTER TABLE unipathway_payroll_prep.activation_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_payroll_prep.batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_payroll_prep FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_payroll_prep.actor(p_role text,p_write boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 t:=unipathway_teaching_rates.actor(p_role,false);
 IF NOT EXISTS(SELECT 1 FROM unipathway_payroll_prep.activation_gate g WHERE g.singleton AND g.reads_enabled AND (NOT p_write OR g.writes_enabled)) THEN RAISE EXCEPTION 'Gross preparation is not activated' USING ERRCODE='55000'; END IF;
 RETURN t;
END $$;
-- Private helper: all source rows captured in one statement snapshot, ordered deterministically.
-- Call only after resolving the caller's verified centre.
CREATE FUNCTION unipathway_payroll_prep.source(t uuid,p_month date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE result jsonb;
BEGIN
 IF t IS NULL OR p_month IS NULL OR p_month<DATE '2000-01-01' OR extract(day FROM p_month)<>1
 OR p_month>=date_trunc('month',now() AT TIME ZONE 'Asia/Karachi')::date THEN RAISE EXCEPTION 'Choose a completed Pakistan teaching month'; END IF;
 WITH claims AS MATERIALIZED (
  SELECT v.id,v.lecturer_id,v.schedule_id,v.teaching_date,v.planned_minutes,v.actual_minutes,v.status,v.revision,v.reviewed_by,v.reviewed_at,
   coalesce(nullif(btrim(p.full_name),''),'Lecturer account') AS lecturer_name
  FROM unipathway_teaching_ops.timesheets v LEFT JOIN public.profiles p ON p.user_id=v.lecturer_id AND p.tenant_id=v.tenant_id
  WHERE v.tenant_id=t AND v.teaching_date>=p_month AND v.teaching_date<(p_month+interval '1 month')::date
  ORDER BY v.id LIMIT 501
 ), mapped AS (
  SELECT c.*,a.agreement_id,a.basis,a.rate_paisa,a.rate_reviewer,a.rate_reviewed_at,
  CASE WHEN c.status<>'approved' THEN 'excluded' WHEN coalesce(a.matches,0)>1 THEN 'ambiguous'
       WHEN a.agreement_id IS NULL THEN 'missing_rate' WHEN a.basis='session' AND c.actual_minutes<>c.planned_minutes THEN 'partial_session' ELSE 'calculated' END AS resolution
  FROM claims c LEFT JOIN LATERAL (
   SELECT r.id AS agreement_id,r.basis,r.rate_paisa,r.reviewed_by AS rate_reviewer,r.reviewed_at AS rate_reviewed_at,count(*) OVER() AS matches
   FROM unipathway_teaching_rates.agreements r WHERE c.status='approved' AND r.tenant_id=t AND r.lecturer_id=c.lecturer_id AND r.status='approved' AND c.teaching_date BETWEEN r.effective_from AND r.effective_until ORDER BY r.id LIMIT 1
  ) a ON true
 ), groups AS (
  SELECT lecturer_id,lecturer_name,agreement_id,basis,rate_paisa,resolution,count(*)::integer AS sessions,sum(actual_minutes)::integer AS minutes,
   CASE WHEN resolution='calculated' THEN CASE WHEN basis='hourly' THEN round(rate_paisa::numeric*sum(actual_minutes)/60)::bigint ELSE rate_paisa::bigint*count(*) END END AS gross_paisa
  FROM mapped WHERE status='approved' GROUP BY lecturer_id,lecturer_name,agreement_id,basis,rate_paisa,resolution
 )
 SELECT jsonb_build_object('tenant_id',t,'month',p_month,'currency','PKR',
  'source_count',(SELECT count(*) FROM mapped),'approved_claims',(SELECT count(*) FROM mapped WHERE status='approved'),
  'pending_claims',(SELECT count(*) FROM mapped WHERE status='submitted'),'rejected_claims',(SELECT count(*) FROM mapped WHERE status='rejected'),
  'unresolved_claims',(SELECT count(*) FROM mapped WHERE status='approved' AND resolution<>'calculated'),
  'gross_paisa',coalesce((SELECT sum(gross_paisa) FROM groups),0),
  'rows',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.lecturer_id,g.agreement_id,g.resolution) FROM groups g),'[]'::jsonb),
  'claims',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM mapped m),'[]'::jsonb)) INTO result;
 IF (result->>'source_count')::integer>500 THEN RAISE EXCEPTION 'More than 500 source claims; request a controlled centre report'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(result->'rows') r WHERE r->>'resolution'='ambiguous') THEN RAISE EXCEPTION 'Overlapping approved rates; reconcile source records'; END IF;
 RETURN result;
END $$;
CREATE FUNCTION unipathway_payroll_prep.fingerprint(s jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT encode(sha256(convert_to(s::text,'UTF8')),'hex')
$$;
CREATE FUNCTION unipathway_payroll_prep.ready(s jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce((s->>'approved_claims')::int>0 AND (s->>'pending_claims')::int=0 AND (s->>'unresolved_claims')::int=0,false)
$$;
CREATE FUNCTION unipathway_payroll_prep.includes_own(s jsonb,u uuid) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(s->'claims') c WHERE c->>'status'='approved' AND c->>'lecturer_id'=u::text)
$$;
CREATE FUNCTION unipathway_payroll_prep.receipt(b unipathway_payroll_prep.batches) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',b.id,'tenant_id',b.tenant_id,'month',b.month,'status',b.status,'fingerprint',b.fingerprint,
 'prepared_by',b.prepared_by,'prepared_at',b.prepared_at,'reviewed_by',b.reviewed_by,'reviewed_at',b.reviewed_at,'review_note',b.review_note,
 'summary',b.snapshot-'claims')
$$;
CREATE FUNCTION unipathway_payroll_prep.read_month(p_month date,p_role text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;s jsonb;b unipathway_payroll_prep.batches%ROWTYPE;history jsonb;
BEGIN
 t:=unipathway_payroll_prep.actor(p_role,false);s:=unipathway_payroll_prep.source(t,p_month);
 SELECT * INTO b FROM unipathway_payroll_prep.batches WHERE tenant_id=t AND month=p_month AND status IN ('prepared','reviewed');
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.reviewed_at DESC,x.id),'[]'::jsonb) INTO history FROM(
  SELECT id,status,prepared_at,reviewed_at,review_note,fingerprint FROM unipathway_payroll_prep.batches WHERE tenant_id=t AND month=p_month AND status='rejected' ORDER BY reviewed_at DESC,id LIMIT 10
 ) x;
 RETURN jsonb_build_object('tenant_id',t,'role',p_role,'month',p_month,'summary',s-'claims','fingerprint',unipathway_payroll_prep.fingerprint(s),
 'ready',unipathway_payroll_prep.ready(s),'contains_own',unipathway_payroll_prep.includes_own(s,auth.uid()),
 'batch',CASE WHEN b.id IS NULL THEN NULL ELSE unipathway_payroll_prep.receipt(b) END,
 'batch_current',CASE WHEN b.id IS NULL THEN NULL ELSE b.snapshot=s END,'rejected_history',history);
END $$;
CREATE FUNCTION unipathway_payroll_prep.prepare(p_id uuid,p_month date,p_fingerprint text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;s jsonb;b unipathway_payroll_prep.batches%ROWTYPE;
BEGIN
 t:=unipathway_payroll_prep.actor('finance_officer',true);
 IF p_id IS NULL OR p_month IS NULL OR p_fingerprint IS NULL OR p_fingerprint!~'^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Reviewed month and source receipt required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('gross-preparation:'||t::text||':'||p_month::text,0));
 SELECT * INTO b FROM unipathway_payroll_prep.batches WHERE id=p_id AND tenant_id=t;
 IF FOUND THEN
  IF b.month<>p_month OR b.prepared_by<>auth.uid() OR b.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Existing request differs; refresh'; END IF;
  RETURN unipathway_payroll_prep.receipt(b);
 END IF;
 s:=unipathway_payroll_prep.source(t,p_month);
 IF NOT unipathway_payroll_prep.ready(s) OR unipathway_payroll_prep.includes_own(s,auth.uid()) OR unipathway_payroll_prep.fingerprint(s)<>p_fingerprint THEN RAISE EXCEPTION 'Source changed, unresolved claims or own remuneration; refresh and reconcile'; END IF;
 IF EXISTS(SELECT 1 FROM unipathway_payroll_prep.batches WHERE tenant_id=t AND month=p_month AND status IN ('prepared','reviewed')) THEN RAISE EXCEPTION 'An active gross preparation already exists'; END IF;
 INSERT INTO unipathway_payroll_prep.batches(id,tenant_id,month,snapshot,fingerprint,prepared_by) VALUES(p_id,t,p_month,s,p_fingerprint,auth.uid()) RETURNING * INTO b;
 RETURN unipathway_payroll_prep.receipt(b);
END $$;
CREATE FUNCTION unipathway_payroll_prep.review(p_id uuid,p_fingerprint text,p_decision text,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;m date;s jsonb;b unipathway_payroll_prep.batches%ROWTYPE;note text;
BEGIN
 t:=unipathway_payroll_prep.actor('centre_director',true);note:=btrim(p_note);
 IF p_id IS NULL OR p_fingerprint IS NULL OR p_decision IS NULL OR p_decision NOT IN ('reviewed','rejected') OR note IS NULL OR length(note) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Independent review and evidence note required'; END IF;
 SELECT month INTO m FROM unipathway_payroll_prep.batches WHERE id=p_id AND tenant_id=t;
 IF NOT FOUND THEN RAISE EXCEPTION 'Preparation unavailable' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('gross-preparation:'||t::text||':'||m::text,0));
 SELECT * INTO b FROM unipathway_payroll_prep.batches WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF NOT FOUND OR b.prepared_by=auth.uid() OR unipathway_payroll_prep.includes_own(b.snapshot,auth.uid()) OR b.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Independent reviewer and exact preparation required' USING ERRCODE='42501'; END IF;
 IF b.status<>'prepared' THEN
  IF b.status<>p_decision OR b.reviewed_by<>auth.uid() OR b.review_note<>note THEN RAISE EXCEPTION 'Preparation already reviewed'; END IF;
  RETURN unipathway_payroll_prep.receipt(b);
 END IF;
 IF p_decision='reviewed' THEN
  s:=unipathway_payroll_prep.source(t,m);
  IF NOT unipathway_payroll_prep.ready(s) OR s IS DISTINCT FROM b.snapshot THEN RAISE EXCEPTION 'Source changed; reject this preparation and reconcile'; END IF;
 END IF;
 UPDATE unipathway_payroll_prep.batches SET status=p_decision,reviewed_by=auth.uid(),reviewed_at=clock_timestamp(),review_note=note WHERE id=b.id RETURNING * INTO b;
 RETURN unipathway_payroll_prep.receipt(b);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_payroll_prep FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_payroll_prep.read_month(date,text),unipathway_payroll_prep.prepare(uuid,date,text),unipathway_payroll_prep.review(uuid,text,text,text) TO authenticated;
CREATE FUNCTION public.get_unipathway_gross_preparation(p_month date,p_role text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_payroll_prep.read_month(p_month,p_role)$$;
CREATE FUNCTION public.prepare_unipathway_gross_batch(p_id uuid,p_month date,p_fingerprint text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_payroll_prep.prepare(p_id,p_month,p_fingerprint)$$;
CREATE FUNCTION public.review_unipathway_gross_batch(p_id uuid,p_fingerprint text,p_decision text,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_payroll_prep.review(p_id,p_fingerprint,p_decision,p_note)$$;
REVOKE ALL ON FUNCTION public.get_unipathway_gross_preparation(date,text),public.prepare_unipathway_gross_batch(uuid,date,text),public.review_unipathway_gross_batch(uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_gross_preparation(date,text),public.prepare_unipathway_gross_batch(uuid,date,text),public.review_unipathway_gross_batch(uuid,text,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';

-- Controlled forward candidate. Install only after the private evidence policy and enrolment checks are accepted.
-- QR references identify a card to an authorised lecturer; they are not bearer credentials.
CREATE SCHEMA unipathway_centre_cards;
REVOKE ALL ON SCHEMA unipathway_centre_cards FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_centre_cards TO authenticated;
CREATE TABLE unipathway_centre_cards.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 reads_enabled boolean NOT NULL DEFAULT false,writes_enabled boolean NOT NULL DEFAULT false,
 CHECK(NOT writes_enabled OR reads_enabled)
);
INSERT INTO unipathway_centre_cards.activation_gate DEFAULT VALUES;
CREATE TABLE unipathway_centre_cards.cards(
 id uuid PRIMARY KEY,reference uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),subject_id uuid NOT NULL REFERENCES public.profiles(user_id),
 kind text NOT NULL CHECK(kind IN ('student','lecturer')),display_name text NOT NULL CHECK(length(btrim(display_name)) BETWEEN 1 AND 300),
 centre_name text NOT NULL CHECK(length(btrim(centre_name)) BETWEEN 1 AND 300),
 identity_evidence_id uuid NOT NULL REFERENCES public.kyc_documents(id),
 issued_on date NOT NULL,expires_on date NOT NULL,issued_by uuid NOT NULL REFERENCES public.profiles(user_id),
 issue_reference text NOT NULL CHECK(length(btrim(issue_reference)) BETWEEN 5 AND 500),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),revoked_by uuid REFERENCES public.profiles(user_id),revoked_at timestamptz,revocation_note text,
 CHECK(issued_by<>subject_id AND expires_on>=issued_on AND expires_on<=issued_on+366),
 CHECK((revoked_by IS NULL AND revoked_at IS NULL AND revocation_note IS NULL) OR
 (revoked_by IS NOT NULL AND revoked_by<>subject_id AND revoked_at IS NOT NULL AND revocation_note IS NOT NULL AND length(btrim(revocation_note)) BETWEEN 5 AND 500))
);
CREATE INDEX centre_card_subject_lookup ON unipathway_centre_cards.cards(tenant_id,subject_id,kind,issued_at DESC,id);
ALTER TABLE unipathway_centre_cards.activation_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_centre_cards.cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_centre_cards FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_centre_cards.actor(p_role text,p_write boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 IF auth.uid() IS NULL OR p_role IS NULL OR p_role NOT IN ('student','lecturer','centre_director') THEN RAISE EXCEPTION 'Verified centre role required' USING ERRCODE='42501'; END IF;
 t:=public.get_user_tenant_id(auth.uid());
 IF t IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text=p_role) THEN RAISE EXCEPTION 'Verified centre membership required' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM unipathway_centre_cards.activation_gate g WHERE g.singleton AND g.reads_enabled AND (NOT p_write OR g.writes_enabled)) THEN RAISE EXCEPTION 'Centre cards not activated' USING ERRCODE='55000'; END IF;
 RETURN t;
END $$;
-- Resolve a current, independently verified passport/CNIC evidence record only. Never return evidence contents.
CREATE FUNCTION unipathway_centre_cards.eligible_identity(t uuid,u uuid,k text) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE d public.kyc_documents%ROWTYPE;
BEGIN
 IF k IS NULL OR k NOT IN ('student','lecturer') OR NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id WHERE p.user_id=u AND p.tenant_id=t AND r.role::text=k) THEN RETURN NULL; END IF;
 IF k='student' AND NOT EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.tenant_id=t AND e.student_id=u AND e.status='active') THEN RETURN NULL; END IF;
 SELECT * INTO d FROM public.kyc_documents WHERE user_id=u AND tenant_id=t AND document_type='passport' ORDER BY created_at DESC,id DESC LIMIT 1;
 IF NOT FOUND OR d.status<>'verified' OR d.verified_by IS NULL OR d.verified_by=u OR d.verified_at IS NULL OR d.verified_at>now()
 OR (d.expiry_date IS NOT NULL AND d.expiry_date<(now() AT TIME ZONE 'Asia/Karachi')::date) THEN RETURN NULL; END IF;
 RETURN d.id;
END $$;
CREATE FUNCTION unipathway_centre_cards.state(c unipathway_centre_cards.cards) RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT CASE WHEN c.revoked_at IS NOT NULL THEN 'revoked'
 WHEN c.expires_on<(now() AT TIME ZONE 'Asia/Karachi')::date THEN 'expired'
 WHEN unipathway_centre_cards.eligible_identity(c.tenant_id,c.subject_id,c.kind) IS DISTINCT FROM c.identity_evidence_id THEN 'eligibility_review'
 ELSE 'active' END
$$;
CREATE FUNCTION unipathway_centre_cards.view_card(c unipathway_centre_cards.cards) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('id',c.id,'reference',c.reference,'tenant_id',c.tenant_id,'subject_id',c.subject_id,'kind',c.kind,'display_name',c.display_name,
 'centre_name',c.centre_name,'issued_on',c.issued_on,'expires_on',c.expires_on,'status',unipathway_centre_cards.state(c))
$$;
CREATE FUNCTION unipathway_centre_cards.own_card(p_kind text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;c unipathway_centre_cards.cards%ROWTYPE;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('student','lecturer') THEN RAISE EXCEPTION 'Card holder role required' USING ERRCODE='42501'; END IF;
 t:=unipathway_centre_cards.actor(p_kind,false);
 SELECT * INTO c FROM unipathway_centre_cards.cards WHERE tenant_id=t AND subject_id=auth.uid() AND kind=p_kind ORDER BY issued_at DESC,id DESC LIMIT 1;
 RETURN jsonb_build_object('tenant_id',t,'subject_id',auth.uid(),'kind',p_kind,'card',CASE WHEN c.id IS NULL THEN NULL ELSE unipathway_centre_cards.view_card(c) END);
END $$;
CREATE FUNCTION unipathway_centre_cards.roster(p_kind text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid; people jsonb; cards jsonb;
BEGIN
 t:=unipathway_centre_cards.actor('centre_director',false);
 IF p_kind IS NULL OR p_kind NOT IN ('student','lecturer') THEN RAISE EXCEPTION 'Choose a card kind'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name,x.id),'[]'::jsonb) INTO people FROM (
  SELECT p.user_id AS id,p.full_name AS name FROM public.profiles p WHERE p.tenant_id=t AND p.user_id<>auth.uid() AND length(btrim(p.full_name)) BETWEEN 1 AND 300 AND
  unipathway_centre_cards.eligible_identity(t,p.user_id,p_kind) IS NOT NULL ORDER BY p.full_name,p.user_id LIMIT 501
 ) x;
 SELECT coalesce(jsonb_agg(unipathway_centre_cards.view_card(x.card) ORDER BY x.display_name,x.id),'[]'::jsonb) INTO cards FROM (
  SELECT DISTINCT ON (c.subject_id) c AS card,c.display_name,c.id FROM unipathway_centre_cards.cards c WHERE c.tenant_id=t AND c.kind=p_kind ORDER BY c.subject_id,c.issued_at DESC,c.id DESC LIMIT 501
 ) x;
 IF jsonb_array_length(people)>500 OR jsonb_array_length(cards)>500 THEN RAISE EXCEPTION 'Card register exceeds bounded review size; request a paginated centre report'; END IF;
 RETURN jsonb_build_object('tenant_id',t,'kind',p_kind,'people',people,'cards',cards);
END $$;
CREATE FUNCTION unipathway_centre_cards.issue(p_id uuid,p_subject uuid,p_kind text,p_expiry date,p_reference text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;c unipathway_centre_cards.cards%ROWTYPE;evidence uuid;label text;centre text;today date;note text;
BEGIN
 t:=unipathway_centre_cards.actor('centre_director',true);today:=(now() AT TIME ZONE 'Asia/Karachi')::date;note:=btrim(p_reference);
 IF p_id IS NULL OR p_subject IS NULL OR p_subject=auth.uid() OR p_kind IS NULL OR p_kind NOT IN ('student','lecturer')
 OR p_expiry IS NULL OR note IS NULL OR length(note) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Independent card issue and evidence reference required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('centre-card:'||t::text||':'||p_subject::text||':'||p_kind,0));
 SELECT * INTO c FROM unipathway_centre_cards.cards WHERE id=p_id AND tenant_id=t;
 IF FOUND THEN
  IF ROW(c.subject_id,c.kind,c.expires_on,c.issue_reference,c.issued_by) IS DISTINCT FROM ROW(p_subject,p_kind,p_expiry,note,auth.uid()) THEN RAISE EXCEPTION 'Existing request differs; refresh card register'; END IF;
  RETURN unipathway_centre_cards.view_card(c);
 END IF;
 IF p_expiry<today OR p_expiry>today+366 THEN RAISE EXCEPTION 'Expiry must be within the next 366 days'; END IF;
 evidence:=unipathway_centre_cards.eligible_identity(t,p_subject,p_kind);
 IF evidence IS NULL THEN RAISE EXCEPTION 'Current centre role, identity evidence and active student enrolment required' USING ERRCODE='42501'; END IF;
 SELECT p.full_name INTO label FROM public.profiles p WHERE p.user_id=p_subject AND p.tenant_id=t;
 SELECT n.name INTO centre FROM public.tenants n WHERE n.id=t;
 IF label IS NULL OR centre IS NULL OR length(btrim(label)) NOT BETWEEN 1 AND 300 OR length(btrim(centre)) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Verified holder and centre names required'; END IF;
 IF EXISTS(SELECT 1 FROM unipathway_centre_cards.cards x WHERE x.tenant_id=t AND x.subject_id=p_subject AND x.kind=p_kind AND x.revoked_at IS NULL AND x.expires_on>=today) THEN RAISE EXCEPTION 'An unexpired card exists; revoke it before replacement'; END IF;
 INSERT INTO unipathway_centre_cards.cards(id,tenant_id,subject_id,kind,display_name,centre_name,identity_evidence_id,issued_on,expires_on,issued_by,issue_reference)
 VALUES(p_id,t,p_subject,p_kind,btrim(label),btrim(centre),evidence,today,p_expiry,auth.uid(),note) RETURNING * INTO c;
 RETURN unipathway_centre_cards.view_card(c);
END $$;
CREATE FUNCTION unipathway_centre_cards.revoke(p_id uuid,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;c unipathway_centre_cards.cards%ROWTYPE;note text;
BEGIN
 t:=unipathway_centre_cards.actor('centre_director',true);note:=btrim(p_note);
 IF p_id IS NULL OR note IS NULL OR length(note) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Revocation reason required'; END IF;
 SELECT * INTO c FROM unipathway_centre_cards.cards WHERE tenant_id=t AND id=p_id FOR UPDATE;
 IF NOT FOUND OR c.subject_id=auth.uid() THEN RAISE EXCEPTION 'Independent centre revocation required' USING ERRCODE='42501'; END IF;
 IF c.revoked_at IS NOT NULL THEN
  IF c.revoked_by<>auth.uid() OR c.revocation_note<>note THEN RAISE EXCEPTION 'Card already revoked; refresh'; END IF;
 ELSE
  UPDATE unipathway_centre_cards.cards SET revoked_by=auth.uid(),revoked_at=clock_timestamp(),revocation_note=note WHERE id=c.id RETURNING * INTO c;
 END IF;
 RETURN unipathway_centre_cards.view_card(c);
END $$;
CREATE FUNCTION unipathway_centre_cards.lookup(p_module uuid,p_reference uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid;m public.modules%ROWTYPE;c unipathway_centre_cards.cards%ROWTYPE;matched jsonb;
BEGIN
 t:=unipathway_centre_cards.actor('lecturer',false);
 SELECT * INTO m FROM public.modules WHERE id=p_module AND tenant_id=t AND lecturer_id=auth.uid();
 IF NOT FOUND OR p_reference IS NULL THEN RAISE EXCEPTION 'Assigned module and card reference required' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM unipathway_centre_cards.cards WHERE tenant_id=t AND reference=p_reference AND kind='student';
 IF FOUND AND unipathway_centre_cards.state(c)='active' AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.tenant_id=t AND e.student_id=c.subject_id AND e.programme_id=m.programme_id AND e.status='active') THEN
  matched:=jsonb_build_object('student_id',c.subject_id,'name',c.display_name);
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'module_id',p_module,'reference',p_reference,'match',matched);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_centre_cards FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_centre_cards.own_card(text),unipathway_centre_cards.roster(text),unipathway_centre_cards.issue(uuid,uuid,text,date,text),unipathway_centre_cards.revoke(uuid,text),unipathway_centre_cards.lookup(uuid,uuid) TO authenticated;
CREATE FUNCTION public.get_my_unipathway_centre_card(p_kind text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_centre_cards.own_card(p_kind)$$;
CREATE FUNCTION public.get_unipathway_centre_cards(p_kind text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_centre_cards.roster(p_kind)$$;
CREATE FUNCTION public.issue_unipathway_centre_card(p_id uuid,p_subject uuid,p_kind text,p_expiry date,p_reference text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_centre_cards.issue(p_id,p_subject,p_kind,p_expiry,p_reference)$$;
CREATE FUNCTION public.revoke_unipathway_centre_card(p_id uuid,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_centre_cards.revoke(p_id,p_note)$$;
CREATE FUNCTION public.lookup_unipathway_student_card(p_module uuid,p_reference uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_centre_cards.lookup(p_module,p_reference)$$;
REVOKE ALL ON FUNCTION public.get_my_unipathway_centre_card(text),public.get_unipathway_centre_cards(text),public.issue_unipathway_centre_card(uuid,uuid,text,date,text),public.revoke_unipathway_centre_card(uuid,text),public.lookup_unipathway_student_card(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_unipathway_centre_card(text),public.get_unipathway_centre_cards(text),public.issue_unipathway_centre_card(uuid,uuid,text,date,text),public.revoke_unipathway_centre_card(uuid,text),public.lookup_unipathway_student_card(uuid,uuid) TO authenticated;
NOTIFY pgrst,'reload schema';

-- Hosted variant for managed migration only.
-- Verify UniPathway auth.users, profiles, tenants, user_roles, app_role and project.
-- Never execute on the separate Dishbee project or replay historical migrations.
-- Private clinical/counselling case records MUST NOT appear in platform audit exports.


CREATE TABLE public.unipathway_welfare_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 student_id uuid REFERENCES public.profiles(user_id) ON DELETE SET NULL,
 anonymous boolean NOT NULL,
 category text NOT NULL CHECK(category IN
 ('mental_health','academic','personal','financial','bullying','accessibility','housing','other')),
 urgency text NOT NULL CHECK(urgency IN ('routine','soon')),
 message text NOT NULL CHECK(length(btrim(message)) BETWEEN 10 AND 3000),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','follow_up','closed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by uuid REFERENCES public.profiles(user_id),
 CONSTRAINT wellbeing_privacy_identity CHECK (anonymous = (student_id IS NULL))
);
CREATE INDEX wellbeing_queue_idx ON public.unipathway_welfare_requests
 (tenant_id,status,urgency,created_at DESC);
CREATE INDEX wellbeing_self_idx ON public.unipathway_welfare_requests
 (student_id,created_at DESC) WHERE student_id IS NOT NULL;
ALTER TABLE public.unipathway_welfare_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_welfare_requests FROM PUBLIC,anon,authenticated;

CREATE TABLE public.unipathway_welfare_case_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.unipathway_welfare_requests(id) ON DELETE RESTRICT,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 reviewer_id uuid NOT NULL REFERENCES public.profiles(user_id),
 from_status text NOT NULL,
 to_status text NOT NULL,
 internal_note text NOT NULL CHECK(length(btrim(internal_note)) BETWEEN 12 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.unipathway_welfare_case_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_welfare_case_events FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.submit_my_unipathway_welfare_request(
 p_category text,p_message text,p_urgency text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_user uuid:=auth.uid(); v_centre uuid; v_id uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 SELECT p.tenant_id INTO v_centre FROM public.profiles p WHERE p.user_id=v_user;
 IF v_user IS NULL OR v_centre IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.user_roles r WHERE r.user_id=v_user
   AND r.tenant_id=v_centre AND r.role::text='student'
 ) THEN RAISE EXCEPTION 'Current student membership required' USING ERRCODE='42501';END IF;
 IF p_category NOT IN('mental_health','academic','personal','financial','bullying','accessibility','housing','other')
 OR p_urgency NOT IN('routine','soon')
 OR p_message IS NULL OR length(btrim(p_message)) NOT BETWEEN 10 AND 3000
 THEN RAISE EXCEPTION 'Invalid support request' USING ERRCODE='22023';END IF;
 INSERT INTO public.unipathway_welfare_requests
  (tenant_id,student_id,anonymous,category,message,urgency)
 VALUES(v_centre,v_user,false,p_category,btrim(p_message),p_urgency)
 RETURNING id INTO v_id;
 RETURN jsonb_build_object('id',v_id,'status','new');
END
$fn$;

CREATE OR REPLACE FUNCTION public.my_unipathway_welfare_requests()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_user uuid:=auth.uid();v_centre uuid;v_rows jsonb;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 SELECT p.tenant_id INTO v_centre FROM public.profiles p WHERE p.user_id=v_user;
 IF v_user IS NULL OR v_centre IS NULL OR NOT EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=v_user AND
 r.tenant_id=v_centre AND r.role::text='student')
 THEN RAISE EXCEPTION 'Current student membership required' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC),'[]'::jsonb) INTO v_rows
 FROM (SELECT id,category,status,created_at FROM public.unipathway_welfare_requests
  WHERE student_id=v_user AND tenant_id=v_centre AND anonymous=false
  ORDER BY created_at DESC LIMIT 100) x;
 RETURN v_rows;
END
$fn$;

CREATE OR REPLACE FUNCTION public.get_unipathway_welfare_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_user uuid:=auth.uid();v_centre uuid;v_rows jsonb;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 SELECT p.tenant_id INTO v_centre FROM public.profiles p WHERE p.user_id=v_user;
 IF v_user IS NULL OR v_centre IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.user_roles r WHERE r.user_id=v_user
  AND r.tenant_id=v_centre AND r.role::text='welfare_officer'
 ) THEN RAISE EXCEPTION 'Verified Welfare Officer role required' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC),'[]'::jsonb) INTO v_rows
 FROM (SELECT id,category,urgency,status,message,anonymous,student_id,
  created_at,updated_at,reviewed_by,revision
  FROM public.unipathway_welfare_requests
  WHERE tenant_id=v_centre ORDER BY created_at DESC LIMIT 100) x;
 RETURN v_rows;
END
$fn$;

CREATE OR REPLACE FUNCTION public.review_unipathway_welfare_request(
 p_request uuid,p_status text,p_internal_note text,p_expected_revision integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_user uuid:=auth.uid(); v_centre uuid;
 v_row public.unipathway_welfare_requests%ROWTYPE;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 SELECT p.tenant_id INTO v_centre FROM public.profiles p WHERE p.user_id=v_user;
 IF v_user IS NULL OR v_centre IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.user_roles r WHERE r.user_id=v_user
  AND r.tenant_id=v_centre AND r.role::text='welfare_officer'
 ) THEN RAISE EXCEPTION 'Verified Welfare Officer role required' USING ERRCODE='42501';END IF;
 IF p_status NOT IN('reviewing','follow_up','closed') OR
 p_internal_note IS NULL OR length(btrim(p_internal_note)) NOT BETWEEN 12 AND 2000
 OR p_expected_revision IS NULL OR p_expected_revision<1
 THEN RAISE EXCEPTION 'Invalid welfare review' USING ERRCODE='22023';END IF;
 SELECT * INTO v_row FROM public.unipathway_welfare_requests
 WHERE id=p_request AND tenant_id=v_centre FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Case unavailable' USING ERRCODE='42501';END IF;
 IF v_row.revision<>p_expected_revision
 THEN RAISE EXCEPTION 'Case has changed; reload before review' USING ERRCODE='40001';END IF;
 IF v_row.status='closed' AND p_status<>'closed'
 THEN RAISE EXCEPTION 'Closed case reopening requires separate safeguarding approval' USING ERRCODE='42501';END IF;
 UPDATE public.unipathway_welfare_requests
 SET status=p_status,revision=revision+1,reviewed_by=v_user,updated_at=now()
 WHERE id=p_request AND tenant_id=v_centre;
 INSERT INTO public.unipathway_welfare_case_events
 (request_id,tenant_id,reviewer_id,from_status,to_status,internal_note)
 VALUES(p_request,v_centre,v_user,v_row.status,p_status,btrim(p_internal_note));
 RETURN jsonb_build_object('id',p_request,'status',p_status,'revision',v_row.revision+1);
END
$fn$;

-- Private portal replies are available only for linked confidential requests.
-- Anonymous senders have no account association and cannot be contacted.
CREATE TABLE public.unipathway_welfare_replies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.unipathway_welfare_requests(id) ON DELETE RESTRICT,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 welfare_user_id uuid NOT NULL REFERENCES public.profiles(user_id),
 request_nonce uuid NOT NULL,
 message text NOT NULL CHECK(length(btrim(message)) BETWEEN 15 AND 2500),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(request_id,request_nonce)
);
ALTER TABLE public.unipathway_welfare_replies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_welfare_replies FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.respond_to_unipathway_welfare_request(
 p_request uuid,p_message text,p_nonce uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=auth.uid();v_centre uuid;
 v_case public.unipathway_welfare_requests%ROWTYPE;v_id uuid;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 SELECT tenant_id INTO v_centre FROM public.profiles WHERE user_id=v_actor;
 IF v_actor IS NULL OR v_centre IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.user_roles r WHERE r.user_id=v_actor
   AND r.tenant_id=v_centre AND r.role::text='welfare_officer')
 THEN RAISE EXCEPTION 'Welfare role and centre required' USING ERRCODE='42501';END IF;
 IF p_nonce IS NULL OR p_message IS NULL OR length(btrim(p_message)) NOT BETWEEN 15 AND 2500
 THEN RAISE EXCEPTION 'Invalid private response' USING ERRCODE='22023';END IF;
 SELECT * INTO v_case FROM public.unipathway_welfare_requests
 WHERE id=p_request AND tenant_id=v_centre FOR UPDATE;
 IF NOT FOUND OR v_case.anonymous OR v_case.student_id IS NULL OR v_case.status='closed'
 THEN RAISE EXCEPTION 'No contactable active student request exists' USING ERRCODE='42501';END IF;
 INSERT INTO public.unipathway_welfare_replies
 (request_id,tenant_id,welfare_user_id,message,request_nonce)
 VALUES(p_request,v_centre,v_actor,btrim(p_message),p_nonce)
 ON CONFLICT (request_id,request_nonce) DO NOTHING
 RETURNING id INTO v_id;
 IF v_id IS NULL THEN
  SELECT id INTO v_id FROM public.unipathway_welfare_replies
  WHERE request_id=p_request AND request_nonce=p_nonce;
 ELSE
  UPDATE public.unipathway_welfare_requests SET status='follow_up',
   revision=revision+1,reviewed_by=v_actor,updated_at=now()
   WHERE id=p_request AND tenant_id=v_centre;
  INSERT INTO public.unipathway_welfare_case_events
  (request_id,tenant_id,reviewer_id,from_status,to_status,internal_note)
  VALUES(p_request,v_centre,v_actor,v_case.status,'follow_up',
   'Private student portal reply recorded');
 END IF;
 RETURN jsonb_build_object('id',v_id,'requestId',p_request,'status','recorded');
END
$fn$;

CREATE OR REPLACE FUNCTION public.my_unipathway_welfare_replies(p_request uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=auth.uid();v_centre uuid;v_rows jsonb;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;
 SELECT tenant_id INTO v_centre FROM public.profiles WHERE user_id=v_actor;
 IF v_actor IS NULL OR v_centre IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.user_roles r WHERE r.user_id=v_actor
   AND r.tenant_id=v_centre AND r.role::text='student')
 OR NOT EXISTS(SELECT 1 FROM public.unipathway_welfare_requests w
  WHERE w.id=p_request AND w.tenant_id=v_centre AND w.student_id=v_actor AND NOT w.anonymous)
 THEN RAISE EXCEPTION 'Private student request not available' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at),'[]'::jsonb) INTO v_rows
 FROM (SELECT id,message,created_at FROM public.unipathway_welfare_replies
  WHERE request_id=p_request AND tenant_id=v_centre ORDER BY created_at LIMIT 100) x;
 RETURN v_rows;
END
$fn$;

REVOKE ALL ON FUNCTION public.submit_my_unipathway_welfare_request(text,text,text),
 public.my_unipathway_welfare_requests(),public.get_unipathway_welfare_queue(),
 public.review_unipathway_welfare_request(uuid,text,text,integer),
 public.respond_to_unipathway_welfare_request(uuid,text,uuid),
 public.my_unipathway_welfare_replies(uuid)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_my_unipathway_welfare_request(text,text,text),
 public.my_unipathway_welfare_requests(),public.get_unipathway_welfare_queue(),
 public.review_unipathway_welfare_request(uuid,text,text,integer),
 public.respond_to_unipathway_welfare_request(uuid,text,uuid),
 public.my_unipathway_welfare_replies(uuid)
 TO authenticated;

-- The trusted Edge service requires explicit table access; an authenticated
-- browser or anonymous key receives NO direct insert/select grant.
GRANT SELECT,INSERT ON public.unipathway_welfare_requests TO service_role;

-- Only the separately authenticated, CAPTCHA-verified Edge service uses the
-- service_role to insert anonymous tickets. There is no anonymous direct
-- PostgREST table grant and no unrestricted public SECURITY DEFINER endpoint.

