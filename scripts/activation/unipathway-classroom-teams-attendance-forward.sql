-- Independent provider evidence migration. Install only after core delivery; this does not start a worker.
-- Microsoft Graph evidence remains separate from staff-confirmed register marks.
CREATE TABLE public.uni_teams_attendance_imports (
 session_id uuid PRIMARY KEY REFERENCES public.live_class_sessions(id), tenant_id uuid NOT NULL,
 requested_by uuid NOT NULL, status text NOT NULL CHECK(status IN ('queued','processing','complete','failed')),
 lease uuid, updated_at timestamptz NOT NULL DEFAULT now(), error_code text,
 evidence jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(evidence)='array'),
 imported_at timestamptz
);
ALTER TABLE public.uni_teams_attendance_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_teams_attendance_imports FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.request_uni_teams_attendance(p_session uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; j public.uni_teams_attendance_imports;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.uni_calendar_manage(p_session) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501'; END IF;
 IF s.provider<>'microsoft_teams' OR s.delivery_mode='in_class' OR s.teams_sync_status='setup_required' OR s.status IN ('cancelled','deleted') OR s.ends_at>now() OR s.join_url IS NULL OR s.join_url !~ '^https://teams[.]microsoft[.]com/' OR NOT EXISTS(SELECT 1 FROM public.microsoft_education_accounts a WHERE a.tenant_id=s.tenant_id AND a.user_id=s.organiser_user_id AND a.disabled_at IS NULL AND a.entra_object_id IS NOT NULL AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled') AND a.role_type IN ('lecturer','staff','moderator')) THEN RAISE EXCEPTION 'Ended Teams lesson with verified meeting required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.id::text,718));
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE session_id=s.id FOR UPDATE;
 IF j.status IN ('queued','processing') AND j.updated_at>now()-interval '15 minutes' THEN RETURN s.id;END IF;
 IF j.updated_at>now()-interval '5 minutes' THEN RAISE EXCEPTION 'Retry after five minutes';END IF;
 INSERT INTO public.uni_teams_attendance_imports(session_id,tenant_id,requested_by,status) VALUES(s.id,s.tenant_id,auth.uid(),'queued')
 ON CONFLICT(session_id) DO UPDATE SET requested_by=auth.uid(),status='queued',lease=NULL,error_code=NULL,updated_at=now();
 RETURN s.id;
END $$;
CREATE FUNCTION public.get_uni_teams_attendance(p_session uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; j public.uni_teams_attendance_imports;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.uni_calendar_manage(p_session) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE session_id=s.id AND tenant_id=s.tenant_id;
 RETURN jsonb_build_object('status',coalesce(j.status,'not_requested'),'error_code',j.error_code,'imported_at',j.imported_at,
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('student_id',i.user_id,'name',coalesce(p.full_name,'Learner'),'seconds',r.value->'seconds') ORDER BY p.full_name,i.user_id)
 FROM public.live_class_invitations i JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 LEFT JOIN public.profiles p ON p.user_id=i.user_id AND p.tenant_id=s.tenant_id
 LEFT JOIN LATERAL (SELECT value FROM jsonb_array_elements(coalesce(j.evidence,'[]'::jsonb)) WHERE value->>'student_id'=i.user_id::text LIMIT 1) r ON true
 WHERE i.session_id=s.id AND i.tenant_id=s.tenant_id AND i.attendance_mode='remote' AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=s.tenant_id AND e.status='active')),'[]'::jsonb));
