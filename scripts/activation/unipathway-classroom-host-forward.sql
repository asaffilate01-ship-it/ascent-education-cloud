-- Forward-only classroom host tasks; no learner roster or Microsoft account privileges.
-- Operational room support is not academic or Teams meeting authorization.
CREATE TABLE public.uni_classroom_host_assignments(
 lesson_id uuid PRIMARY KEY REFERENCES public.live_class_sessions(id),
 tenant_id uuid NOT NULL,host_id uuid NOT NULL,assigned_by uuid NOT NULL,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,room_name text NOT NULL,
 state text NOT NULL DEFAULT 'assigned' CHECK(state IN ('assigned','ready','blocked','completed','withdrawn')),
 checks jsonb NOT NULL DEFAULT '{"room":false,"display":false,"audio":false,"handoff":false}'::jsonb,
 note text NOT NULL DEFAULT '' CHECK(length(note)<=500),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_classroom_host_lookup ON public.uni_classroom_host_assignments(tenant_id,host_id,starts_at);
CREATE TABLE public.uni_classroom_host_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),lesson_id uuid NOT NULL REFERENCES public.live_class_sessions(id),
 tenant_id uuid NOT NULL,actor uuid NOT NULL,action text NOT NULL,
 before_state jsonb,after_state jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.uni_classroom_host_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_classroom_host_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_classroom_host_assignments,public.uni_classroom_host_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION unipathway_acl.valid_room_host(p_user uuid,p_tenant uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id
 WHERE p.user_id=p_user AND p.tenant_id=p_tenant AND r.role::text IN ('lecturer','office_admin','secretary','programme_leader','centre_director'))
$$;
REVOKE ALL ON FUNCTION unipathway_acl.valid_room_host(uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.get_uni_room_host_plan(p_lesson uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; h public.uni_classroom_host_assignments; candidates jsonb;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.uni_calendar_manage(p_lesson) OR s.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 IF s.delivery_mode='online' THEN RETURN jsonb_build_object('applicable',false,'assignment',NULL,'candidates','[]'::jsonb);END IF;
 SELECT * INTO h FROM public.uni_classroom_host_assignments WHERE lesson_id=s.id AND tenant_id=s.tenant_id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.user_id,'name',coalesce(p.full_name,'Centre staff')) ORDER BY p.full_name,p.user_id),'[]'::jsonb) INTO candidates
 FROM public.profiles p WHERE p.tenant_id=s.tenant_id AND unipathway_acl.valid_room_host(p.user_id,s.tenant_id);
 RETURN jsonb_build_object('applicable',true,'editable',s.status IN ('scheduled','live') AND s.ends_at>now(),'candidates',candidates,
 'assignment',CASE WHEN h.lesson_id IS NULL THEN NULL ELSE jsonb_build_object('host_id',h.host_id,'revision',h.revision,'state',h.state,'checks',h.checks,'note',h.note,'updated_at',h.updated_at,
 'current',h.starts_at=s.starts_at AND h.ends_at=s.ends_at AND h.room_name=s.room_name AND unipathway_acl.valid_room_host(h.host_id,s.tenant_id)) END);
END $$;
CREATE FUNCTION public.assign_uni_room_host(p_lesson uuid,p_host uuid,p_revision integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions; h public.uni_classroom_host_assignments; saved public.uni_classroom_host_assignments;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson;
 IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.uni_calendar_manage(p_lesson) OR s.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) THEN RAISE EXCEPTION 'Assigned educator required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.tenant_id::text,654));
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson FOR UPDATE;
 IF NOT public.uni_calendar_manage(p_lesson) OR s.delivery_mode NOT IN ('hybrid','in_class') OR s.room_name IS NULL OR s.status NOT IN ('scheduled','live') OR s.ends_at<=now() THEN RAISE EXCEPTION 'Active physical or hybrid lesson required';END IF;
 SELECT * INTO h FROM public.uni_classroom_host_assignments WHERE lesson_id=s.id FOR UPDATE;
 IF p_revision IS NULL OR coalesce(h.revision,0)<>p_revision THEN RAISE EXCEPTION 'Assignment changed; refresh';END IF;
 IF p_host IS NULL THEN
  IF h.lesson_id IS NULL OR h.state='withdrawn' THEN RAISE EXCEPTION 'No active host to withdraw';END IF;
  UPDATE public.uni_classroom_host_assignments SET state='withdrawn',revision=revision+1,updated_at=now() WHERE lesson_id=s.id RETURNING * INTO saved;
 ELSE
  IF NOT unipathway_acl.valid_room_host(p_host,s.tenant_id) THEN RAISE EXCEPTION 'Eligible staff member in this centre required';END IF;
  IF EXISTS(SELECT 1 FROM public.uni_classroom_host_assignments x JOIN public.live_class_sessions c ON c.id=x.lesson_id AND c.tenant_id=x.tenant_id
   WHERE x.tenant_id=s.tenant_id AND x.host_id=p_host AND x.lesson_id<>s.id AND x.state<>'withdrawn' AND c.status NOT IN ('cancelled','deleted')
   AND tstzrange(c.starts_at-interval '20 minutes',c.ends_at,'[)')&&tstzrange(s.starts_at-interval '20 minutes',s.ends_at,'[)')) THEN RAISE EXCEPTION 'Host has an overlapping room assignment';END IF;
  INSERT INTO public.uni_classroom_host_assignments(lesson_id,tenant_id,host_id,assigned_by,starts_at,ends_at,room_name)
  VALUES(s.id,s.tenant_id,p_host,auth.uid(),s.starts_at,s.ends_at,s.room_name)
  ON CONFLICT(lesson_id) DO UPDATE SET host_id=EXCLUDED.host_id,assigned_by=auth.uid(),starts_at=s.starts_at,ends_at=s.ends_at,room_name=s.room_name,state='assigned',
   checks='{"room":false,"display":false,"audio":false,"handoff":false}'::jsonb,note='',revision=uni_classroom_host_assignments.revision+1,updated_at=now()
  RETURNING * INTO saved;
 END IF;
 INSERT INTO public.uni_classroom_host_audit(lesson_id,tenant_id,actor,action,before_state,after_state) VALUES(s.id,s.tenant_id,auth.uid(),CASE WHEN p_host IS NULL THEN 'withdraw' ELSE 'assign' END,CASE WHEN h.lesson_id IS NULL THEN NULL ELSE to_jsonb(h) END,to_jsonb(saved));
 RETURN saved.revision;
