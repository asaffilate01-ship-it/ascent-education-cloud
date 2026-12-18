-- Equipment observations are manual, not remote telemetry or MDM.
CREATE TABLE public.uni_classroom_devices(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,
 asset_tag text NOT NULL CHECK(length(asset_tag) BETWEEN 1 AND 40),
 room_name text NOT NULL CHECK(length(room_name) BETWEEN 1 AND 120),
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 120),
 kind text NOT NULL CHECK(kind IN ('display','touch_frame','computer','camera','microphone','speaker','headset','network','other')),
 lifecycle text NOT NULL DEFAULT 'active' CHECK(lifecycle IN ('active','maintenance','retired')),
 condition text NOT NULL DEFAULT 'unchecked' CHECK(condition IN ('unchecked','working','issue')),
 checked_at timestamptz,checked_by uuid,note text NOT NULL DEFAULT '' CHECK(length(note)<=500),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,asset_tag)
);
CREATE INDEX uni_classroom_devices_room ON public.uni_classroom_devices(tenant_id,lower(room_name));
CREATE TABLE public.uni_classroom_device_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),device_id uuid NOT NULL REFERENCES public.uni_classroom_devices(id),
 tenant_id uuid NOT NULL,actor uuid NOT NULL,lesson_id uuid REFERENCES public.live_class_sessions(id),
 action text NOT NULL CHECK(action IN ('register','update','observe')),before_state jsonb,after_state jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.uni_classroom_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_classroom_device_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_classroom_devices,public.uni_classroom_device_audit FROM PUBLIC,anon,authenticated;
CREATE FUNCTION unipathway_acl.device_manager(p_tenant uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND public.get_user_tenant_id(auth.uid())=p_tenant AND EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=p_tenant AND r.role::text='centre_director')
$$;
CREATE FUNCTION unipathway_acl.device_host_scope(p_lesson uuid,p_tenant uuid,p_room text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND public.get_user_tenant_id(auth.uid())=p_tenant
 AND unipathway_acl.valid_room_host(auth.uid(),p_tenant) AND EXISTS(
 SELECT 1 FROM public.uni_classroom_host_assignments h JOIN public.live_class_sessions s ON s.id=h.lesson_id AND s.tenant_id=h.tenant_id
 WHERE h.lesson_id=p_lesson AND h.tenant_id=p_tenant AND h.host_id=auth.uid() AND h.state NOT IN ('withdrawn','completed')
 AND s.status IN ('scheduled','live') AND s.delivery_mode IN ('hybrid','in_class') AND s.starts_at=h.starts_at AND s.ends_at=h.ends_at AND s.room_name=h.room_name
 AND lower(s.room_name)=lower(p_room) AND now() BETWEEN s.starts_at-interval '20 minutes' AND s.ends_at+interval '30 minutes')
$$;
REVOKE ALL ON FUNCTION unipathway_acl.device_manager(uuid),unipathway_acl.device_host_scope(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.list_uni_classroom_devices(p_lesson uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());room text;is_manager boolean;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL THEN RAISE EXCEPTION 'Verified centre required';END IF;
 is_manager:=unipathway_acl.device_manager(t);
 IF p_lesson IS NOT NULL THEN
  SELECT s.room_name INTO room FROM public.live_class_sessions s WHERE s.id=p_lesson AND s.tenant_id=t;
  IF room IS NULL OR NOT unipathway_acl.device_host_scope(p_lesson,t,room) THEN RAISE EXCEPTION 'Current assigned host required' USING ERRCODE='42501';END IF;
 ELSIF NOT is_manager THEN RAISE EXCEPTION 'Centre director required' USING ERRCODE='42501';END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.room_name,q.asset_tag) FROM (
 SELECT id,tenant_id,asset_tag,room_name,label,kind,lifecycle,condition,checked_at,note,revision
 FROM public.uni_classroom_devices WHERE tenant_id=t AND (p_lesson IS NULL OR lower(room_name)=lower(room) AND lifecycle<>'retired')
 ORDER BY room_name,asset_tag LIMIT 501)q),'[]'::jsonb);
END $$;
CREATE FUNCTION public.save_uni_classroom_device(p_id uuid,p_revision integer,p_asset text,p_room text,p_label text,p_kind text,p_lifecycle text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());old public.uni_classroom_devices;newrow public.uni_classroom_devices;
BEGIN
 IF NOT coalesce(unipathway_acl.device_manager(t),false) THEN RAISE EXCEPTION 'Centre director required';END IF;
 IF p_id IS NULL OR p_revision IS NULL OR p_asset IS NULL OR length(btrim(p_asset)) NOT BETWEEN 1 AND 40 OR p_room IS NULL OR length(btrim(p_room)) NOT BETWEEN 1 AND 120 OR p_label IS NULL OR length(btrim(p_label)) NOT BETWEEN 1 AND 120 OR p_kind IS NULL OR p_kind NOT IN ('display','touch_frame','computer','camera','microphone','speaker','headset','network','other') OR p_lifecycle IS NULL OR p_lifecycle NOT IN ('active','maintenance','retired') THEN RAISE EXCEPTION 'Invalid equipment details';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 SELECT * INTO old FROM public.uni_classroom_devices WHERE id=p_id FOR UPDATE;
 IF old.id IS NOT NULL AND old.tenant_id<>t OR coalesce(old.revision,0)<>p_revision THEN RAISE EXCEPTION 'Device changed or unavailable';END IF;
 IF old.id IS NULL THEN
  INSERT INTO public.uni_classroom_devices(id,tenant_id,asset_tag,room_name,label,kind,lifecycle) VALUES(p_id,t,upper(btrim(p_asset)),btrim(p_room),btrim(p_label),p_kind,p_lifecycle) RETURNING * INTO newrow;
 ELSE
  UPDATE public.uni_classroom_devices SET asset_tag=upper(btrim(p_asset)),room_name=btrim(p_room),label=btrim(p_label),kind=p_kind,lifecycle=p_lifecycle,
   condition=CASE WHEN room_name IS DISTINCT FROM btrim(p_room) OR kind IS DISTINCT FROM p_kind OR lifecycle IS DISTINCT FROM p_lifecycle THEN 'unchecked' ELSE condition END,
   checked_at=CASE WHEN room_name IS DISTINCT FROM btrim(p_room) OR kind IS DISTINCT FROM p_kind OR lifecycle IS DISTINCT FROM p_lifecycle THEN NULL ELSE checked_at END,
   checked_by=CASE WHEN room_name IS DISTINCT FROM btrim(p_room) OR kind IS DISTINCT FROM p_kind OR lifecycle IS DISTINCT FROM p_lifecycle THEN NULL ELSE checked_by END,
   note=CASE WHEN room_name IS DISTINCT FROM btrim(p_room) OR kind IS DISTINCT FROM p_kind OR lifecycle IS DISTINCT FROM p_lifecycle THEN '' ELSE note END,
   revision=revision+1,updated_at=now() WHERE id=p_id AND tenant_id=t RETURNING * INTO newrow;
 END IF;
 INSERT INTO public.uni_classroom_device_audit(device_id,tenant_id,actor,action,before_state,after_state) VALUES(p_id,t,auth.uid(),CASE WHEN old.id IS NULL THEN 'register' ELSE 'update' END,CASE WHEN old.id IS NULL THEN NULL ELSE to_jsonb(old) END,to_jsonb(newrow));
 RETURN newrow.revision;
END $$;
CREATE FUNCTION public.observe_uni_classroom_device(p_id uuid,p_lesson uuid,p_revision integer,p_condition text,p_note text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());old public.uni_classroom_devices;newrow public.uni_classroom_devices;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL THEN RAISE EXCEPTION 'Verified centre required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 SELECT * INTO old FROM public.uni_classroom_devices WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF old.id IS NULL OR old.lifecycle='retired' OR old.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Current active device required';END IF;
 IF p_lesson IS NULL THEN
  IF NOT coalesce(unipathway_acl.device_manager(t),false) THEN RAISE EXCEPTION 'Centre director required';END IF;
 ELSIF NOT coalesce(unipathway_acl.device_host_scope(p_lesson,t,old.room_name),false) THEN RAISE EXCEPTION 'Assigned host for this room required';END IF;
 IF p_condition IS NULL OR p_condition NOT IN ('working','issue') OR p_note IS NULL OR length(p_note)>500 OR p_condition='issue' AND length(btrim(p_note))<5 THEN RAISE EXCEPTION 'Valid observation and issue details required';END IF;
 UPDATE public.uni_classroom_devices SET condition=p_condition,note=btrim(p_note),checked_at=now(),checked_by=auth.uid(),revision=revision+1,updated_at=now() WHERE id=p_id AND tenant_id=t RETURNING * INTO newrow;
 INSERT INTO public.uni_classroom_device_audit(device_id,tenant_id,actor,lesson_id,action,before_state,after_state) VALUES(p_id,t,auth.uid(),p_lesson,'observe',to_jsonb(old),to_jsonb(newrow));
 RETURN newrow.revision;
