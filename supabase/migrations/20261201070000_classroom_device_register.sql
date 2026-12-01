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
