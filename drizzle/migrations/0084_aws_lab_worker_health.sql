-- A current, scope-bound cleanup worker is a prerequisite for new AWS links.
CREATE TABLE public.uni_aws_lab_worker_health(
 tenant_id uuid NOT NULL,region text NOT NULL,stack_name text NOT NULL,fleet_name text NOT NULL,
 checked_at timestamptz NOT NULL,healthy boolean NOT NULL,
 PRIMARY KEY(tenant_id,region,stack_name,fleet_name)
);
ALTER TABLE public.uni_aws_lab_worker_health ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_aws_lab_worker_health FROM PUBLIC,anon,authenticated,service_role;
-- This private helper can run before the separately approved entitlement patch is installed.
-- A missing entitlement evaluator is not permission to keep a paid workspace running.
CREATE FUNCTION unipathway_acl.aws_attempt_authorised(p_session uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.lab_sessions;v public.lms_lab_offerings;allowed boolean;
BEGIN
 SELECT * INTO s FROM public.lab_sessions WHERE id=p_session;
 IF s.id IS NULL OR s.student_id IS NULL OR s.offering_id IS NULL OR s.tenant_id IS NULL OR s.status NOT IN ('provisioning','ready','active','paused') OR s.stop_requested_at IS NOT NULL OR s.expires_at IS NULL OR s.expires_at<=now() THEN RETURN false;END IF;
 IF public.get_user_tenant_id(s.student_id) IS DISTINCT FROM s.tenant_id OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=s.student_id AND r.tenant_id=s.tenant_id AND r.role::text='student') THEN RETURN false;END IF;
 SELECT * INTO v FROM public.lms_lab_offerings WHERE id=s.offering_id AND tenant_id=s.tenant_id AND template_id=s.template_id;
 IF v.id IS NULL OR NOT coalesce(v.published AND v.launch_enabled,false) OR s.launch_mode IS NULL OR NOT coalesce(s.launch_mode=ANY(v.modes),false) THEN RETURN false;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.lab_templates t WHERE t.id=s.template_id AND t.tenant_id=s.tenant_id AND t.module_id=v.module_id AND t.provider='aws_managed' AND t.active) THEN RETURN false;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.lab_provider_configs c WHERE c.tenant_id=s.tenant_id AND c.provider='aws_managed' AND c.enabled AND c.credential_status='verified' AND c.budget_monthly>0) THEN RETURN false;END IF;
 IF to_regprocedure('unipathway_acl.tech_lab_allowed(uuid,uuid,uuid)') IS NULL THEN RETURN false;END IF;
 EXECUTE 'SELECT unipathway_acl.tech_lab_allowed($1,$2,$3)' INTO allowed USING s.student_id,s.tenant_id,v.module_id;
 IF NOT coalesce(allowed,false) THEN RETURN false;END IF;
 IF s.launch_mode='self_study' THEN RETURN s.class_run_id IS NULL;END IF;
 RETURN EXISTS(SELECT 1 FROM public.lab_class_runs r JOIN public.lms_lab_class_invitations i ON i.run_id=r.id AND i.tenant_id=r.tenant_id
 WHERE r.id=s.class_run_id AND r.tenant_id=s.tenant_id AND r.template_id=s.template_id AND r.status IN ('scheduled','active')
 AND now() BETWEEN r.starts_at-interval '20 minutes' AND r.ends_at+interval '20 minutes' AND i.student_id=s.student_id AND i.status='invited');
