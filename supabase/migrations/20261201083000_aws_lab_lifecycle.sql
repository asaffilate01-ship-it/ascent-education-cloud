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
