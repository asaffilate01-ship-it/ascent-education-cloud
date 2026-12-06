-- Install only after the reviewed classroom delivery and IELTS tutorial candidates.
-- All authenticated scheduler ACLs, return contracts and provider operations are preserved.
-- Reconcile existing function bodies against those candidates before hosted installation.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.clash(uuid,uuid,uuid,uuid,timestamptz,timestamptz,text)') IS NULL
 OR to_regprocedure('public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean)') IS NULL
 OR to_regprocedure('public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer)') IS NULL
 THEN RAISE EXCEPTION 'Classroom and tutorial predecessor migrations must be installed'; END IF;
 IF position('chosen_organiser' IN pg_get_functiondef('public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer)'::regprocedure))=0
 OR position('Use the delivery-mode scheduler' IN pg_get_functiondef('public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean)'::regprocedure))=0
 THEN RAISE EXCEPTION 'Scheduler differs from reviewed delivery predecessor; reconcile before replacement'; END IF;
END $preflight$;

-- The calling calendar command already holds the tenant advisory transaction lock (salt 654).
-- Keep existing open/booked commitments protected even when new tutorial bookings are disabled.
CREATE FUNCTION unipathway_ielts_tutorial.assert_calendar_clear(t uuid,organiser uuid,lecturer uuid,learners uuid[],b timestamptz,e timestamptz,rm text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE people uuid[]:=array_remove(ARRAY[organiser,lecturer]||coalesce(learners,ARRAY[]::uuid[]),NULL);
BEGIN
 IF EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s
  WHERE s.tenant_id=t AND s.status IN ('open','booked') AND s.starts_at<e AND s.ends_at>b
  AND (s.tutor_id=ANY(people) OR s.student_id=ANY(people)
    OR (rm IS NOT NULL AND s.mode='in_class' AND lower(btrim(s.room))=lower(btrim(rm)))))
 THEN RAISE EXCEPTION 'IELTS tutorial timetable clash; reconcile tutor, learner or room reservation before saving' USING ERRCODE='23P01'; END IF;
END $f$;
REVOKE ALL ON FUNCTION unipathway_ielts_tutorial.assert_calendar_clear(uuid,uuid,uuid,uuid[],timestamptz,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role;

-- Reciprocal tutorial checks include people with more than one academic role.
CREATE OR REPLACE FUNCTION unipathway_ielts_tutorial.clash(t uuid,slot uuid,tutor uuid,learner uuid,b timestamptz,e timestamptz,rm text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.id<>slot AND s.status IN ('open','booked') AND s.starts_at<e AND s.ends_at>b
 AND (s.tutor_id IN (tutor,learner) OR s.student_id IN (tutor,learner) OR (rm IS NOT NULL AND s.mode='in_class' AND lower(btrim(s.room))=lower(btrim(rm)))))
 OR EXISTS(SELECT 1 FROM public.live_class_sessions c LEFT JOIN public.modules m ON m.id=c.module_id AND m.tenant_id=t
 WHERE c.tenant_id=t AND c.status NOT IN ('cancelled','deleted','ended','completed') AND c.starts_at<e AND c.ends_at>b
 AND (c.organiser_user_id IN (tutor,learner) OR m.lecturer_id IN (tutor,learner)
 OR (rm IS NOT NULL AND c.delivery_mode IN ('hybrid','in_class') AND lower(btrim(c.room_name))=lower(btrim(rm)))
 OR EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.tenant_id=t AND i.session_id=c.id AND i.user_id IN (tutor,learner) AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now()))))