END $$;
CREATE FUNCTION public.claim_uni_teams_attendance(p_tenant uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; j public.uni_teams_attendance_imports; organiser text; roster jsonb;
BEGIN
 UPDATE public.uni_teams_attendance_imports SET status='failed',lease=NULL,error_code='worker_lease_expired',updated_at=now() WHERE tenant_id=p_tenant AND status='processing' AND updated_at<now()-interval '15 minutes';
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE tenant_id=p_tenant AND status='queued' ORDER BY updated_at FOR UPDATE SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=j.session_id AND tenant_id=p_tenant;
 IF s.id IS NULL OR s.provider<>'microsoft_teams' OR s.delivery_mode='in_class' OR s.teams_sync_status='setup_required' OR s.status IN ('cancelled','deleted') OR s.ends_at>now() OR s.join_url IS NULL OR s.join_url !~ '^https://teams[.]microsoft[.]com/' OR NOT EXISTS(
 SELECT 1 FROM public.modules m JOIN public.profiles p ON p.user_id=j.requested_by AND p.tenant_id=m.tenant_id JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id WHERE m.id=s.module_id AND m.tenant_id=p_tenant AND (r.role::text IN ('superadmin','centre_director','programme_leader') OR (r.role::text='lecturer' AND m.lecturer_id=p.user_id))) THEN
 UPDATE public.uni_teams_attendance_imports SET status='failed',error_code='class_or_requester_unavailable',updated_at=now() WHERE session_id=j.session_id;RETURN NULL;END IF;
 SELECT a.entra_object_id::text INTO organiser FROM public.microsoft_education_accounts a WHERE a.tenant_id=p_tenant AND a.user_id=s.organiser_user_id AND a.disabled_at IS NULL AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled') AND a.role_type IN ('lecturer','staff','moderator');
 IF organiser IS NULL THEN UPDATE public.uni_teams_attendance_imports SET status='failed',error_code='organiser_unavailable',updated_at=now() WHERE session_id=s.id;RETURN NULL;END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('student_id',i.user_id,'entra_id',a.entra_object_id)),'[]') INTO roster FROM public.live_class_invitations i
 JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 JOIN public.microsoft_education_accounts a ON a.user_id=i.user_id AND a.tenant_id=p_tenant AND a.disabled_at IS NULL AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled') AND a.role_type='student' AND a.entra_object_id IS NOT NULL
 WHERE i.session_id=s.id AND i.tenant_id=p_tenant AND i.attendance_mode='remote' AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=p_tenant AND e.status='active');
 UPDATE public.uni_teams_attendance_imports SET status='processing',lease=gen_random_uuid(),updated_at=now() WHERE session_id=s.id RETURNING * INTO j;
 RETURN jsonb_build_object('session',jsonb_build_object('id',s.id,'tenant_id',s.tenant_id,'join_url',s.join_url,'starts_at',s.starts_at,'ends_at',s.ends_at),'lease',j.lease,'organiser',organiser,'roster',roster);
END $$;
CREATE FUNCTION public.finish_uni_teams_attendance(p_session uuid,p_lease uuid,p_rows jsonb DEFAULT NULL,p_error text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.uni_teams_attendance_imports;s public.live_class_sessions; clean jsonb;
BEGIN
 SELECT * INTO j FROM public.uni_teams_attendance_imports WHERE session_id=p_session FOR UPDATE;
 IF j.status IS DISTINCT FROM 'processing' OR p_lease IS NULL OR j.lease IS DISTINCT FROM p_lease THEN RAISE EXCEPTION 'Current worker lease required';END IF;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session AND tenant_id=j.tenant_id;
 IF p_error IS NOT NULL THEN
 UPDATE public.uni_teams_attendance_imports SET status='failed',lease=NULL,error_code=CASE WHEN p_error ~ '^[a-z0-9_]{1,80}$' THEN p_error ELSE 'provider_failure' END,updated_at=now() WHERE session_id=p_session;RETURN;END IF;
 IF s.id IS NULL OR s.provider<>'microsoft_teams' OR s.delivery_mode='in_class' OR s.teams_sync_status='setup_required' OR s.status IN ('cancelled','deleted') OR s.ends_at>now() OR p_rows IS NULL OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows)>300 THEN RAISE EXCEPTION 'Invalid evidence';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows) v WHERE jsonb_typeof(v)<>'object' OR coalesce(v->>'student_id','') !~ '^[0-9a-fA-F-]{36}$' OR coalesce(v->>'seconds','') !~ '^[0-9]{1,6}$' OR (v->>'seconds')::integer<=0 OR (v->>'seconds')::integer>extract(epoch from s.ends_at-s.starts_at)) THEN RAISE EXCEPTION 'Invalid evidence duration or identity';END IF;
 IF (SELECT count(DISTINCT v->>'student_id') FROM jsonb_array_elements(p_rows) v)<>jsonb_array_length(p_rows) THEN RAISE EXCEPTION 'Duplicate evidence';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('student_id',i.user_id,'seconds',(v->>'seconds')::integer)),'[]') INTO clean FROM jsonb_array_elements(p_rows) v
 JOIN public.live_class_invitations i ON i.user_id::text=v->>'student_id' AND i.session_id=s.id AND i.tenant_id=s.tenant_id AND i.attendance_mode='remote' AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 WHERE EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=s.tenant_id AND e.status='active');
 UPDATE public.uni_teams_attendance_imports SET status='complete',lease=NULL,error_code=NULL,evidence=clean,imported_at=now(),updated_at=now() WHERE session_id=p_session;
END $$;
REVOKE ALL ON FUNCTION public.request_uni_teams_attendance(uuid),public.get_uni_teams_attendance(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_uni_teams_attendance(uuid),public.get_uni_teams_attendance(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_uni_teams_attendance(uuid),public.finish_uni_teams_attendance(uuid,uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_uni_teams_attendance(uuid),public.finish_uni_teams_attendance(uuid,uuid,jsonb,text) TO service_role;
