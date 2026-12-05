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
