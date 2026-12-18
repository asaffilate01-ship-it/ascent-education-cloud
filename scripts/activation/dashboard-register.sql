-- Forward-only session register; use the verified post-delivery schema. No daily-register rewrite.
-- Session-specific attendance: never conflate two lessons on a single day.
-- Planned allocation is not evidence of attendance. No automatic marks or direct client writes.
CREATE TABLE public.uni_session_register (
 session_id uuid NOT NULL REFERENCES public.live_class_sessions(id),
 tenant_id uuid NOT NULL, student_id uuid NOT NULL,
 mark text NOT NULL CHECK(mark IN ('present','late','absent','excused','unmarked')),
 evidence_source text NOT NULL CHECK(evidence_source IN ('room_observation','reviewed_teams_report','staff_review')),
 evidence_note text NOT NULL CHECK(length(btrim(evidence_note)) BETWEEN 3 AND 500),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 marked_by uuid NOT NULL, marked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(session_id,student_id)
);
CREATE TABLE public.uni_session_register_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 session_id uuid NOT NULL REFERENCES public.live_class_sessions(id),
 tenant_id uuid NOT NULL,student_id uuid NOT NULL,actor uuid NOT NULL,
 previous jsonb,next jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_session_register_audit_lookup ON public.uni_session_register_audit(session_id,student_id,created_at);
ALTER TABLE public.uni_session_register ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_session_register_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_session_register,public.uni_session_register_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.get_uni_session_register(p_session uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; manager boolean;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session;
 IF unipathway_identity.session_approved() IS NOT TRUE OR auth.uid() IS NULL OR s.id IS NULL OR public.uni_calendar_read(p_session) IS NOT TRUE THEN RAISE EXCEPTION 'Class access denied' USING ERRCODE='42501'; END IF;
 manager:=public.uni_calendar_manage(p_session);
 RETURN jsonb_build_object('can_manage',manager,'starts_at',s.starts_at,'ends_at',s.ends_at,'status',s.status,
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.user_id,'name',CASE WHEN manager THEN coalesce(p.full_name,'Learner') ELSE 'My attendance' END,
 'allocation',i.attendance_mode,'mark',coalesce(r.mark,'unmarked'),'revision',coalesce(r.revision,0),
 'source',r.evidence_source,'note',CASE WHEN manager THEN r.evidence_note ELSE NULL END,'marked_at',r.marked_at) ORDER BY p.full_name,i.user_id)
 FROM public.live_class_invitations i JOIN public.modules m ON m.id=s.module_id AND m.tenant_id=s.tenant_id
 LEFT JOIN public.profiles p ON p.user_id=i.user_id AND p.tenant_id=s.tenant_id
 LEFT JOIN public.uni_session_register r ON r.session_id=s.id AND r.student_id=i.user_id AND r.tenant_id=s.tenant_id
 WHERE i.session_id=s.id AND i.tenant_id=s.tenant_id AND i.status IN ('invited','accepted') AND (i.expires_at IS NULL OR i.expires_at>now())
 AND (manager OR i.user_id=auth.uid())
 AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=i.user_id AND e.programme_id=m.programme_id AND e.tenant_id=s.tenant_id AND e.status='active')),'[]'::jsonb));
END $$;
CREATE FUNCTION public.mark_uni_session_attendance(p_session uuid,p_student uuid,p_mark text,p_source text,p_note text,p_revision integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; i public.live_class_invitations; old public.uni_session_register; saved public.uni_session_register;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session;
 IF unipathway_identity.session_approved() IS NOT TRUE OR auth.uid() IS NULL OR s.id IS NULL OR public.uni_calendar_manage(p_session) IS NOT TRUE THEN RAISE EXCEPTION 'Assigned teacher required' USING ERRCODE='42501'; END IF;
 -- Same tenant timetable lock as scheduling; re-check eligibility after acquiring it.
 PERFORM pg_advisory_xact_lock(hashtextextended(s.tenant_id::text,654));
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_session FOR UPDATE;
 IF public.uni_calendar_manage(p_session) IS NOT TRUE OR s.status IN ('cancelled','deleted') OR now()<s.starts_at THEN RAISE EXCEPTION 'Class must have started and remain accessible';END IF;
 IF p_mark IS NULL OR p_mark NOT IN ('present','late','absent','excused','unmarked') OR p_source IS NULL OR p_source NOT IN ('room_observation','reviewed_teams_report','staff_review') OR p_note IS NULL OR length(btrim(p_note)) NOT BETWEEN 3 AND 500 OR p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'Valid attendance evidence required';END IF;
 SELECT * INTO i FROM public.live_class_invitations a WHERE a.session_id=s.id AND a.tenant_id=s.tenant_id AND a.user_id=p_student AND a.status IN ('invited','accepted') AND (a.expires_at IS NULL OR a.expires_at>now())
 AND EXISTS(SELECT 1 FROM public.modules m JOIN public.student_enrolments e ON e.programme_id=m.programme_id AND e.tenant_id=m.tenant_id AND e.student_id=a.user_id AND e.status='active' WHERE m.id=s.module_id AND m.tenant_id=s.tenant_id);
 IF i.id IS NULL THEN RAISE EXCEPTION 'Active invited learner required';END IF;
 IF p_source='room_observation' AND i.attendance_mode<>'in_class' OR p_source='reviewed_teams_report' AND (i.attendance_mode<>'remote' OR s.delivery_mode='in_class' OR now()<s.ends_at) THEN RAISE EXCEPTION 'Evidence source does not match allocation or report timing';END IF;
 SELECT * INTO old FROM public.uni_session_register WHERE session_id=s.id AND student_id=p_student FOR UPDATE;
 IF coalesce(old.revision,0)<>p_revision THEN RAISE EXCEPTION 'Register changed; refresh before marking';END IF;
 IF old.revision IS NOT NULL AND old.mark=p_mark AND old.evidence_source=p_source AND old.evidence_note=btrim(p_note) THEN RETURN old.revision;END IF;
 INSERT INTO public.uni_session_register(session_id,tenant_id,student_id,mark,evidence_source,evidence_note,marked_by)
 VALUES(s.id,s.tenant_id,p_student,p_mark,p_source,btrim(p_note),auth.uid())
 ON CONFLICT(session_id,student_id) DO UPDATE SET mark=EXCLUDED.mark,evidence_source=EXCLUDED.evidence_source,evidence_note=EXCLUDED.evidence_note,marked_by=EXCLUDED.marked_by,marked_at=now(),revision=uni_session_register.revision+1 RETURNING * INTO saved;
 INSERT INTO public.uni_session_register_audit(session_id,tenant_id,student_id,actor,previous,next) VALUES(s.id,s.tenant_id,p_student,auth.uid(),CASE WHEN old.revision IS NULL THEN NULL ELSE to_jsonb(old) END,to_jsonb(saved));
 RETURN saved.revision;
END $$;
REVOKE ALL ON FUNCTION public.get_uni_session_register(uuid),public.mark_uni_session_attendance(uuid,uuid,text,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_uni_session_register(uuid),public.mark_uni_session_attendance(uuid,uuid,text,text,text,integer) TO authenticated;
