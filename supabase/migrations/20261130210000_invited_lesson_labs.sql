-- Bridge the existing Drizzle interactive-lab baseline into Supabase-only installs.
-- Never replace an existing complete installation; reject partial installations.
DO $bootstrap$
DECLARE present integer;
BEGIN
 SELECT count(*) INTO present FROM unnest(ARRAY['interactive_lab_sessions','interactive_lab_participants','interactive_lab_attempts','interactive_lab_ai_usage']) n WHERE to_regclass('public.'||n) IS NOT NULL;
 IF present=0 THEN
  EXECUTE $legacy$
CREATE OR REPLACE FUNCTION public.is_lab_teacher(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user
    AND ur.role IN ('lecturer','programme_leader','centre_director','superadmin','assessor'))
$$;

CREATE TABLE public.interactive_lab_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('tech','language')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 140),
  join_code text NOT NULL UNIQUE CHECK (join_code ~ '^[A-Z0-9]{6}$'),
  created_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live','ended')),
  activity_id text CHECK (activity_id IS NULL OR char_length(activity_id) <= 80),
  activity_revision integer NOT NULL DEFAULT 0,
  broadcast jsonb NOT NULL DEFAULT '{}'::jsonb,
  locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE INDEX interactive_lab_sessions_tenant_idx ON public.interactive_lab_sessions (tenant_id, status, created_at DESC);

CREATE TABLE public.interactive_lab_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.interactive_lab_sessions(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT 'Student',
  location text NOT NULL DEFAULT 'remote' CHECK (location IN ('in_class','remote')),
  status text NOT NULL DEFAULT 'working' CHECK (status IN ('working','stuck','done')),
  hand_raised boolean NOT NULL DEFAULT false,
  current_activity text CHECK (current_activity IS NULL OR char_length(current_activity) <= 80),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, user_id)
);

CREATE TABLE public.interactive_lab_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  session_id uuid REFERENCES public.interactive_lab_sessions(id) ON DELETE SET NULL,
  lab_kind text NOT NULL CHECK (lab_kind IN ('tech','language')),
  activity_id text NOT NULL CHECK (char_length(activity_id) BETWEEN 1 AND 80),
  content text NOT NULL DEFAULT '' CHECK (char_length(content) <= 20000),
  score numeric(5,2) CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  passed boolean,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  audio_path text CHECK (audio_path IS NULL OR char_length(audio_path) <= 300),
  teacher_feedback text CHECK (teacher_feedback IS NULL OR char_length(teacher_feedback) <= 3000),
  feedback_by uuid,
  feedback_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX interactive_lab_attempts_user_idx ON public.interactive_lab_attempts (user_id, created_at DESC);
CREATE INDEX interactive_lab_attempts_session_idx ON public.interactive_lab_attempts (session_id, created_at DESC);

CREATE TABLE public.interactive_lab_ai_usage (
  user_id uuid NOT NULL,
  usage_day date NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, usage_day)
);

CREATE OR REPLACE FUNCTION public.is_lab_participant(_session uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.interactive_lab_participants p WHERE p.session_id = _session AND p.user_id = auth.uid())
$$;

GRANT SELECT, INSERT, UPDATE ON public.interactive_lab_sessions TO authenticated;
GRANT ALL ON public.interactive_lab_sessions TO service_role;
GRANT SELECT, UPDATE ON public.interactive_lab_participants TO authenticated;
GRANT ALL ON public.interactive_lab_participants TO service_role;
GRANT SELECT, INSERT ON public.interactive_lab_attempts TO authenticated;
GRANT UPDATE (teacher_feedback) ON public.interactive_lab_attempts TO authenticated;
GRANT ALL ON public.interactive_lab_attempts TO service_role;
GRANT ALL ON public.interactive_lab_ai_usage TO service_role;

ALTER TABLE public.interactive_lab_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interactive_lab_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interactive_lab_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interactive_lab_ai_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers and joined students read lab sessions" ON public.interactive_lab_sessions
  FOR SELECT TO authenticated
  USING (public.same_tenant(tenant_id) AND (public.is_lab_teacher(auth.uid()) OR public.is_lab_participant(id)));