END $$;
REVOKE ALL ON FUNCTION public.list_uni_classroom_devices(uuid),public.save_uni_classroom_device(uuid,integer,text,text,text,text,text),public.observe_uni_classroom_device(uuid,uuid,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.list_uni_classroom_devices(uuid),public.save_uni_classroom_device(uuid,integer,text,text,text,text,text),public.observe_uni_classroom_device(uuid,uuid,integer,text,text) TO authenticated;
-- Only server-bound AWS API sessions are eligible for automated cleanup.
CREATE TABLE public.uni_aws_lab_broker (
 session_id uuid PRIMARY KEY REFERENCES public.lab_sessions(id),
 tenant_id uuid NOT NULL,student_id uuid NOT NULL,
 region text NOT NULL,stack_name text NOT NULL,fleet_name text NOT NULL,
 provider_user text NOT NULL UNIQUE CHECK(provider_user ~ '^[0-9a-f]{32}$'),
 hold_until timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','processing','verified_absent')),
 lease uuid,lease_until timestamptz,
 next_check timestamptz NOT NULL DEFAULT now(),
 empty_checks integer NOT NULL DEFAULT 0 CHECK(empty_checks BETWEEN 0 AND 2),
 last_result text CHECK(last_result IN ('empty','pending','error')),
 checked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_aws_lab_broker_due ON public.uni_aws_lab_broker(tenant_id,state,next_check);
ALTER TABLE public.uni_aws_lab_broker ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_aws_lab_broker FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.prepare_uni_aws_lab_broker(p_session uuid,p_tenant uuid,p_student uuid,p_region text,p_stack text,p_fleet text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.lab_sessions;b public.uni_aws_lab_broker;
BEGIN
 IF p_region IS NULL OR p_region !~ '^[a-z0-9-]{2,40}$' OR p_stack IS NULL OR p_stack !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$' OR p_fleet IS NULL OR p_fleet !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$' THEN RAISE EXCEPTION 'Invalid broker configuration';END IF;
 SELECT * INTO s FROM public.lab_sessions WHERE id=p_session AND tenant_id=p_tenant AND student_id=p_student FOR UPDATE;
 IF s.id IS NULL OR s.offering_id IS NULL OR s.status NOT IN ('provisioning','ready','active','paused') OR s.stop_requested_at IS NOT NULL OR s.expires_at IS NULL OR s.expires_at<=now() OR NOT EXISTS(SELECT 1 FROM public.lab_templates t WHERE t.id=s.template_id AND t.tenant_id=s.tenant_id AND t.provider='aws_managed' AND t.active) THEN RAISE EXCEPTION 'Current managed AWS attempt required';END IF;
 SELECT * INTO b FROM public.uni_aws_lab_broker WHERE session_id=s.id FOR UPDATE;
 IF FOUND THEN
  IF b.tenant_id<>s.tenant_id OR b.student_id<>s.student_id OR b.region<>p_region OR b.stack_name<>p_stack OR b.fleet_name<>p_fleet OR b.state<>'pending' OR b.hold_until>now() THEN RAISE EXCEPTION 'Broker busy or configuration changed';END IF;
  UPDATE public.uni_aws_lab_broker SET hold_until=now()+interval '2 minutes',empty_checks=0 WHERE session_id=s.id;
 ELSE
  -- Do not reinterpret existing learner-ID streams as attempt-ID streams.
  IF s.broker_ready_at IS NOT NULL THEN RAISE EXCEPTION 'Legacy AWS attempt needs operator reconciliation';END IF;
  INSERT INTO public.uni_aws_lab_broker(session_id,tenant_id,student_id,region,stack_name,fleet_name,provider_user,hold_until)
  VALUES(s.id,s.tenant_id,s.student_id,p_region,p_stack,p_fleet,replace(s.id::text,'-',''),now()+interval '2 minutes');
 END IF;
 RETURN s.id;
END $$;
CREATE FUNCTION public.request_uni_aws_lab_stop(p_session uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.lab_sessions;
BEGIN
 SELECT * INTO s FROM public.lab_sessions WHERE id=p_session AND student_id=auth.uid() AND tenant_id=public.get_user_tenant_id(auth.uid()) FOR UPDATE;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.uni_aws_lab_broker b WHERE b.session_id=s.id AND b.tenant_id=s.tenant_id AND b.student_id=s.student_id) THEN RAISE EXCEPTION 'Owned brokered attempt required' USING ERRCODE='42501';END IF;
 UPDATE public.lab_sessions SET stop_requested_at=coalesce(stop_requested_at,now()) WHERE id=s.id;
 RETURN s.id;
END $$;
CREATE FUNCTION public.claim_uni_aws_lab_cleanup(p_tenant uuid,p_region text,p_stack text,p_fleet text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.uni_aws_lab_broker;
BEGIN
 SELECT x.* INTO b FROM public.uni_aws_lab_broker x JOIN public.lab_sessions s ON s.id=x.session_id AND s.tenant_id=x.tenant_id AND s.student_id=x.student_id
 WHERE x.tenant_id=p_tenant AND x.region=p_region AND x.stack_name=p_stack AND x.fleet_name=p_fleet
 AND x.state<>'verified_absent' AND x.hold_until<=now() AND x.next_check<=now()
 AND (x.lease_until IS NULL OR x.lease_until<=now())
 AND (s.expires_at<=now() OR s.stop_requested_at IS NOT NULL OR s.status NOT IN ('provisioning','ready','active','paused'))
 ORDER BY x.next_check,x.session_id LIMIT 1 FOR UPDATE OF x SKIP LOCKED;
 IF NOT FOUND THEN RETURN NULL;END IF;
 UPDATE public.uni_aws_lab_broker SET state='processing',lease=gen_random_uuid(),lease_until=now()+interval '5 minutes' WHERE session_id=b.session_id RETURNING * INTO b;
 RETURN jsonb_build_object('session_id',b.session_id,'tenant_id',b.tenant_id,'provider_user',b.provider_user,'region',b.region,'stack_name',b.stack_name,'fleet_name',b.fleet_name,'lease',b.lease);
END $$;
CREATE FUNCTION public.finish_uni_aws_lab_cleanup(p_session uuid,p_tenant uuid,p_lease uuid,p_result text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.lab_sessions;b public.uni_aws_lab_broker;next_state text;next_empty integer;
BEGIN
 IF p_result IS NULL OR p_result NOT IN ('empty','pending','error') THEN RAISE EXCEPTION 'Invalid cleanup receipt';END IF;
 SELECT * INTO s FROM public.lab_sessions WHERE id=p_session AND tenant_id=p_tenant FOR UPDATE;
 SELECT * INTO b FROM public.uni_aws_lab_broker WHERE session_id=p_session AND tenant_id=p_tenant FOR UPDATE;
 IF s.id IS NULL OR b.session_id IS NULL OR b.student_id<>s.student_id OR b.state<>'processing' OR b.lease IS DISTINCT FROM p_lease OR b.lease_until<=now() OR b.hold_until>now() OR NOT coalesce(s.expires_at<=now() OR s.stop_requested_at IS NOT NULL OR s.status NOT IN ('provisioning','ready','active','paused'),false) THEN RAISE EXCEPTION 'Current cleanup lease required';END IF;
 next_empty:=CASE WHEN p_result='empty' THEN least(2,b.empty_checks+1) ELSE 0 END;
 next_state:=CASE WHEN next_empty=2 THEN 'verified_absent' ELSE 'pending' END;
 UPDATE public.uni_aws_lab_broker SET state=next_state,empty_checks=next_empty,last_result=p_result,checked_at=now(),lease=NULL,lease_until=NULL,next_check=now()+CASE WHEN p_result='error' THEN interval '5 minutes' ELSE interval '1 minute' END WHERE session_id=p_session;
 IF next_state='verified_absent' THEN
  UPDATE public.lab_sessions SET status='expired' WHERE id=s.id AND status IN ('provisioning','ready','active','paused');
 END IF;
 RETURN next_state;
END $$;
REVOKE ALL ON FUNCTION public.prepare_uni_aws_lab_broker(uuid,uuid,uuid,text,text,text),public.claim_uni_aws_lab_cleanup(uuid,text,text,text),public.finish_uni_aws_lab_cleanup(uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_uni_aws_lab_broker(uuid,uuid,uuid,text,text,text),public.claim_uni_aws_lab_cleanup(uuid,text,text,text),public.finish_uni_aws_lab_cleanup(uuid,uuid,uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.request_uni_aws_lab_stop(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_uni_aws_lab_stop(uuid) TO authenticated;
-- Read-only, centre-specific operational projection. No provider credentials, URLs or learner IDs.
CREATE FUNCTION public.get_uni_cloud_lab_operations() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());providers jsonb;broker jsonb;health jsonb;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text='centre_director') THEN RAISE EXCEPTION 'Verified centre director required' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.provider),'[]'::jsonb) INTO providers FROM (
 SELECT provider,display_name,enabled,credential_status,budget_monthly FROM public.lab_provider_configs WHERE tenant_id=t ORDER BY provider LIMIT 101
 ) q;
 SELECT jsonb_build_object('tracked',count(*),'verified_absent',count(*) FILTER(WHERE b.state='verified_absent'),
 'pending_closure',count(*) FILTER(WHERE b.state<>'verified_absent' AND (s.stop_requested_at IS NOT NULL OR s.expires_at<=now() OR s.status NOT IN ('provisioning','ready','active','paused'))),
 'processing',count(*) FILTER(WHERE b.state='processing' AND b.lease_until>now()),
 'retry_errors',count(*) FILTER(WHERE b.state<>'verified_absent' AND b.last_result='error'),
 'overdue_checks',count(*) FILTER(WHERE b.state<>'verified_absent' AND b.hold_until<=now() AND b.next_check<=now()-interval '5 minutes' AND (s.stop_requested_at IS NOT NULL OR s.expires_at<=now() OR s.status NOT IN ('provisioning','ready','active','paused'))))
 INTO broker FROM public.uni_aws_lab_broker b JOIN public.lab_sessions s ON s.id=b.session_id AND s.tenant_id=b.tenant_id AND s.student_id=b.student_id WHERE b.tenant_id=t;
 -- Keep this projection deployable before the independent health migration. Unknown is not healthy.
 IF to_regclass('public.uni_aws_lab_worker_health') IS NOT NULL THEN
  EXECUTE $health$SELECT jsonb_build_object('recorded_scopes',count(*),'recent_healthy_scopes',count(*) FILTER(WHERE healthy AND checked_at BETWEEN now()-interval '3 minutes' AND now()),'last_checked_at',max(checked_at)) FROM public.uni_aws_lab_worker_health WHERE tenant_id=$1$health$ INTO health USING t;
 ELSE health:=NULL;END IF;
 RETURN jsonb_build_object('tenant_id',t,'as_of',now(),'providers',providers,'broker',broker,'worker_health',health);
END $fn$;
REVOKE ALL ON FUNCTION public.get_uni_cloud_lab_operations() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_uni_cloud_lab_operations() TO authenticated;
CREATE TABLE public.uni_lesson_labs (
 lesson_id uuid NOT NULL REFERENCES public.live_class_sessions(id),
 lab_id uuid PRIMARY KEY REFERENCES public.interactive_lab_sessions(id),
 tenant_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('tech','language')),
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(lesson_id,kind)
);
ALTER TABLE public.uni_lesson_labs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_lesson_labs FROM PUBLIC,anon,authenticated;
CREATE FUNCTION unipathway_acl.linked_lab_scope(p_lab uuid,p_tenant uuid,p_owner uuid,p_write boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE l public.uni_lesson_labs;
BEGIN
 IF auth.uid() IS NULL THEN RETURN false;END IF;
 SELECT * INTO l FROM public.uni_lesson_labs WHERE lab_id=p_lab;
 IF NOT FOUND THEN RETURN true;END IF;
 IF p_tenant IS DISTINCT FROM l.tenant_id OR public.get_user_tenant_id(auth.uid()) IS DISTINCT FROM l.tenant_id THEN RETURN false;END IF;
 IF public.uni_calendar_manage(l.lesson_id) THEN RETURN true;END IF;
 RETURN NOT p_write AND (p_owner IS NULL OR p_owner=auth.uid()) AND public.uni_calendar_read(l.lesson_id)
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=l.tenant_id AND r.role::text='student')
 AND EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.session_id=l.lesson_id AND i.tenant_id=l.tenant_id AND i.user_id=auth.uid() AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now()));
END $$;
CREATE FUNCTION unipathway_acl.linked_lab_joinable(p_lab uuid,p_tenant uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE l public.uni_lesson_labs;
BEGIN
 IF auth.uid() IS NULL THEN RETURN false;END IF;
 SELECT * INTO l FROM public.uni_lesson_labs WHERE lab_id=p_lab;
 IF NOT FOUND THEN RETURN true;END IF;
 RETURN unipathway_acl.linked_lab_scope(p_lab,p_tenant,auth.uid(),false)
 AND EXISTS(SELECT 1 FROM public.interactive_lab_sessions x WHERE x.id=p_lab AND x.tenant_id=p_tenant AND x.kind=l.kind AND x.status='live')
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=l.tenant_id AND r.role::text='student')
 AND EXISTS(SELECT 1 FROM public.live_class_sessions s JOIN public.live_class_invitations i ON i.session_id=s.id AND i.tenant_id=s.tenant_id
 WHERE s.id=l.lesson_id AND s.tenant_id=l.tenant_id AND s.status IN ('scheduled','live') AND now() BETWEEN s.starts_at-interval '20 minutes' AND s.ends_at
 AND i.user_id=auth.uid() AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now()));