$f$;
REVOKE ALL ON FUNCTION unipathway_ielts_tutorial.clash(uuid,uuid,uuid,uuid,timestamptz,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.save_uni_calendar_class(p_id uuid,p_module uuid,p_organiser uuid,p_title text,p_start timestamptz,p_end timestamptz,p_students uuid[],p_revision integer DEFAULT 0,p_cancel boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.modules;s public.live_class_sessions;j public.uni_calendar_jobs;v uuid; old_state jsonb;
BEGIN
 SELECT * INTO m FROM public.modules WHERE id=p_module;
 IF auth.uid() IS NULL OR m.id IS NULL OR NOT unipathway_acl.module_access(m.id,m.tenant_id,true) THEN RAISE EXCEPTION 'Assigned module required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(m.tenant_id::text,654));
 SELECT * INTO j FROM public.uni_calendar_jobs WHERE session_id=p_id FOR UPDATE;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_id FOR UPDATE;
 IF s.id IS NOT NULL AND (s.module_id<>p_module OR s.tenant_id<>m.tenant_id OR s.organiser_user_id<>p_organiser OR j.session_id IS NULL OR j.revision<>p_revision) THEN RAISE EXCEPTION 'Class changed or belongs to another scope';END IF;
 IF s.id IS NOT NULL AND s.delivery_mode<>'online' THEN RAISE EXCEPTION 'Use the delivery-mode scheduler for this class';END IF;
 IF p_revision IS NULL OR p_revision<0 OR p_organiser IS NULL THEN RAISE EXCEPTION 'Current revision and organiser required';END IF;
 IF s.id IS NULL AND p_revision<>0 THEN RAISE EXCEPTION 'Class no longer exists';END IF;
 IF j.status IN ('processing','needs_review') THEN RAISE EXCEPTION 'Provider operation must be reviewed before changing this class';END IF;
 IF p_id IS NULL OR p_cancel IS NULL OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end-p_start>interval '12 hours' OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 120 OR p_students IS NULL OR cardinality(p_students)>300 THEN RAISE EXCEPTION 'Valid title, times and up to 300 students required';END IF;
 IF NOT p_cancel AND p_end<=now() THEN RAISE EXCEPTION 'Future class required';END IF;
 IF p_cancel AND s.id IS NULL THEN RAISE EXCEPTION 'Existing class required';END IF;
 IF NOT p_cancel AND NOT EXISTS(SELECT 1 FROM public.microsoft_education_accounts a WHERE a.tenant_id=m.tenant_id AND a.user_id=p_organiser AND a.disabled_at IS NULL AND a.entra_object_id IS NOT NULL AND a.role_type IN ('lecturer','staff','moderator') AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled')) THEN RAISE EXCEPTION 'Connected and enabled Microsoft organiser required';END IF;
 IF NOT p_cancel THEN
  PERFORM unipathway_ielts_tutorial.assert_calendar_clear(m.tenant_id,p_organiser,m.lecturer_id,p_students,p_start,p_end,NULL);
  IF EXISTS(SELECT 1 FROM unnest(p_students) u WHERE u IS NULL OR NOT EXISTS(SELECT 1 FROM public.student_enrolments e JOIN public.profiles p ON p.user_id=e.student_id AND p.tenant_id=e.tenant_id WHERE e.student_id=u AND e.programme_id=m.programme_id AND e.tenant_id=m.tenant_id AND e.status='active')) THEN RAISE EXCEPTION 'Every invitee needs an active module programme enrolment';END IF;
  IF EXISTS(SELECT 1 FROM public.live_class_sessions x JOIN public.modules xm ON xm.id=x.module_id
    WHERE x.tenant_id=m.tenant_id AND x.id<>p_id AND x.status NOT IN ('cancelled','deleted') AND tstzrange(x.starts_at,x.ends_at,'[)')&&tstzrange(p_start,p_end,'[)')
    AND (x.organiser_user_id=p_organiser OR xm.lecturer_id=m.lecturer_id OR x.module_id=m.id OR EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.session_id=x.id AND i.user_id=ANY(p_students) AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())))) THEN RAISE EXCEPTION 'Organiser, teacher, module or student timetable clash';END IF;
 END IF;
 old_state:=CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END;
 INSERT INTO public.live_class_sessions(id,tenant_id,module_id,organiser_user_id,title,starts_at,ends_at,status,capacity,teams_sync_status)
 VALUES(p_id,m.tenant_id,m.id,p_organiser,trim(p_title),p_start,p_end,CASE WHEN p_cancel THEN 'cancelled' ELSE 'scheduled' END,greatest(20,cardinality(p_students)),'queued')
 ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,status=EXCLUDED.status,capacity=EXCLUDED.capacity,teams_sync_status='queued';
 UPDATE public.live_class_invitations SET status='revoked' WHERE session_id=p_id AND (p_cancel OR NOT(user_id=ANY(p_students)));
 IF NOT p_cancel THEN
  INSERT INTO public.live_class_invitations(tenant_id,session_id,user_id,invited_by,status)
  SELECT m.tenant_id,p_id,u,auth.uid(),'invited' FROM (SELECT DISTINCT unnest(p_students) u) x
  ON CONFLICT(session_id,user_id) DO UPDATE SET status='invited',expires_at=NULL;
 END IF;
 INSERT INTO public.uni_calendar_jobs(session_id,tenant_id,requested_by) VALUES(p_id,m.tenant_id,auth.uid()) ON CONFLICT(session_id) DO UPDATE SET revision=uni_calendar_jobs.revision+1,status='queued',verify_only=false,requested_by=auth.uid(),error_code=NULL,updated_at=now();
 INSERT INTO public.uni_calendar_audit(session_id,tenant_id,actor,action,details) VALUES(p_id,m.tenant_id,auth.uid(),CASE WHEN p_cancel THEN 'cancellation_queued' ELSE 'calendar_change_queued' END,jsonb_build_object('previous',old_state,'start',p_start,'end',p_end,'students',p_students));
 RETURN p_id;
END $$;

CREATE OR REPLACE FUNCTION public.save_uni_delivery_class(p_id uuid,p_module uuid,p_organiser uuid,p_title text,p_start timestamptz,p_end timestamptz,p_students uuid[],p_remote_students uuid[],p_delivery text,p_room text,p_revision integer DEFAULT 0) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.modules;s public.live_class_sessions;j public.uni_calendar_jobs;v uuid; old_state jsonb; p_cancel constant boolean := false; local_only boolean := p_delivery='in_class'; deferred boolean := p_delivery='hybrid' AND p_organiser IS NULL; chosen_organiser uuid; held boolean := false;
BEGIN
 IF p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'Current class revision required'; END IF;
 IF p_delivery IS NULL OR p_delivery NOT IN ('online','hybrid','in_class') OR p_students IS NULL OR p_remote_students IS NULL OR array_position(p_remote_students,NULL) IS NOT NULL OR NOT (p_remote_students <@ p_students) THEN RAISE EXCEPTION 'Valid delivery and learner allocation required';END IF;
 IF (p_delivery='online' AND NOT (p_students <@ p_remote_students)) OR (local_only AND cardinality(p_remote_students)<>0) THEN RAISE EXCEPTION 'Learner allocation conflicts with delivery mode';END IF;
 IF (p_delivery='online' AND p_room IS NOT NULL) OR (p_delivery<>'online' AND (p_room IS NULL OR length(trim(p_room)) NOT BETWEEN 1 AND 120)) THEN RAISE EXCEPTION 'Valid classroom location required';END IF;
 SELECT * INTO m FROM public.modules WHERE id=p_module;
 IF auth.uid() IS NULL OR m.id IS NULL OR NOT unipathway_acl.module_access(m.id,m.tenant_id,true) THEN RAISE EXCEPTION 'Assigned module required';END IF;
 chosen_organiser:=CASE WHEN deferred THEN m.lecturer_id ELSE p_organiser END;
 IF chosen_organiser IS NULL THEN RAISE EXCEPTION 'Assigned lecturer or connected organiser required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(m.tenant_id::text,654));
 SELECT * INTO j FROM public.uni_calendar_jobs WHERE session_id=p_id FOR UPDATE;
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_id FOR UPDATE;
 held:=coalesce(s.delivery_mode='hybrid' AND s.teams_sync_status='setup_required' AND s.provider_event_id IS NULL AND s.provider_meeting_id IS NULL AND s.join_url IS NULL AND j.status='completed',false);
 IF s.id IS NOT NULL AND (s.module_id IS DISTINCT FROM p_module OR s.tenant_id IS DISTINCT FROM m.tenant_id OR (s.organiser_user_id IS DISTINCT FROM chosen_organiser AND NOT held) OR j.session_id IS NULL OR j.tenant_id IS DISTINCT FROM m.tenant_id OR j.revision IS DISTINCT FROM p_revision OR s.status IN ('cancelled','deleted','ended','completed')) THEN RAISE EXCEPTION 'Class changed or belongs to another scope';END IF;
 IF deferred AND s.id IS NOT NULL AND NOT held THEN RAISE EXCEPTION 'Only a hybrid plan without a provider meeting may stay on hold'; END IF;
 IF s.id IS NOT NULL AND s.delivery_mode<>p_delivery THEN RAISE EXCEPTION 'Cancel and reschedule to change class delivery mode';END IF;
 IF s.id IS NULL AND p_revision<>0 THEN RAISE EXCEPTION 'Class no longer exists';END IF;
 IF j.status IN ('processing','needs_review') THEN RAISE EXCEPTION 'Provider operation must be reviewed before changing this class';END IF;
 IF p_id IS NULL OR p_cancel IS NULL OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end-p_start>interval '12 hours' OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 120 OR p_students IS NULL OR cardinality(p_students)>300 THEN RAISE EXCEPTION 'Valid title, times and up to 300 students required';END IF;
 IF NOT p_cancel AND p_end<=now() THEN RAISE EXCEPTION 'Future class required';END IF;
 IF p_cancel AND s.id IS NULL THEN RAISE EXCEPTION 'Existing class required';END IF;
 IF (local_only OR deferred) AND (chosen_organiser IS DISTINCT FROM m.lecturer_id OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=chosen_organiser AND p.tenant_id=m.tenant_id)) THEN RAISE EXCEPTION 'Assigned centre lecturer required for local planning';END IF;
 IF NOT local_only AND NOT deferred AND NOT p_cancel AND NOT EXISTS(SELECT 1 FROM public.microsoft_education_accounts a WHERE a.tenant_id=m.tenant_id AND a.user_id=p_organiser AND a.disabled_at IS NULL AND a.entra_object_id IS NOT NULL AND a.role_type IN ('lecturer','staff','moderator') AND a.provisioning_status NOT IN ('pending','failed','provisioned_disabled')) THEN RAISE EXCEPTION 'Connected and enabled Microsoft organiser required';END IF;
 IF NOT p_cancel THEN
  PERFORM unipathway_ielts_tutorial.assert_calendar_clear(m.tenant_id,chosen_organiser,m.lecturer_id,p_students,p_start,p_end,CASE WHEN p_delivery='online' THEN NULL ELSE p_room END);
  IF EXISTS(SELECT 1 FROM unnest(p_students) u WHERE u IS NULL OR NOT EXISTS(SELECT 1 FROM public.student_enrolments e JOIN public.profiles p ON p.user_id=e.student_id AND p.tenant_id=e.tenant_id WHERE e.student_id=u AND e.programme_id=m.programme_id AND e.tenant_id=m.tenant_id AND e.status='active')) THEN RAISE EXCEPTION 'Every invitee needs an active module programme enrolment';END IF;
  IF EXISTS(SELECT 1 FROM public.live_class_sessions x JOIN public.modules xm ON xm.id=x.module_id
    WHERE x.tenant_id=m.tenant_id AND x.id<>p_id AND x.status NOT IN ('cancelled','deleted') AND tstzrange(x.starts_at,x.ends_at,'[)')&&tstzrange(p_start,p_end,'[)')
    AND ((p_delivery<>'online' AND x.delivery_mode<>'online' AND lower(x.room_name)=lower(trim(p_room))) OR x.organiser_user_id=chosen_organiser OR xm.lecturer_id=m.lecturer_id OR x.module_id=m.id OR EXISTS(SELECT 1 FROM public.live_class_invitations i WHERE i.session_id=x.id AND i.user_id=ANY(p_students) AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())))) THEN RAISE EXCEPTION 'Organiser, teacher, module or student timetable clash';END IF;
 END IF;
 old_state:=CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END;
 INSERT INTO public.live_class_sessions(id,tenant_id,module_id,organiser_user_id,title,starts_at,ends_at,status,capacity,teams_sync_status,delivery_mode,room_name,provider,recording_enabled,transcript_enabled)
 VALUES(p_id,m.tenant_id,m.id,chosen_organiser,trim(p_title),p_start,p_end,CASE WHEN p_cancel THEN 'cancelled' ELSE 'scheduled' END,greatest(20,cardinality(p_students)),CASE WHEN local_only THEN 'not_required' WHEN deferred THEN 'setup_required' ELSE 'queued' END,p_delivery,trim(p_room),CASE WHEN local_only THEN 'local_classroom' ELSE 'microsoft_teams' END,NOT local_only,NOT local_only)
 ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,status=EXCLUDED.status,capacity=EXCLUDED.capacity,teams_sync_status=EXCLUDED.teams_sync_status,room_name=EXCLUDED.room_name,organiser_user_id=EXCLUDED.organiser_user_id;
 UPDATE public.live_class_invitations SET status='revoked' WHERE session_id=p_id AND (p_cancel OR NOT(user_id=ANY(p_students)));
 IF NOT p_cancel THEN
  INSERT INTO public.live_class_invitations(tenant_id,session_id,user_id,invited_by,status,attendance_mode)
  SELECT m.tenant_id,p_id,u,auth.uid(),'invited',CASE WHEN u=ANY(p_remote_students) THEN 'remote' ELSE 'in_class' END FROM (SELECT DISTINCT unnest(p_students) u) x
  ON CONFLICT(session_id,user_id) DO UPDATE SET status='invited',expires_at=NULL,attendance_mode=EXCLUDED.attendance_mode;
 END IF;
 INSERT INTO public.uni_calendar_jobs(session_id,tenant_id,requested_by,status) VALUES(p_id,m.tenant_id,auth.uid(),CASE WHEN local_only OR deferred THEN 'completed' ELSE 'queued' END) ON CONFLICT(session_id) DO UPDATE SET revision=uni_calendar_jobs.revision+1,status=EXCLUDED.status,verify_only=false,requested_by=auth.uid(),error_code=NULL,updated_at=now();
 INSERT INTO public.uni_calendar_audit(session_id,tenant_id,actor,action,details) VALUES(p_id,m.tenant_id,auth.uid(),CASE WHEN local_only THEN 'local_class_saved' WHEN deferred THEN 'hybrid_plan_saved_without_provider' ELSE 'calendar_change_queued' END,jsonb_build_object('previous',old_state,'start',p_start,'end',p_end,'students',p_students,'remote_students',p_remote_students,'delivery_mode',p_delivery,'room',p_room));
 RETURN p_id;
END $$;

REVOKE ALL ON FUNCTION public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean),public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_uni_calendar_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],integer,boolean),public.save_uni_delivery_class(uuid,uuid,uuid,text,timestamptz,timestamptz,uuid[],uuid[],text,text,integer) TO authenticated;
NOTIFY pgrst,'reload schema';