CREATE POLICY "Teachers open lab sessions" ON public.interactive_lab_sessions
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND tenant_id = public.get_user_tenant_id(auth.uid()) AND public.is_lab_teacher(auth.uid()) AND status = 'live');
CREATE POLICY "Teachers run their centre lab sessions" ON public.interactive_lab_sessions
  FOR UPDATE TO authenticated
  USING (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid()))
  WITH CHECK (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid()));

CREATE POLICY "Students read own participation; teachers read centre" ON public.interactive_lab_participants
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid())));
CREATE POLICY "Teachers manage centre participants" ON public.interactive_lab_participants
  FOR UPDATE TO authenticated
  USING (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid()))
  WITH CHECK (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid()));

CREATE POLICY "Learners save own lab attempts" ON public.interactive_lab_attempts
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND tenant_id = public.get_user_tenant_id(auth.uid())
    AND teacher_feedback IS NULL AND feedback_by IS NULL AND feedback_at IS NULL
    AND (session_id IS NULL OR public.is_lab_participant(session_id))
    AND (audio_path IS NULL OR split_part(audio_path, '/', 1) = auth.uid()::text));
CREATE POLICY "Learners read own attempts; teachers read centre" ON public.interactive_lab_attempts
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid())));
CREATE POLICY "Teachers give feedback on centre attempts" ON public.interactive_lab_attempts
  FOR UPDATE TO authenticated
  USING (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid()) AND user_id <> auth.uid())
  WITH CHECK (public.same_tenant(tenant_id) AND public.is_lab_teacher(auth.uid()));

CREATE OR REPLACE FUNCTION public.stamp_interactive_lab_feedback()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.teacher_feedback IS DISTINCT FROM OLD.teacher_feedback THEN
    NEW.feedback_by := auth.uid();
    NEW.feedback_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER interactive_lab_attempts_feedback BEFORE UPDATE ON public.interactive_lab_attempts
  FOR EACH ROW EXECUTE FUNCTION public.stamp_interactive_lab_feedback();

CREATE OR REPLACE FUNCTION public.touch_interactive_lab_session_updated()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'ended' AND OLD.status <> 'ended' THEN NEW.ended_at := now(); END IF;
  IF OLD.status = 'ended' AND NEW.status <> 'ended' THEN RAISE EXCEPTION 'An ended lab session cannot be reopened'; END IF;
  NEW.tenant_id := OLD.tenant_id; NEW.created_by := OLD.created_by; NEW.join_code := OLD.join_code; NEW.kind := OLD.kind;
  RETURN NEW;
END $$;
CREATE TRIGGER interactive_lab_sessions_touch BEFORE UPDATE ON public.interactive_lab_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_interactive_lab_session_updated();

CREATE OR REPLACE FUNCTION public.open_interactive_lab(p_kind text, p_title text)
RETURNS public.interactive_lab_sessions LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tenant uuid := public.get_user_tenant_id(auth.uid());
  v_code text; v_row public.interactive_lab_sessions; i int;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  IF auth.uid() IS NULL OR v_tenant IS NULL OR NOT public.is_lab_teacher(auth.uid()) THEN
    RAISE EXCEPTION 'Only teaching staff linked to a centre can open a lab session';
  END IF;
  FOR attempt IN 1..20 LOOP
    v_code := '';
    FOR i IN 1..6 LOOP v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); END LOOP;
    BEGIN
      INSERT INTO public.interactive_lab_sessions (tenant_id, kind, title, join_code, created_by)
      VALUES (v_tenant, p_kind, btrim(p_title), v_code, auth.uid()) RETURNING * INTO v_row;
      RETURN v_row;
    EXCEPTION WHEN unique_violation THEN CONTINUE;
    END;
  END LOOP;
  RAISE EXCEPTION 'Could not create a join code, please retry';
END $$;