END $$;
REVOKE ALL ON FUNCTION unipathway_acl.linked_lab_scope(uuid,uuid,uuid,boolean),unipathway_acl.linked_lab_joinable(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_acl.linked_lab_scope(uuid,uuid,uuid,boolean),unipathway_acl.linked_lab_joinable(uuid,uuid) TO authenticated;
-- Restrictive policies narrow existing permissive lab rules without expanding them.
CREATE POLICY lesson_lab_session_read ON public.interactive_lab_sessions AS RESTRICTIVE FOR SELECT TO authenticated USING(unipathway_acl.linked_lab_scope(id,tenant_id,NULL,false));
CREATE POLICY lesson_lab_session_update ON public.interactive_lab_sessions AS RESTRICTIVE FOR UPDATE TO authenticated USING(unipathway_acl.linked_lab_scope(id,tenant_id,NULL,true)) WITH CHECK(unipathway_acl.linked_lab_scope(id,tenant_id,NULL,true));
CREATE POLICY lesson_lab_participant_read ON public.interactive_lab_participants AS RESTRICTIVE FOR SELECT TO authenticated USING(unipathway_acl.linked_lab_scope(session_id,tenant_id,user_id,false));
CREATE POLICY lesson_lab_participant_update ON public.interactive_lab_participants AS RESTRICTIVE FOR UPDATE TO authenticated USING(unipathway_acl.linked_lab_scope(session_id,tenant_id,user_id,true)) WITH CHECK(unipathway_acl.linked_lab_scope(session_id,tenant_id,user_id,true));
CREATE POLICY lesson_lab_attempt_read ON public.interactive_lab_attempts AS RESTRICTIVE FOR SELECT TO authenticated USING(unipathway_acl.linked_lab_scope(session_id,tenant_id,user_id,false));
CREATE POLICY lesson_lab_attempt_insert ON public.interactive_lab_attempts AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(unipathway_acl.linked_lab_joinable(session_id,tenant_id));
CREATE POLICY lesson_lab_attempt_feedback ON public.interactive_lab_attempts AS RESTRICTIVE FOR UPDATE TO authenticated USING(unipathway_acl.linked_lab_scope(session_id,tenant_id,user_id,true)) WITH CHECK(unipathway_acl.linked_lab_scope(session_id,tenant_id,user_id,true));
-- Narrow direct writes to existing instructor controls; definer RPCs handle join/presence.
REVOKE ALL ON public.interactive_lab_sessions,public.interactive_lab_participants,public.interactive_lab_attempts,public.interactive_lab_ai_usage FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.interactive_lab_sessions,public.interactive_lab_participants,public.interactive_lab_attempts TO authenticated;
GRANT UPDATE(activity_id,activity_revision,broadcast,locked,status) ON public.interactive_lab_sessions TO authenticated;
GRANT UPDATE(hand_raised,status) ON public.interactive_lab_participants TO authenticated;
GRANT INSERT ON public.interactive_lab_attempts TO authenticated;
GRANT UPDATE(teacher_feedback) ON public.interactive_lab_attempts TO authenticated;
-- Existing standalone open RPC remains available; linked creation is idempotent by lesson/kind.
CREATE FUNCTION public.open_uni_lesson_lab(p_lesson uuid,p_kind text,p_title text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; l public.uni_lesson_labs; lab public.interactive_lab_sessions;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson FOR UPDATE;
 IF auth.uid() IS NULL OR s.id IS NULL OR s.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) OR NOT public.uni_calendar_manage(s.id) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('tech','language') OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Valid lab kind and title required';END IF;
 SELECT * INTO l FROM public.uni_lesson_labs WHERE lesson_id=s.id AND kind=p_kind;
 IF FOUND THEN RETURN l.lab_id;END IF;
 IF s.status NOT IN ('scheduled','live') OR now() NOT BETWEEN s.starts_at-interval '20 minutes' AND s.ends_at THEN RAISE EXCEPTION 'Open the lab during the scheduled lesson window';END IF;
 SELECT * INTO lab FROM public.open_interactive_lab(p_kind,btrim(p_title));
 IF lab.id IS NULL OR lab.tenant_id IS DISTINCT FROM s.tenant_id OR lab.created_by IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Lab receipt did not match class';END IF;
 INSERT INTO public.uni_lesson_labs(lesson_id,lab_id,tenant_id,kind,created_by) VALUES(s.id,lab.id,s.tenant_id,p_kind,auth.uid());
 RETURN lab.id;
END $$;
CREATE FUNCTION public.get_uni_lesson_labs(p_lesson uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions;manager boolean;allocation text;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson;
 IF auth.uid() IS NULL OR s.id IS NULL OR s.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) OR NOT public.uni_calendar_read(s.id) THEN RAISE EXCEPTION 'Class invitation required' USING ERRCODE='42501';END IF;
 manager:=public.uni_calendar_manage(s.id);
 IF NOT manager THEN
 SELECT i.attendance_mode INTO allocation FROM public.live_class_invitations i WHERE i.session_id=s.id AND i.tenant_id=s.tenant_id AND i.user_id=auth.uid() AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now());
 IF allocation IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=s.tenant_id AND r.role::text='student') THEN RAISE EXCEPTION 'Active learner invitation required';END IF;
 END IF;
 RETURN jsonb_build_object('can_manage',manager,'allocation',allocation,'can_open',manager AND s.status IN ('scheduled','live') AND now() BETWEEN s.starts_at-interval '20 minutes' AND s.ends_at,
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('id',lab.id,'kind',lab.kind,'title',lab.title,'status',lab.status,'locked',lab.locked,
 'code',CASE WHEN lab.status='live' AND (manager OR unipathway_acl.linked_lab_joinable(lab.id,s.tenant_id)) THEN lab.join_code ELSE NULL END) ORDER BY lab.kind)
 FROM public.uni_lesson_labs l JOIN public.interactive_lab_sessions lab ON lab.id=l.lab_id AND lab.tenant_id=l.tenant_id AND lab.kind=l.kind WHERE l.lesson_id=s.id AND l.tenant_id=s.tenant_id),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.open_uni_lesson_lab(uuid,text,text),public.get_uni_lesson_labs(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.open_uni_lesson_lab(uuid,text,text),public.get_uni_lesson_labs(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.join_interactive_lab(p_code text, p_location text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_session public.interactive_lab_sessions; v_name text; v_tenant uuid := public.get_user_tenant_id(auth.uid());
BEGIN
  IF auth.uid() IS NULL OR v_tenant IS NULL THEN RAISE EXCEPTION 'Sign in with a centre account to join'; END IF;
  IF p_location IS NULL OR p_location NOT IN ('in_class','remote') THEN RAISE EXCEPTION 'Choose in class or remote'; END IF;
  SELECT * INTO v_session FROM public.interactive_lab_sessions s
   WHERE s.join_code = upper(btrim(p_code)) AND s.status = 'live' AND s.tenant_id = v_tenant;
  IF NOT FOUND OR NOT unipathway_acl.linked_lab_joinable(v_session.id,v_tenant) THEN RAISE EXCEPTION 'No authorised live lab session matches that code'; END IF;
  IF v_session.locked AND NOT EXISTS (SELECT 1 FROM public.interactive_lab_participants p WHERE p.session_id = v_session.id AND p.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Your teacher has closed joining for this session';
  END IF;
  SELECT coalesce(nullif(btrim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Student') INTO v_name
   FROM public.profiles pr WHERE pr.user_id = auth.uid() AND pr.tenant_id=v_tenant LIMIT 1;
  INSERT INTO public.interactive_lab_participants (session_id, tenant_id, user_id, display_name, location)
  VALUES (v_session.id, v_tenant, auth.uid(), left(coalesce(v_name, 'Student'), 120), p_location)
  ON CONFLICT (session_id, user_id) DO UPDATE SET location = EXCLUDED.location, last_seen = now();
  RETURN v_session.id;
END $$;

CREATE OR REPLACE FUNCTION public.touch_interactive_lab(p_session uuid, p_status text, p_hand boolean, p_activity text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_status NOT IN ('working','stuck','done') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  UPDATE public.interactive_lab_participants p
     SET status = p_status, hand_raised = coalesce(p_hand, false),
         current_activity = left(p_activity, 80), last_seen = now()
   WHERE p.session_id = p_session AND p.user_id = auth.uid() AND p.tenant_id=public.get_user_tenant_id(auth.uid()) AND unipathway_acl.linked_lab_joinable(p_session,p.tenant_id)
     AND EXISTS (SELECT 1 FROM public.interactive_lab_sessions s WHERE s.id = p.session_id AND s.status = 'live');
END $$;

-- Restrict teacher access to audio attached to linked lesson attempts.
CREATE FUNCTION unipathway_acl.linked_lab_audio_scope(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (
 split_part(p_path,'/',1)=auth.uid()::text OR NOT EXISTS(
 SELECT 1 FROM public.interactive_lab_attempts a JOIN public.uni_lesson_labs l ON l.lab_id=a.session_id
 WHERE a.audio_path=p_path AND NOT unipathway_acl.linked_lab_scope(a.session_id,a.tenant_id,a.user_id,true)
 ))
$$;
REVOKE ALL ON FUNCTION unipathway_acl.linked_lab_audio_scope(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_acl.linked_lab_audio_scope(text) TO authenticated;
CREATE POLICY lesson_lab_audio_boundary ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING(bucket_id<>'language-lab-recordings' OR unipathway_acl.linked_lab_audio_scope(name));
REVOKE ALL ON FUNCTION public.join_interactive_lab(text,text),public.touch_interactive_lab(uuid,text,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.join_interactive_lab(text,text),public.touch_interactive_lab(uuid,text,boolean,text) TO authenticated;

CREATE FUNCTION public.get_uni_lab_lesson(p_lab uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE l public.uni_lesson_labs;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required';END IF;
 SELECT * INTO l FROM public.uni_lesson_labs WHERE lab_id=p_lab;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF l.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) OR NOT public.uni_calendar_manage(l.lesson_id) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 RETURN l.lesson_id;
END $$;
REVOKE ALL ON FUNCTION public.get_uni_lab_lesson(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_uni_lab_lesson(uuid) TO authenticated;
-- Private, separately routed recruitment enquiries; no learner account or admissions write.
CREATE TABLE public.uni_staff_recruitment_enquiries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 candidate_name text NOT NULL CHECK(length(btrim(candidate_name)) BETWEEN 2 AND 200),
 email text NOT NULL CHECK(length(email) BETWEEN 3 AND 254),
 phone text CHECK(length(phone)<=35),
 message text NOT NULL CHECK(length(btrim(message)) BETWEEN 10 AND 5000),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_recruitment_queue_idx ON public.uni_staff_recruitment_enquiries(tenant_id,status,created_at DESC,id);
CREATE TABLE public.uni_staff_recruitment_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),enquiry_id uuid NOT NULL REFERENCES public.uni_staff_recruitment_enquiries(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor_id uuid NOT NULL,old_status text NOT NULL,new_status text NOT NULL,
 revision integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.uni_staff_recruitment_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_staff_recruitment_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_staff_recruitment_enquiries,public.uni_staff_recruitment_audit FROM PUBLIC,anon,authenticated,service_role;
GRANT INSERT,SELECT ON public.uni_staff_recruitment_enquiries TO service_role;
CREATE FUNCTION unipathway_acl.recruitment_manager(p_tenant uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT auth.uid() IS NOT NULL AND p_tenant IS NOT NULL AND p_tenant=public.get_user_tenant_id(auth.uid()) AND EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=p_tenant AND r.role::text IN ('centre_director','hr_officer'))
$fn$;
REVOKE ALL ON FUNCTION unipathway_acl.recruitment_manager(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.list_uni_staff_recruitment(p_status text DEFAULT 'all',p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid()); rows jsonb;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_status IS NULL OR p_status NOT IN ('all','new','contacted','closed') OR p_offset IS NULL OR p_offset<0 OR p_offset>10000 OR p_offset%50<>0 THEN RAISE EXCEPTION 'Invalid queue page';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT id,tenant_id,candidate_name,email,phone,message,status,revision,created_at,updated_at
 FROM public.uni_staff_recruitment_enquiries WHERE tenant_id=t AND (p_status='all' OR status=p_status)
 ORDER BY created_at DESC,id OFFSET p_offset LIMIT 51
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'status',p_status,'offset',p_offset,'rows',rows);
END $fn$;
CREATE FUNCTION public.review_uni_staff_recruitment(p_id uuid,p_revision integer,p_status text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());e public.uni_staff_recruitment_enquiries;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 SELECT * INTO e FROM public.uni_staff_recruitment_enquiries WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF e.id IS NULL OR p_revision IS NULL OR p_revision<>e.revision THEN RAISE EXCEPTION 'Recruitment record changed or unavailable' USING ERRCODE='40001';END IF;
 IF p_status IS NULL OR NOT (e.status='new' AND p_status IN ('contacted','closed') OR e.status='contacted' AND p_status='closed') THEN RAISE EXCEPTION 'Invalid recruitment transition';END IF;
 UPDATE public.uni_staff_recruitment_enquiries SET status=p_status,revision=e.revision+1,updated_at=now() WHERE id=e.id;
 INSERT INTO public.uni_staff_recruitment_audit(enquiry_id,tenant_id,actor_id,old_status,new_status,revision) VALUES(e.id,t,auth.uid(),e.status,p_status,e.revision+1);
 RETURN jsonb_build_object('id',e.id,'revision',e.revision+1,'status',p_status);
END $fn$;
REVOKE ALL ON FUNCTION public.list_uni_staff_recruitment(text,integer),public.review_uni_staff_recruitment(uuid,integer,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.list_uni_staff_recruitment(text,integer),public.review_uni_staff_recruitment(uuid,integer,text) TO authenticated;
-- Existing free-text enquiries remain valid with a NULL profile; no inferred data.
ALTER TABLE public.uni_staff_recruitment_enquiries ADD COLUMN candidate_profile jsonb;
ALTER TABLE public.uni_staff_recruitment_enquiries ADD CONSTRAINT recruitment_profile_shape CHECK(candidate_profile IS NULL OR coalesce(
 jsonb_typeof(candidate_profile)='object'
 AND candidate_profile ?& ARRAY['role','subject','location','mode','qualifications','experience_years','availability','maximum_level']
 AND candidate_profile - ARRAY['role','subject','location','mode','qualifications','experience_years','availability','maximum_level']='{}'::jsonb
 AND candidate_profile->>'role' IN ('tutor','coordinator','iqa')
 AND candidate_profile->>'subject' IN ('stem','ielts','accounting','business','technology')
 AND candidate_profile->>'mode' IN ('online','centre','both')
 AND (candidate_profile->>'role'='tutor' OR candidate_profile->>'mode'='centre')
 AND candidate_profile->>'maximum_level' IN ('school','language','certification','level3','level4','level5','level6','professional','unsure')
 AND jsonb_typeof(candidate_profile->'location')='string' AND length(btrim(candidate_profile->>'location')) BETWEEN 2 AND 100
 AND jsonb_typeof(candidate_profile->'qualifications')='string' AND length(btrim(candidate_profile->>'qualifications')) BETWEEN 3 AND 500
 AND jsonb_typeof(candidate_profile->'availability')='string' AND length(btrim(candidate_profile->>'availability')) BETWEEN 3 AND 400
 AND jsonb_typeof(candidate_profile->'experience_years')='number' AND candidate_profile->>'experience_years' ~ '^([0-9]|[1-5][0-9]|60)$',
 false));
CREATE OR REPLACE FUNCTION public.list_uni_staff_recruitment(p_status text DEFAULT 'all',p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid()); rows jsonb;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_status IS NULL OR p_status NOT IN ('all','new','contacted','closed') OR p_offset IS NULL OR p_offset<0 OR p_offset>10000 OR p_offset%50<>0 THEN RAISE EXCEPTION 'Invalid queue page';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT id,tenant_id,candidate_name,email,phone,message,candidate_profile,status,revision,created_at,updated_at
 FROM public.uni_staff_recruitment_enquiries WHERE tenant_id=t AND (p_status='all' OR status=p_status)
 ORDER BY created_at DESC,id OFFSET p_offset LIMIT 51
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'status',p_status,'offset',p_offset,'rows',rows);
END $fn$;

REVOKE ALL ON FUNCTION public.list_uni_staff_recruitment(text,integer) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.list_uni_staff_recruitment(text,integer) TO authenticated;
-- Independent human review of candidate evidence; no role assignment or employment decision.
CREATE TABLE public.uni_recruitment_evidence (
 enquiry_id uuid NOT NULL REFERENCES public.uni_staff_recruitment_enquiries(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 kind text NOT NULL CHECK(kind IN ('qualification','reference','experience')),
 state text NOT NULL CHECK(state IN ('recorded','confirmed','follow_up')),
 evidence_ref text NOT NULL CHECK(evidence_ref ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{5,99}$'),
 recorded_by uuid NOT NULL, reviewed_by uuid, revision integer NOT NULL CHECK(revision>=1),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(enquiry_id,kind),
 CHECK((state='recorded' AND reviewed_by IS NULL) OR (state IN ('confirmed','follow_up') AND reviewed_by IS NOT NULL AND reviewed_by<>recorded_by))
);
CREATE TABLE public.uni_recruitment_evidence_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 enquiry_id uuid NOT NULL REFERENCES public.uni_staff_recruitment_enquiries(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),kind text NOT NULL,revision integer NOT NULL,
 state text NOT NULL,evidence_ref text NOT NULL,actor_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(enquiry_id,kind,revision)
);
ALTER TABLE public.uni_recruitment_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_recruitment_evidence_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_recruitment_evidence,public.uni_recruitment_evidence_history FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.list_uni_recruitment_evidence(p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid()); rows jsonb;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>10000 OR p_offset%25<>0 THEN RAISE EXCEPTION 'Invalid page';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT e.id,e.tenant_id,e.candidate_name,e.created_at,e.revision AS enquiry_revision,
 coalesce((SELECT jsonb_agg(jsonb_build_object('kind',v.kind,'state',v.state,'evidence_ref',v.evidence_ref,'revision',v.revision,'recorded_by_me',v.recorded_by=auth.uid(),'updated_at',v.updated_at) ORDER BY v.kind)
 FROM public.uni_recruitment_evidence v WHERE v.enquiry_id=e.id AND v.tenant_id=t),'[]'::jsonb) checks
 FROM public.uni_staff_recruitment_enquiries e WHERE e.tenant_id=t AND e.status='contacted'
 ORDER BY e.created_at DESC,e.id OFFSET p_offset LIMIT 26
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'offset',p_offset,'rows',rows);
END $fn$;
CREATE FUNCTION public.save_uni_recruitment_evidence(p_id uuid,p_enquiry_revision integer,p_kind text,p_revision integer,p_action text,p_reference text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());e public.uni_staff_recruitment_enquiries;v public.uni_recruitment_evidence;next_revision integer;next_state text;ref text;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('qualification','reference','experience') OR p_action IS NULL OR p_action NOT IN ('record','confirm','follow_up') OR p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'Invalid evidence request';END IF;
 SELECT * INTO e FROM public.uni_staff_recruitment_enquiries WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF e.id IS NULL OR e.status<>'contacted' OR e.revision IS DISTINCT FROM p_enquiry_revision THEN RAISE EXCEPTION 'Contacted enquiry changed or unavailable' USING ERRCODE='40001';END IF;
 SELECT * INTO v FROM public.uni_recruitment_evidence WHERE enquiry_id=e.id AND tenant_id=t AND kind=p_kind FOR UPDATE;
 IF coalesce(v.revision,0)<>p_revision THEN RAISE EXCEPTION 'Evidence changed; refresh' USING ERRCODE='40001';END IF;
 next_revision:=p_revision+1;
 IF p_action='record' THEN
  IF p_reference IS NULL OR p_reference !~ '^[A-Za-z0-9][A-Za-z0-9._/-]{5,99}$' OR v.state='recorded' THEN RAISE EXCEPTION 'New evidence reference required; pending evidence must be reviewed first';END IF;
  ref:=p_reference;next_state:='recorded';
  INSERT INTO public.uni_recruitment_evidence(enquiry_id,tenant_id,kind,state,evidence_ref,recorded_by,revision)
   VALUES(e.id,t,p_kind,next_state,ref,auth.uid(),next_revision)
  ON CONFLICT(enquiry_id,kind) DO UPDATE SET state=EXCLUDED.state,evidence_ref=EXCLUDED.evidence_ref,recorded_by=EXCLUDED.recorded_by,reviewed_by=NULL,revision=EXCLUDED.revision,updated_at=now()
  WHERE public.uni_recruitment_evidence.tenant_id=t;
 ELSE
  IF v.enquiry_id IS NULL OR v.state<>'recorded' OR v.recorded_by=auth.uid() OR p_reference IS NOT NULL THEN RAISE EXCEPTION 'A separate reviewer must review the recorded evidence' USING ERRCODE='42501';END IF;
  ref:=v.evidence_ref;next_state:=CASE WHEN p_action='confirm' THEN 'confirmed' ELSE 'follow_up' END;
  UPDATE public.uni_recruitment_evidence SET state=next_state,reviewed_by=auth.uid(),revision=next_revision,updated_at=now() WHERE enquiry_id=e.id AND tenant_id=t AND kind=p_kind;
 END IF;
 INSERT INTO public.uni_recruitment_evidence_history(enquiry_id,tenant_id,kind,revision,state,evidence_ref,actor_id)
 VALUES(e.id,t,p_kind,next_revision,next_state,ref,auth.uid());
 RETURN jsonb_build_object('enquiry_id',e.id,'kind',p_kind,'revision',next_revision,'state',next_state);
END $fn$;
REVOKE ALL ON FUNCTION public.list_uni_recruitment_evidence(integer),public.save_uni_recruitment_evidence(uuid,integer,text,integer,text,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.list_uni_recruitment_evidence(integer),public.save_uni_recruitment_evidence(uuid,integer,text,integer,text,text) TO authenticated;
-- REVIEW ONLY: this is a forward specification, not an installed migration.
-- Reconcile with the managed Lovable migration workflow and verify backups,
-- institutional auth and exact tenant/phone ownership before installation.
-- No default activation; never replay this over existing objects.
do $preflight$
begin
 if to_regprocedure('public.unipathway_institutional_access()') is null
 or to_regclass('public.tenants') is null or to_regclass('public.profiles') is null
 or to_regclass('public.user_roles') is null
 then raise exception 'Institutional authentication and centre foundations must be installed first'; end if;
 if to_regnamespace('uni_whatsapp_inbox') is not null or to_regclass('public.uni_whatsapp_messages') is not null or to_regclass('public.uni_whatsapp_conversations') is not null
 then raise exception 'Existing WhatsApp storage requires manual reconciliation'; end if;
end $preflight$;
create schema uni_whatsapp_inbox;
revoke all on schema uni_whatsapp_inbox from public,anon,authenticated,service_role;
create table uni_whatsapp_inbox.gates(
 tenant_id uuid primary key references public.tenants(id),
 phone_number_id text not null check(phone_number_id ~ '^[0-9]{6,24}$'),
 enabled boolean not null default false
);
create table uni_whatsapp_inbox.events(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id),
 phone_number_id text not null check(phone_number_id ~ '^[0-9]{6,24}$'),
 provider_id text not null check(provider_id ~ '^wamid[.][A-Za-z0-9_=+/-]{1,220}$'),
 sender text not null check(sender ~ '^[0-9]{7,18}$'),
 sent_at timestamptz not null,received_at timestamptz not null default now(),
 kind text not null check(kind in ('text','opt_out')),
 body text not null check(char_length(body) between 1 and 2000),
 reviewed_at timestamptz, reviewed_by uuid,
 unique(tenant_id,phone_number_id,provider_id),
 check((reviewed_at is null)=(reviewed_by is null))
);
create index uni_whatsapp_inbox_recent on uni_whatsapp_inbox.events(tenant_id,received_at desc,id);
alter table uni_whatsapp_inbox.gates enable row level security;
alter table uni_whatsapp_inbox.events enable row level security;
revoke all on all tables in schema uni_whatsapp_inbox from public,anon,authenticated,service_role;
-- Service role may invoke only the ingestion and retention routines; no raw
-- browser table access. Gate configuration is a separate administrator action.
create function public.ingest_uni_whatsapp_events(p_tenant uuid,p_phone text,p_events jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare e jsonb; n integer:=0; changed integer; stamp timestamptz;
begin
 if not exists(select 1 from uni_whatsapp_inbox.gates g join public.tenants t on t.id=g.tenant_id
 where g.tenant_id=p_tenant and g.enabled and g.phone_number_id=p_phone and t.slug='unipathway' and t.status::text='active')
 then raise exception 'Inbox unavailable' using errcode='42501'; end if;
 if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>100 then raise exception 'Invalid events';end if;
 for e in select value from jsonb_array_elements(p_events) loop
  if jsonb_typeof(e) is distinct from 'object' then raise exception 'Invalid event';end if;
  if (select count(*) from jsonb_object_keys(e))<>5 or not (e ?& array['provider_id','sender','sent_at','kind','body'])
    or jsonb_typeof(e->'provider_id') is distinct from 'string' or jsonb_typeof(e->'sender') is distinct from 'string'
    or jsonb_typeof(e->'sent_at') is distinct from 'string' or jsonb_typeof(e->'kind') is distinct from 'string' or jsonb_typeof(e->'body') is distinct from 'string'
    or e->>'provider_id' !~ '^wamid[.][A-Za-z0-9_=+/-]{1,220}$' or e->>'sender' !~ '^[0-9]{7,18}$'
    or e->>'kind' not in ('text','opt_out') or char_length(e->>'body') not between 1 and 2000
    or e->>'sent_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,3})?Z$'
  then raise exception 'Invalid event';end if;
  stamp:=(e->>'sent_at')::timestamptz;
  if stamp<now()-interval '7 days' or stamp>now()+interval '5 minutes' then raise exception 'Invalid event time';end if;
  insert into uni_whatsapp_inbox.events(tenant_id,phone_number_id,provider_id,sender,sent_at,kind,body)
  values(p_tenant,p_phone,e->>'provider_id',e->>'sender',stamp,e->>'kind',case when e->>'kind'='opt_out' then 'Contact opt-out requested.' else e->>'body' end)
  on conflict(tenant_id,phone_number_id,provider_id) do nothing;
  get diagnostics changed=row_count;n:=n+changed;
 end loop;
 return n;
end $$;
revoke all on function public.ingest_uni_whatsapp_events(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ingest_uni_whatsapp_events(uuid,text,jsonb) to service_role;
create function uni_whatsapp_inbox.staff(p_tenant uuid,p_role text)
returns uuid language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or p_role not in ('centre_director','admissions_admin')
 or public.unipathway_institutional_access() is distinct from true
 or not exists(select 1 from public.profiles p where p.user_id=actor and p.tenant_id=p_tenant)
 or not exists(select 1 from public.user_roles r where r.user_id=actor and r.tenant_id=p_tenant and r.role::text=p_role)
 or not exists(select 1 from public.tenants t where t.id=p_tenant and t.slug='unipathway' and t.status::text='active')
 then raise exception 'Verified admissions membership required' using errcode='42501';end if;
 return actor;
end $$;
revoke all on function uni_whatsapp_inbox.staff(uuid,text) from public,anon,authenticated,service_role;
create function public.get_uni_whatsapp_inbox(p_tenant uuid,p_role text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=uni_whatsapp_inbox.staff(p_tenant,p_role);
declare enabled boolean:=exists(select 1 from uni_whatsapp_inbox.gates g where g.tenant_id=p_tenant and g.enabled);
begin
 if not enabled then return jsonb_build_object('tenant',p_tenant,'actor',actor,'role',p_role,'enabled',false,'items','[]'::jsonb);end if;
 return jsonb_build_object('tenant',p_tenant,'actor',actor,'role',p_role,'enabled',true,'items',coalesce((
 select jsonb_agg(to_jsonb(r) order by r.received_at desc,r.id) from (
 select e.id, '••••'||right(e.sender,4) as sender_suffix, e.kind,e.body,e.received_at,e.reviewed_at
 from uni_whatsapp_inbox.events e join uni_whatsapp_inbox.gates g on g.tenant_id=e.tenant_id and g.phone_number_id=e.phone_number_id and g.enabled
 where e.tenant_id=p_tenant and e.received_at>=now()-interval '14 days'
 order by e.received_at desc,e.id limit 51
 )r),'[]'::jsonb));
end $$;
revoke all on function public.get_uni_whatsapp_inbox(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.get_uni_whatsapp_inbox(uuid,text) to authenticated;
create function public.review_uni_whatsapp_event(p_tenant uuid,p_role text,p_event uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=uni_whatsapp_inbox.staff(p_tenant,p_role);receipt uuid;
begin
 update uni_whatsapp_inbox.events e set reviewed_at=now(),reviewed_by=actor
 where e.tenant_id=p_tenant and e.id=p_event and e.reviewed_at is null
 and e.received_at>=now()-interval '14 days' and exists(select 1 from uni_whatsapp_inbox.gates g where g.tenant_id=e.tenant_id and g.phone_number_id=e.phone_number_id and g.enabled)
 returning e.id into receipt;
 if receipt is null then raise exception 'Refresh inbox before reviewing';end if;
 return receipt;
end $$;
revoke all on function public.review_uni_whatsapp_event(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.review_uni_whatsapp_event(uuid,text,uuid) to authenticated;
-- Must be scheduled and independently monitored before enabling ingress.
create function public.purge_uni_whatsapp_events()
returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin delete from uni_whatsapp_inbox.events where received_at<now()-interval '14 days';get diagnostics n=row_count;return n;end $$;
revoke all on function public.purge_uni_whatsapp_events() from public,anon,authenticated,service_role;
grant execute on function public.purge_uni_whatsapp_events() to service_role;
-- REVIEW ONLY: managed forward candidate, after institutional identity/overlay.
-- Existing forum records are preserved, quarantined pending review. No gate seeded.
-- No member directory, private messages, attachments, external delivery or public posts.
DO $require$ BEGIN
 IF to_regprocedure('unipathway_identity.session_approved()') IS NULL OR
    to_regclass('public.forum_threads') IS NULL OR to_regclass('public.forum_replies') IS NULL OR
    to_regclass('public.student_enrolments') IS NULL THEN
   RAISE EXCEPTION 'Institutional identity and existing forum foundation required';
 END IF;
END $require$;
CREATE SCHEMA unipathway_community;
REVOKE ALL ON SCHEMA unipathway_community FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA unipathway_community TO authenticated;
CREATE TABLE unipathway_community.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id), enabled boolean NOT NULL DEFAULT false,
 approval_reference text NOT NULL CHECK(length(btrim(approval_reference)) BETWEEN 20 AND 500)
);
CREATE TABLE unipathway_community.moderation(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 module_id uuid NOT NULL REFERENCES public.modules(id), target_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN ('approve_thread','reject_thread','approve_reply','reject_reply','pin','unpin','lock','unlock','solution','unsolution')),
 actor_id uuid NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE unipathway_community.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_community.moderation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_community FROM PUBLIC,anon,authenticated;
ALTER TABLE public.forum_threads ADD COLUMN moderation_status text NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('pending','approved','rejected'));
ALTER TABLE public.forum_replies ADD COLUMN moderation_status text NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('pending','approved','rejected'));
-- Old public API cannot bypass the mediated operations even if grants are restored.
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY community_direct_access_closed ON public.forum_threads AS RESTRICTIVE FOR ALL TO anon,authenticated USING(false) WITH CHECK(false);
CREATE POLICY community_direct_access_closed ON public.forum_replies AS RESTRICTIVE FOR ALL TO anon,authenticated USING(false) WITH CHECK(false);
REVOKE ALL ON public.forum_threads,public.forum_replies FROM PUBLIC,anon,authenticated;
DO $columns$ DECLARE c record; BEGIN
 FOR c IN SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('forum_threads','forum_replies') LOOP
  EXECUTE format('REVOKE ALL (%I) ON public.%I FROM PUBLIC,anon,authenticated',c.column_name,c.table_name);
 END LOOP;
END $columns$;
-- Existing reply counter function uses a legacy unqualified table name.
-- Retain trigger semantics, but bind the table and restrict direct execution.
CREATE OR REPLACE FUNCTION public.update_thread_reply_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $counter$
BEGIN
 IF TG_OP='INSERT' THEN UPDATE public.forum_threads SET reply_count=coalesce(reply_count,0)+1,last_activity_at=now() WHERE id=NEW.thread_id;
 ELSIF TG_OP='DELETE' THEN UPDATE public.forum_threads SET reply_count=greatest(0,coalesce(reply_count,0)-1) WHERE id=OLD.thread_id; END IF;
 RETURN coalesce(NEW,OLD);
END $counter$;
REVOKE ALL ON FUNCTION public.update_thread_reply_count() FROM PUBLIC,anon,authenticated;
CREATE INDEX community_thread_scope ON public.forum_threads(tenant_id,module_id,moderation_status,created_at DESC,id);
CREATE INDEX community_reply_scope ON public.forum_replies(thread_id,moderation_status,created_at,id);
-- Role is an explicitly requested verified membership, never a user metadata claim.
CREATE FUNCTION unipathway_community.actor(t uuid,r text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(auth.uid() IS NOT NULL AND t=public.get_user_tenant_id(auth.uid())
 AND unipathway_identity.session_approved() IS TRUE AND r IN ('student','lecturer','centre_director','programme_leader')
 AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=auth.uid() AND u.tenant_id=t AND u.role::text=r),false)
$$;
CREATE FUNCTION unipathway_community.module_allowed(t uuid,r text,m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT unipathway_community.actor(t,r) AND EXISTS(
 SELECT 1 FROM public.modules x JOIN public.programmes p ON p.id=x.programme_id AND p.tenant_id=x.tenant_id
 WHERE x.id=m AND x.tenant_id=t AND x.status::text='active' AND p.status::text='active'
 AND (r IN ('centre_director','programme_leader') OR (r='lecturer' AND x.lecturer_id=auth.uid())
 OR (r='student' AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=auth.uid() AND e.tenant_id=t AND e.programme_id=p.id AND e.status::text='active'))))
$$;
CREATE FUNCTION unipathway_community.read_space(t uuid,r text,m uuid DEFAULT NULL,thread uuid DEFAULT NULL) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE enabled boolean; staff boolean; spaces jsonb; topics jsonb:='[]'::jsonb; selected jsonb:=NULL; comments jsonb:='[]'::jsonb;
BEGIN
 IF NOT unipathway_community.actor(t,r) THEN RAISE EXCEPTION 'Verified institutional role required' USING ERRCODE='42501'; END IF;
 staff:=r<>'student';
 enabled:=EXISTS(SELECT 1 FROM unipathway_community.gates g WHERE g.tenant_id=t AND g.enabled);
 IF m IS NOT NULL AND NOT unipathway_community.module_allowed(t,r,m) THEN RAISE EXCEPTION 'Module access required' USING ERRCODE='42501'; END IF;
 IF thread IS NOT NULL AND m IS NULL THEN RAISE EXCEPTION 'Select a module first'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.title,q.id),'[]'::jsonb) INTO spaces FROM
 (SELECT x.id,x.title,x.code FROM public.modules x WHERE x.tenant_id=t AND unipathway_community.module_allowed(t,r,x.id) ORDER BY x.title,x.id LIMIT 200) q;
 IF enabled AND m IS NOT NULL THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.is_pinned DESC,q.created_at DESC,q.id),'[]'::jsonb) INTO topics FROM
  (SELECT f.id,f.title,f.content,f.created_at,coalesce(f.is_pinned,false) AS is_pinned,coalesce(f.is_locked,false) AS is_locked,f.moderation_status,(f.author_id=auth.uid()) AS mine,
   (SELECT count(*)::int FROM public.forum_replies c WHERE c.thread_id=f.id AND (c.moderation_status='approved' OR c.author_id=auth.uid() OR staff)) AS reply_count
   FROM public.forum_threads f WHERE f.tenant_id=t AND f.module_id=m AND (f.moderation_status='approved' OR f.author_id=auth.uid() OR staff)
   ORDER BY coalesce(f.is_pinned,false) DESC,f.created_at DESC,f.id LIMIT 50) q;
  IF thread IS NOT NULL THEN
   SELECT to_jsonb(q) INTO selected FROM (SELECT f.id,f.title,f.content,f.created_at,coalesce(f.is_pinned,false) AS is_pinned,coalesce(f.is_locked,false) AS is_locked,f.moderation_status,(f.author_id=auth.uid()) AS mine,
    (SELECT count(*)::int FROM public.forum_replies c WHERE c.thread_id=f.id AND (c.moderation_status='approved' OR c.author_id=auth.uid() OR staff)) AS reply_count
    FROM public.forum_threads f WHERE f.id=thread AND f.tenant_id=t AND f.module_id=m AND (f.moderation_status='approved' OR f.author_id=auth.uid() OR staff)) q;
   IF selected IS NULL THEN RAISE EXCEPTION 'Topic unavailable' USING ERRCODE='42501'; END IF;
   SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at,q.id),'[]'::jsonb) INTO comments FROM
   (SELECT c.id,c.thread_id,c.content,c.created_at,c.moderation_status,(c.author_id=auth.uid()) AS mine,coalesce(c.is_solution,false) AS is_solution
    FROM public.forum_replies c WHERE c.thread_id=thread AND (c.moderation_status='approved' OR c.author_id=auth.uid() OR staff)
    ORDER BY c.created_at,c.id LIMIT 100) q;
  END IF;
 END IF;
 RETURN jsonb_build_object('contract','uni-community.v1','tenant_id',t,'actor_id',auth.uid(),'role',r,'module_id',m,'thread_id',thread,
 'enabled',enabled,'can_moderate',enabled AND staff,'spaces',spaces,'topics',topics,'selected',selected,'replies',comments);
END $$;
CREATE FUNCTION unipathway_community.act(t uuid,r text,m uuid,op text,target uuid,request_id uuid,title text,body text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE topic public.forum_threads; comment public.forum_replies; changed boolean:=false; status text; result_id uuid; staff boolean; subject text:=btrim(coalesce(title,'')); message text:=btrim(coalesce(body,''));
BEGIN
 IF NOT unipathway_community.module_allowed(t,r,m) THEN RAISE EXCEPTION 'Module access required' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM unipathway_community.gates g WHERE g.tenant_id=t AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Community release disabled' USING ERRCODE='42501'; END IF;
 staff:=r<>'student';
 IF op='post' THEN
  IF request_id IS NULL OR target IS NOT NULL OR length(subject) NOT BETWEEN 3 AND 160 OR length(message) NOT BETWEEN 3 AND 4000 THEN RAISE EXCEPTION 'Invalid topic draft'; END IF;
  INSERT INTO public.forum_threads(id,tenant_id,module_id,title,content,author_id,author_name,moderation_status,is_pinned,is_locked)
   VALUES(request_id,t,m,subject,message,auth.uid(),CASE WHEN staff THEN 'Teaching team' ELSE 'Learner' END,'pending',false,false) ON CONFLICT(id) DO NOTHING;
  SELECT * INTO topic FROM public.forum_threads f WHERE f.id=request_id AND f.tenant_id=t AND f.module_id=m AND f.author_id=auth.uid() AND f.title=subject AND f.content=message;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request reference conflict' USING ERRCODE='42501'; END IF;
  result_id:=topic.id;status:=topic.moderation_status;
 ELSIF op='reply' THEN
  IF request_id IS NULL OR target IS NULL OR length(message) NOT BETWEEN 3 AND 4000 OR subject<>'' THEN RAISE EXCEPTION 'Invalid reply draft'; END IF;
  SELECT * INTO topic FROM public.forum_threads f WHERE f.id=target AND f.tenant_id=t AND f.module_id=m FOR UPDATE;
  IF NOT FOUND OR topic.moderation_status<>'approved' OR coalesce(topic.is_locked,false) THEN RAISE EXCEPTION 'Topic is not accepting replies' USING ERRCODE='42501'; END IF;
  INSERT INTO public.forum_replies(id,thread_id,author_id,author_name,content,moderation_status,is_solution)
   VALUES(request_id,topic.id,auth.uid(),CASE WHEN staff THEN 'Teaching team' ELSE 'Learner' END,message,'pending',false) ON CONFLICT(id) DO NOTHING;
  SELECT * INTO comment FROM public.forum_replies c WHERE c.id=request_id AND c.thread_id=topic.id AND c.author_id=auth.uid() AND c.content=message;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request reference conflict' USING ERRCODE='42501'; END IF;
  result_id:=comment.id;status:=comment.moderation_status;
 ELSE
  IF NOT staff OR target IS NULL OR request_id IS NOT NULL OR subject<>'' OR message<>'' OR op NOT IN ('approve_thread','reject_thread','approve_reply','reject_reply','pin','unpin','lock','unlock','solution','unsolution') THEN RAISE EXCEPTION 'Assigned moderator required' USING ERRCODE='42501'; END IF;
  IF op IN ('approve_reply','reject_reply','solution','unsolution') THEN
   SELECT f.* INTO topic FROM public.forum_threads f JOIN public.forum_replies c ON c.thread_id=f.id WHERE c.id=target AND f.tenant_id=t AND f.module_id=m FOR UPDATE OF f;
   IF NOT FOUND OR topic.moderation_status<>'approved' THEN RAISE EXCEPTION 'Topic unavailable' USING ERRCODE='42501'; END IF;
   SELECT * INTO comment FROM public.forum_replies c WHERE c.id=target AND c.thread_id=topic.id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Reply unavailable' USING ERRCODE='42501'; END IF;
   IF op IN ('approve_reply','reject_reply') THEN
    status:=CASE WHEN op='approve_reply' THEN 'approved' ELSE 'rejected' END;
    IF status='approved' AND comment.author_id=auth.uid() THEN RAISE EXCEPTION 'Independent staff review required' USING ERRCODE='42501'; END IF;
    -- Approval is from pending only. Rejection may withdraw approved content.
    IF comment.moderation_status=status THEN changed:=false;
    ELSIF comment.moderation_status='pending' OR (status='rejected' AND comment.moderation_status='approved') THEN
     UPDATE public.forum_replies SET moderation_status=status,is_solution=CASE WHEN status='rejected' THEN false ELSE is_solution END WHERE id=target;changed:=true;
    ELSE RAISE EXCEPTION 'Moderation decision changed'; END IF;
   ELSE
    IF comment.moderation_status<>'approved' THEN RAISE EXCEPTION 'Approve reply before marking a solution'; END IF;
    UPDATE public.forum_replies SET is_solution=(op='solution') WHERE id=target AND is_solution IS DISTINCT FROM (op='solution');changed:=FOUND;status:='approved';
   END IF;
  ELSE
   SELECT * INTO topic FROM public.forum_threads f WHERE f.id=target AND f.tenant_id=t AND f.module_id=m FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Topic unavailable' USING ERRCODE='42501'; END IF;
   IF op IN ('approve_thread','reject_thread') THEN
    status:=CASE WHEN op='approve_thread' THEN 'approved' ELSE 'rejected' END;
    IF status='approved' AND topic.author_id=auth.uid() THEN RAISE EXCEPTION 'Independent staff review required' USING ERRCODE='42501'; END IF;
    IF topic.moderation_status=status THEN changed:=false;
    ELSIF topic.moderation_status='pending' OR (status='rejected' AND topic.moderation_status='approved') THEN
     UPDATE public.forum_threads SET moderation_status=status WHERE id=target;changed:=true;
    ELSE RAISE EXCEPTION 'Moderation decision changed'; END IF;
   ELSE
    IF topic.moderation_status<>'approved' THEN RAISE EXCEPTION 'Approve topic first'; END IF;
    IF op IN ('pin','unpin') THEN UPDATE public.forum_threads SET is_pinned=(op='pin') WHERE id=target AND is_pinned IS DISTINCT FROM (op='pin');
    ELSE UPDATE public.forum_threads SET is_locked=(op='lock') WHERE id=target AND is_locked IS DISTINCT FROM (op='lock'); END IF;
    changed:=FOUND;status:='approved';
   END IF;
  END IF;
  IF changed THEN INSERT INTO unipathway_community.moderation(tenant_id,module_id,target_id,action,actor_id) VALUES(t,m,target,op,auth.uid()); END IF;
  result_id:=target;
 END IF;
 RETURN jsonb_build_object('contract','uni-community-action.v1','tenant_id',t,'actor_id',auth.uid(),'module_id',m,'action',op,'id',result_id,'moderation_status',status);
END $$;
CREATE FUNCTION public.get_uni_community_space(t uuid,r text,m uuid DEFAULT NULL,thread uuid DEFAULT NULL) RETURNS jsonb
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT unipathway_community.read_space(t,r,m,thread) $$;
CREATE FUNCTION public.act_uni_community_space(t uuid,r text,m uuid,op text,target uuid,request_id uuid,title text,body text) RETURNS jsonb
 LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT unipathway_community.act(t,r,m,op,target,request_id,title,body) $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_community FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_community.read_space(uuid,text,uuid,uuid),unipathway_community.act(uuid,text,uuid,text,uuid,uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_uni_community_space(uuid,text,uuid,uuid),public.act_uni_community_space(uuid,text,uuid,text,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_uni_community_space(uuid,text,uuid,uuid),public.act_uni_community_space(uuid,text,uuid,text,uuid,uuid,text,text) TO authenticated;
-- UniPathway Phase D1: isolated FORWARD PATCH, NOT yet a production migration.
-- Do not replay all 200+ repository migrations against the hosted Lovable database.
-- Apply ONLY to a separately approved UniPathway staging DB first. No Dishbee access.
-- Creating this file changes source code only: no SQL is executed remotely.

CREATE TABLE public.unipathway_course_specifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL,
 board_key text NOT NULL CHECK (board_key IN (
  'othm','qualifi','athe','iab','pearson-btec','pearson-edexcel',
  'cambridge','fbise','bise-rawalpindi','bise-lahore','bise-other','aku-eb','navttc'
 )),
 qualification_title text NOT NULL CHECK (length(btrim(qualification_title)) BETWEEN 5 AND 180),
 qualification_code text NOT NULL CHECK (length(btrim(qualification_code)) BETWEEN 2 AND 100),
 subject text NOT NULL CHECK (length(btrim(subject)) BETWEEN 2 AND 160),
 syllabus_code text NOT NULL CHECK (length(btrim(syllabus_code)) BETWEEN 2 AND 100),
 specification_version text NOT NULL CHECK (length(btrim(specification_version)) BETWEEN 2 AND 100),
 exam_session text NOT NULL CHECK (length(btrim(exam_session)) BETWEEN 2 AND 120),
 specification_source_url text NOT NULL CHECK (
  length(specification_source_url) BETWEEN 12 AND 1000
  AND specification_source_url ~ '^https://[^[:space:]]+$'
 ),
 module_id uuid REFERENCES public.modules(id),
 authorisation_status text NOT NULL DEFAULT 'unverified'
  CHECK (authorisation_status = 'unverified'),
 review_status text NOT NULL DEFAULT 'draft'
  CHECK (review_status IN ('draft','reviewed','withdrawn')),
 created_by uuid NOT NULL,
 reviewed_by uuid,
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (review_status <> 'reviewed' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
 UNIQUE (tenant_id,board_key,qualification_code,subject,syllabus_code,specification_version,exam_session)
);
CREATE INDEX course_spec_centre_module_idx
 ON public.unipathway_course_specifications(tenant_id,module_id,review_status);
ALTER TABLE public.unipathway_course_specifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_course_specifications FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.unipathway_course_specifications TO authenticated;

CREATE TABLE public.unipathway_material_rights (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL,
 module_id uuid NOT NULL REFERENCES public.modules(id),
 material_id uuid NOT NULL REFERENCES public.unipathway_module_materials(id),
 specification_id uuid NOT NULL REFERENCES public.unipathway_course_specifications(id),
 rights_basis text NOT NULL CHECK (rights_basis IN ('original_work','licensed_redistribution','official_link_only')),
 rights_holder text NOT NULL CHECK (length(btrim(rights_holder)) BETWEEN 3 AND 180),
 evidence_reference text NOT NULL CHECK (length(btrim(evidence_reference)) BETWEEN 8 AND 500),
 distribution_scope text NOT NULL DEFAULT 'enrolled_module_only'
  CHECK (distribution_scope='enrolled_module_only'),
 expires_at timestamptz,
 review_status text NOT NULL DEFAULT 'pending'
  CHECK (review_status IN ('pending','approved','withdrawn')),
 created_by uuid NOT NULL,
 reviewed_by uuid,
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (review_status <> 'approved' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
 CHECK (review_status <> 'approved' OR rights_basis <> 'official_link_only'),
 CHECK (review_status <> 'approved' OR expires_at IS NULL OR expires_at > created_at),
 CHECK (rights_basis <> 'licensed_redistribution' OR expires_at IS NOT NULL)
);
CREATE UNIQUE INDEX course_active_rights_one_per_material
 ON public.unipathway_material_rights(material_id)
 WHERE review_status IN ('pending','approved');
CREATE INDEX course_rights_centre_review_idx
 ON public.unipathway_material_rights(tenant_id,review_status,material_id);
ALTER TABLE public.unipathway_material_rights ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_material_rights FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.unipathway_material_rights TO authenticated;

-- Static verified centre role, never editable user_metadata or a client-supplied role.
CREATE FUNCTION unipathway_acl.course_registry_manager(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $fn$
 SELECT auth.uid() IS NOT NULL
  AND p_tenant = public.get_user_tenant_id(auth.uid())
  AND (
   public.has_role(auth.uid(),'centre_director'::public.app_role)
   OR public.has_role(auth.uid(),'programme_leader'::public.app_role)
   OR public.has_role(auth.uid(),'superadmin'::public.app_role)
  )
$fn$;

CREATE FUNCTION unipathway_acl.course_spec_module_valid(p_tenant uuid,p_module uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $fn$
 SELECT p_module IS NULL OR EXISTS (
  SELECT 1 FROM public.modules m WHERE m.id=p_module AND m.tenant_id=p_tenant
 )
$fn$;

CREATE POLICY "registry centre leaders or assigned lecturer read"
 ON public.unipathway_course_specifications
 FOR SELECT TO authenticated
 USING (
  tenant_id = public.get_user_tenant_id(auth.uid()) AND (
   unipathway_acl.course_registry_manager(tenant_id)
   OR (module_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.modules m
     WHERE m.id=unipathway_course_specifications.module_id AND m.tenant_id=unipathway_course_specifications.tenant_id AND m.lecturer_id=auth.uid()
   ))
  )
 );
CREATE POLICY "registry centre leaders create unverified drafts only"
 ON public.unipathway_course_specifications
 FOR INSERT TO authenticated
 WITH CHECK (
  unipathway_acl.course_registry_manager(tenant_id)
  AND created_by=auth.uid() AND review_status='draft'
  AND authorisation_status='unverified' AND reviewed_by IS NULL
  AND reviewed_at IS NULL
  AND unipathway_acl.course_spec_module_valid(tenant_id,module_id)
 );

CREATE POLICY "rights approved reviewers and assigned lecturers read"
 ON public.unipathway_material_rights
 FOR SELECT TO authenticated
 USING (
  tenant_id=public.get_user_tenant_id(auth.uid())
  AND (unipathway_acl.course_registry_manager(tenant_id)
       OR public.can_manage_unipathway_module(module_id))
 );
CREATE POLICY "rights allocated teachers propose evidence only"
 ON public.unipathway_material_rights
 FOR INSERT TO authenticated
 WITH CHECK (
  created_by=auth.uid() AND review_status='pending'
  AND reviewed_by IS NULL AND reviewed_at IS NULL
  AND tenant_id=public.get_user_tenant_id(auth.uid())
  AND public.can_manage_unipathway_module(module_id)
  AND EXISTS(
   SELECT 1 FROM public.unipathway_module_materials m
   JOIN public.unipathway_course_specifications s
     ON s.id=specification_id
   WHERE m.id=unipathway_material_rights.material_id
    AND m.tenant_id=unipathway_material_rights.tenant_id AND m.module_id=unipathway_material_rights.module_id
    AND m.publication_status='draft'
    AND s.tenant_id=unipathway_material_rights.tenant_id AND s.module_id=m.module_id
  )
 );

-- Rights validation is a single scoped query: expiry, specification and module must all agree.
CREATE FUNCTION unipathway_acl.course_rights_active(p_material uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $fn$
 SELECT EXISTS(
  SELECT 1 FROM public.unipathway_material_rights r
   JOIN public.unipathway_course_specifications s ON s.id=r.specification_id
   JOIN public.unipathway_module_materials m ON m.id=r.material_id
  WHERE r.material_id=p_material
   AND auth.uid() IS NOT NULL
   AND m.tenant_id=public.get_user_tenant_id(auth.uid())
   AND r.review_status='approved'
   AND r.rights_basis IN ('original_work','licensed_redistribution')
   AND (r.expires_at IS NULL OR r.expires_at>now())
   AND s.review_status='reviewed'
   AND s.tenant_id=r.tenant_id AND s.module_id=r.module_id
   AND m.tenant_id=r.tenant_id AND m.module_id=r.module_id
 )
$fn$;

CREATE FUNCTION unipathway_acl.guard_course_material_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $fn$
BEGIN
 IF NEW.publication_status='published' AND NOT unipathway_acl.course_rights_active(NEW.id)
 THEN RAISE EXCEPTION 'Approved current rights and reviewed specification required before publishing material'
  USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END
$fn$;
CREATE TRIGGER unipathway_course_material_publish_guard
 BEFORE INSERT OR UPDATE ON public.unipathway_module_materials
 FOR EACH ROW EXECUTE FUNCTION unipathway_acl.guard_course_material_publication();

-- RLS protects existing published materials even after rights expiry/withdrawal.
-- This restrictive policy is combined with (not a substitute for) existing module RLS.
CREATE POLICY "course current-rights material read boundary"
 ON public.unipathway_module_materials AS RESTRICTIVE
 FOR SELECT TO authenticated USING (
  publication_status <> 'published'
  OR public.can_manage_unipathway_module(module_id)
  OR unipathway_acl.course_rights_active(id)
 );
-- Signed Storage URLs are separately scoped. No new public bucket is created.
CREATE POLICY "course current-rights private file boundary"
 ON storage.objects AS RESTRICTIVE
 FOR SELECT TO authenticated USING (
  bucket_id <> 'unipathway-module-materials'
  OR EXISTS(
   SELECT 1 FROM public.unipathway_module_materials m
    WHERE m.object_path=name
      AND (
       public.can_manage_unipathway_module(m.module_id)
       OR (m.publication_status='published' AND unipathway_acl.course_rights_active(m.id))
      )
  )
 );

-- Read/approve draft syllabus SOURCE, not the centre's external award status.
CREATE FUNCTION public.review_unipathway_course_specification(p_spec uuid,p_decision text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $fn$
DECLARE v public.unipathway_course_specifications%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR p_decision NOT IN ('reviewed','withdrawn')
 THEN RAISE EXCEPTION 'Invalid review request' USING ERRCODE='42501';END IF;
 SELECT * INTO v FROM public.unipathway_course_specifications WHERE id=p_spec FOR UPDATE;
 IF NOT FOUND OR NOT unipathway_acl.course_registry_manager(v.tenant_id)
 THEN RAISE EXCEPTION 'Academic management access required' USING ERRCODE='42501';END IF;
 IF p_decision='reviewed' AND (v.review_status<>'draft' OR v.created_by=auth.uid())
 THEN RAISE EXCEPTION 'A separate authorised reviewer must review a draft specification' USING ERRCODE='42501';END IF;
 IF p_decision='withdrawn' AND v.review_status NOT IN ('draft','reviewed')
 THEN RAISE EXCEPTION 'Specification already withdrawn' USING ERRCODE='42501';END IF;
 UPDATE public.unipathway_course_specifications SET
  review_status=p_decision,reviewed_by=auth.uid(),reviewed_at=now()
 WHERE id=v.id;
 -- No external centre authorisation or exam registration is inferred.
END
$fn$;

CREATE FUNCTION public.review_unipathway_material_rights(p_right uuid,p_decision text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $fn$
DECLARE r public.unipathway_material_rights%ROWTYPE;
DECLARE s public.unipathway_course_specifications%ROWTYPE;
DECLARE m public.unipathway_module_materials%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR p_decision NOT IN ('approved','withdrawn')
 THEN RAISE EXCEPTION 'Invalid rights decision' USING ERRCODE='42501';END IF;
 SELECT * INTO r FROM public.unipathway_material_rights WHERE id=p_right FOR UPDATE;
 IF NOT FOUND OR NOT unipathway_acl.course_registry_manager(r.tenant_id)
 THEN RAISE EXCEPTION 'Independent centre management review required' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM public.unipathway_course_specifications WHERE id=r.specification_id;
 SELECT * INTO m FROM public.unipathway_module_materials WHERE id=r.material_id FOR UPDATE;
 IF NOT FOUND OR s.id IS NULL OR s.tenant_id IS DISTINCT FROM r.tenant_id OR s.module_id IS DISTINCT FROM r.module_id
 OR m.tenant_id IS DISTINCT FROM r.tenant_id OR m.module_id IS DISTINCT FROM r.module_id
 THEN RAISE EXCEPTION 'Rights evidence does not match an authorised source and module' USING ERRCODE='42501';END IF;
 IF p_decision='approved' AND (
  r.review_status<>'pending' OR r.created_by=auth.uid()
  OR s.review_status<>'reviewed' OR m.publication_status<>'draft'
  OR r.rights_basis='official_link_only'
  OR (r.expires_at IS NOT NULL AND r.expires_at<=now())
 ) THEN RAISE EXCEPTION 'A separate manager must verify current redistributable rights' USING ERRCODE='42501';END IF;
 IF p_decision='withdrawn' AND r.review_status='withdrawn'
 THEN RAISE EXCEPTION 'Rights already withdrawn' USING ERRCODE='42501';END IF;
 UPDATE public.unipathway_material_rights SET review_status=p_decision,
  reviewed_by=auth.uid(),reviewed_at=now() WHERE id=r.id;
END
$fn$;

REVOKE ALL ON FUNCTION unipathway_acl.course_registry_manager(uuid),
 unipathway_acl.course_spec_module_valid(uuid,uuid),
 unipathway_acl.course_rights_active(uuid),
 unipathway_acl.guard_course_material_publication() FROM PUBLIC;
GRANT USAGE ON SCHEMA unipathway_acl TO authenticated;
GRANT EXECUTE ON FUNCTION unipathway_acl.course_registry_manager(uuid),
 unipathway_acl.course_spec_module_valid(uuid,uuid),
 unipathway_acl.course_rights_active(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.review_unipathway_course_specification(uuid,text),
 public.review_unipathway_material_rights(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_unipathway_course_specification(uuid,text),
 public.review_unipathway_material_rights(uuid,text) TO authenticated;