END $$;
REVOKE ALL ON FUNCTION unipathway_acl.aws_attempt_authorised(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.report_uni_aws_worker_health(p_tenant uuid,p_region text,p_stack text,p_fleet text,p_healthy boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_tenant IS NULL OR p_region IS NULL OR p_region !~ '^[a-z0-9-]{2,40}$' OR p_stack IS NULL OR p_stack !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$' OR p_fleet IS NULL OR p_fleet !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$' OR p_healthy IS NULL THEN RAISE EXCEPTION 'Invalid worker scope';END IF;
 INSERT INTO public.uni_aws_lab_worker_health(tenant_id,region,stack_name,fleet_name,checked_at,healthy) VALUES(p_tenant,p_region,p_stack,p_fleet,now(),p_healthy)
 ON CONFLICT(tenant_id,region,stack_name,fleet_name) DO UPDATE SET checked_at=now(),healthy=EXCLUDED.healthy;
 RETURN true;
END $$;
CREATE FUNCTION public.uni_aws_worker_ready(p_tenant uuid,p_region text,p_stack text,p_fleet text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.uni_aws_lab_worker_health h WHERE h.tenant_id=p_tenant AND h.region=p_region AND h.stack_name=p_stack AND h.fleet_name=p_fleet AND h.healthy AND h.checked_at BETWEEN now()-interval '3 minutes' AND now())
 AND NOT EXISTS(SELECT 1 FROM public.uni_aws_lab_broker b WHERE b.tenant_id=p_tenant AND b.region=p_region AND b.stack_name=p_stack AND b.fleet_name=p_fleet AND b.state<>'verified_absent' AND b.hold_until<=now() AND b.next_check<=now()-interval '5 minutes' AND NOT unipathway_acl.aws_attempt_authorised(b.session_id))
$$;
REVOKE ALL ON FUNCTION public.report_uni_aws_worker_health(uuid,text,text,text,boolean),public.uni_aws_worker_ready(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.report_uni_aws_worker_health(uuid,text,text,text,boolean),public.uni_aws_worker_ready(uuid,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.prepare_uni_aws_lab_broker(p_session uuid,p_tenant uuid,p_student uuid,p_region text,p_stack text,p_fleet text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.lab_sessions;b public.uni_aws_lab_broker;
BEGIN
 IF p_region IS NULL OR p_region !~ '^[a-z0-9-]{2,40}$' OR p_stack IS NULL OR p_stack !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$' OR p_fleet IS NULL OR p_fleet !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$' THEN RAISE EXCEPTION 'Invalid broker configuration';END IF;
 IF NOT public.uni_aws_worker_ready(p_tenant,p_region,p_stack,p_fleet) THEN RAISE EXCEPTION 'Independent cleanup worker not ready';END IF;
 SELECT * INTO s FROM public.lab_sessions WHERE id=p_session AND tenant_id=p_tenant AND student_id=p_student FOR UPDATE;
 IF s.id IS NULL OR s.offering_id IS NULL OR s.status NOT IN ('provisioning','ready','active','paused') OR s.stop_requested_at IS NOT NULL OR s.expires_at IS NULL OR s.expires_at<=now() OR NOT EXISTS(SELECT 1 FROM public.lab_templates t WHERE t.id=s.template_id AND t.tenant_id=s.tenant_id AND t.provider='aws_managed' AND t.active) THEN RAISE EXCEPTION 'Current managed AWS attempt required';END IF;
 IF NOT unipathway_acl.aws_attempt_authorised(s.id) THEN RAISE EXCEPTION 'Current lab entitlement required';END IF;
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
CREATE OR REPLACE FUNCTION public.claim_uni_aws_lab_cleanup(p_tenant uuid,p_region text,p_stack text,p_fleet text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.uni_aws_lab_broker;s public.lab_sessions;
BEGIN
 -- Acquire the same lock order as prepare and finish (session, then broker).
 SELECT s0.* INTO s FROM public.uni_aws_lab_broker x JOIN public.lab_sessions s0 ON s0.id=x.session_id AND s0.tenant_id=x.tenant_id AND s0.student_id=x.student_id
 WHERE x.tenant_id=p_tenant AND x.region=p_region AND x.stack_name=p_stack AND x.fleet_name=p_fleet
 AND x.state<>'verified_absent' AND x.hold_until<=now() AND x.next_check<=now()
 AND (x.lease_until IS NULL OR x.lease_until<=now()) AND NOT unipathway_acl.aws_attempt_authorised(s0.id)
 ORDER BY x.next_check,x.session_id LIMIT 1 FOR UPDATE OF s0 SKIP LOCKED;
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO b FROM public.uni_aws_lab_broker WHERE session_id=s.id FOR UPDATE;
 IF b.session_id IS NULL OR b.tenant_id<>p_tenant OR b.region<>p_region OR b.stack_name<>p_stack OR b.fleet_name<>p_fleet OR b.state='verified_absent' OR b.hold_until>now() OR b.next_check>now() OR b.lease_until>now() OR unipathway_acl.aws_attempt_authorised(s.id) THEN RETURN NULL;END IF;
 -- Once cleanup is claimed, regranting access cannot resurrect this provider attempt.
 UPDATE public.lab_sessions SET stop_requested_at=coalesce(stop_requested_at,now()) WHERE id=s.id;
 UPDATE public.uni_aws_lab_broker SET state='processing',lease=gen_random_uuid(),lease_until=now()+interval '5 minutes' WHERE session_id=s.id RETURNING * INTO b;
 RETURN jsonb_build_object('session_id',b.session_id,'tenant_id',b.tenant_id,'provider_user',b.provider_user,'region',b.region,'stack_name',b.stack_name,'fleet_name',b.fleet_name,'lease',b.lease);
END $$;
REVOKE ALL ON FUNCTION public.prepare_uni_aws_lab_broker(uuid,uuid,uuid,text,text,text),public.claim_uni_aws_lab_cleanup(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_uni_aws_lab_broker(uuid,uuid,uuid,text,text,text),public.claim_uni_aws_lab_cleanup(uuid,text,text,text) TO service_role;