END $$;
CREATE FUNCTION public.get_my_uni_room_hosts() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT unipathway_acl.valid_room_host(auth.uid(),t) THEN RAISE EXCEPTION 'Verified centre host required';END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.starts_at,q.lesson_id) FROM (
 SELECT s.id lesson_id,s.tenant_id,s.title,s.starts_at,s.ends_at,s.room_name,s.delivery_mode,
 h.revision,h.state,h.checks,h.note,
 (s.starts_at=h.starts_at AND s.ends_at=h.ends_at AND s.room_name=h.room_name) current,
 (s.status IN ('scheduled','live') AND s.ends_at+interval '30 minutes'>now() AND s.starts_at=h.starts_at AND s.ends_at=h.ends_at AND s.room_name=h.room_name) editable
 FROM public.uni_classroom_host_assignments h JOIN public.live_class_sessions s ON s.id=h.lesson_id AND s.tenant_id=h.tenant_id
 WHERE h.tenant_id=t AND h.host_id=auth.uid() AND h.state<>'withdrawn' AND s.status NOT IN ('cancelled','deleted') AND s.delivery_mode IN ('hybrid','in_class')
 AND s.ends_at>=now()-interval '7 days' AND s.starts_at<=now()+interval '30 days' ORDER BY s.starts_at,s.id LIMIT 100
 )q),'[]'::jsonb);
END $$;
CREATE FUNCTION public.save_my_uni_room_host(p_lesson uuid,p_revision integer,p_state text,p_checks jsonb,p_note text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.live_class_sessions;h public.uni_classroom_host_assignments;saved public.uni_classroom_host_assignments; k text;
BEGIN
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson;
 IF auth.uid() IS NULL OR s.id IS NULL OR s.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) OR NOT unipathway_acl.valid_room_host(auth.uid(),s.tenant_id) THEN RAISE EXCEPTION 'Verified centre host required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.tenant_id::text,654));
 SELECT * INTO s FROM public.live_class_sessions WHERE id=p_lesson FOR UPDATE;
 SELECT * INTO h FROM public.uni_classroom_host_assignments WHERE lesson_id=s.id AND tenant_id=s.tenant_id FOR UPDATE;
 IF h.host_id IS DISTINCT FROM auth.uid() OR h.state IN ('withdrawn','completed') OR h.revision IS DISTINCT FROM p_revision OR h.starts_at IS DISTINCT FROM s.starts_at OR h.ends_at IS DISTINCT FROM s.ends_at OR h.room_name IS DISTINCT FROM s.room_name OR s.status NOT IN ('scheduled','live') OR s.delivery_mode NOT IN ('hybrid','in_class') OR now()>s.ends_at+interval '30 minutes' THEN RAISE EXCEPTION 'Current host assignment required; refresh';END IF;
 IF p_state IS NULL OR p_state NOT IN ('assigned','ready','blocked','completed') OR p_note IS NULL OR length(p_note)>500 OR p_checks IS NULL OR jsonb_typeof(p_checks)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p_checks))<>4 THEN RAISE EXCEPTION 'Invalid readiness report';END IF;
 FOREACH k IN ARRAY ARRAY['room','display','audio','handoff'] LOOP
  IF jsonb_typeof(p_checks->k) IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Invalid readiness check';END IF;
 END LOOP;
 IF p_state IN ('ready','completed') AND (p_checks<>'{"room":true,"display":true,"audio":true,"handoff":true}'::jsonb OR now()<s.starts_at-interval '20 minutes') THEN RAISE EXCEPTION 'All checks and scheduled preparation window required';END IF;
 IF p_state='completed' AND (now()<s.starts_at OR h.state<>'ready') THEN RAISE EXCEPTION 'Confirm readiness and start the lesson first';END IF;
 IF p_state='blocked' AND length(btrim(p_note))<5 THEN RAISE EXCEPTION 'Describe the operational blocker';END IF;
 UPDATE public.uni_classroom_host_assignments SET state=p_state,checks=p_checks,note=btrim(p_note),revision=revision+1,updated_at=now() WHERE lesson_id=s.id RETURNING * INTO saved;
 INSERT INTO public.uni_classroom_host_audit(lesson_id,tenant_id,actor,action,before_state,after_state) VALUES(s.id,s.tenant_id,auth.uid(),'host_report',to_jsonb(h),to_jsonb(saved));
 RETURN saved.revision;
END $$;
REVOKE ALL ON FUNCTION public.get_uni_room_host_plan(uuid),public.assign_uni_room_host(uuid,uuid,integer),public.get_my_uni_room_hosts(),public.save_my_uni_room_host(uuid,integer,text,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_uni_room_host_plan(uuid),public.assign_uni_room_host(uuid,uuid,integer),public.get_my_uni_room_hosts(),public.save_my_uni_room_host(uuid,integer,text,jsonb,text) TO authenticated;