CREATE OR REPLACE FUNCTION public.join_interactive_lab(p_code text, p_location text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_session public.interactive_lab_sessions; v_name text; v_tenant uuid := public.get_user_tenant_id(auth.uid());
BEGIN
  IF auth.uid() IS NULL OR v_tenant IS NULL THEN RAISE EXCEPTION 'Sign in with a centre account to join'; END IF;
  IF p_location NOT IN ('in_class','remote') THEN RAISE EXCEPTION 'Choose in class or remote'; END IF;
  SELECT * INTO v_session FROM public.interactive_lab_sessions s
   WHERE s.join_code = upper(btrim(p_code)) AND s.status = 'live' AND s.tenant_id = v_tenant;
  IF NOT FOUND THEN RAISE EXCEPTION 'No live lab session matches that code'; END IF;
  IF v_session.locked AND NOT EXISTS (SELECT 1 FROM public.interactive_lab_participants p WHERE p.session_id = v_session.id AND p.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Your teacher has closed joining for this session';
  END IF;
  SELECT coalesce(nullif(btrim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Student') INTO v_name
   FROM public.profiles pr WHERE pr.user_id = auth.uid() LIMIT 1;
  INSERT INTO public.interactive_lab_participants (session_id, tenant_id, user_id, display_name, location)
  VALUES (v_session.id, v_tenant, auth.uid(), left(coalesce(v_name, 'Student'), 120), p_location)
  ON CONFLICT (session_id, user_id) DO UPDATE SET location = EXCLUDED.location, last_seen = now();
  RETURN v_session.id;
END $$;

CREATE OR REPLACE FUNCTION public.touch_interactive_lab(p_session uuid, p_status text, p_hand boolean, p_activity text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_status NOT IN ('working','stuck','done') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  UPDATE public.interactive_lab_participants p
     SET status = p_status, hand_raised = coalesce(p_hand, false),
         current_activity = left(p_activity, 80), last_seen = now()
   WHERE p.session_id = p_session AND p.user_id = auth.uid()
     AND EXISTS (SELECT 1 FROM public.interactive_lab_sessions s WHERE s.id = p.session_id AND s.status = 'live');
END $$;

CREATE OR REPLACE FUNCTION public.consume_interactive_lab_ai(p_daily_limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count int; v_day date := (now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
  IF auth.uid() IS NULL OR public.get_user_tenant_id(auth.uid()) IS NULL THEN RETURN false; END IF;
  INSERT INTO public.interactive_lab_ai_usage (user_id, usage_day, request_count) VALUES (auth.uid(), v_day, 1)
  ON CONFLICT (user_id, usage_day) DO UPDATE SET request_count = public.interactive_lab_ai_usage.request_count + 1
  RETURNING request_count INTO v_count;
  RETURN v_count <= greatest(1, least(p_daily_limit, 500));
END $$;

REVOKE ALL ON FUNCTION public.open_interactive_lab(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_interactive_lab(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.touch_interactive_lab(uuid, text, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.consume_interactive_lab_ai(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_interactive_lab(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_interactive_lab(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.touch_interactive_lab(uuid, text, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.consume_interactive_lab_ai(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_read_language_recording(_name text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid;
BEGIN
  BEGIN v_owner := split_part(_name, '/', 1)::uuid; EXCEPTION WHEN others THEN RETURN false; END;
  IF v_owner = auth.uid() THEN RETURN true; END IF;
  RETURN public.is_lab_teacher(auth.uid()) AND public.same_tenant(public.get_user_tenant_id(v_owner));
END $$;

CREATE POLICY "Learners upload own language recordings" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'language-lab-recordings' AND split_part(name, '/', 1) = auth.uid()::text);
CREATE POLICY "Learners and centre teachers play language recordings" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'language-lab-recordings' AND public.can_read_language_recording(name));
CREATE POLICY "Learners delete own language recordings" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'language-lab-recordings' AND split_part(name, '/', 1) = auth.uid()::text);
REVOKE ALL ON FUNCTION public.is_lab_teacher(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_lab_participant(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_read_language_recording(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_lab_teacher(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_lab_participant(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_read_language_recording(text) TO authenticated, service_role;
COMMENT ON TABLE public.interactive_lab_ai_usage IS 'Daily AI coach counters; written only by the consume_interactive_lab_ai security-definer function, so no client policies are intended.';
$legacy$;
 ELSIF present<>4 THEN RAISE EXCEPTION 'Incomplete interactive lab baseline; reconcile before activating';
 END IF;
END $bootstrap$;
INSERT INTO storage.buckets(id,name,public) VALUES('language-lab-recordings','language-lab-recordings',false) ON CONFLICT(id) DO UPDATE SET public=false;
-- The link is created atomically with the lab, never by a browser table insert.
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
