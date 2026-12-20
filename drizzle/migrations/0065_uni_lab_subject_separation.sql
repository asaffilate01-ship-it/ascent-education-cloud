create table public.uni_lab_subjects(
 tenant_id uuid not null, member uuid not null references public.profiles(user_id) on delete cascade,
 persona text not null check(persona in ('student','lecturer','programme_leader','centre_director','superadmin')),
 subject text not null check(subject in ('language','tech')), enabled boolean not null,
 by_user uuid not null, changed_at timestamptz not null default now(),
 primary key(tenant_id,member,persona,subject)
);
create index uni_lab_subject_member on public.uni_lab_subjects(member);
alter table public.uni_lab_subjects enable row level security;
revoke all on public.uni_lab_subjects from public,anon,authenticated;

create function public.uni_lab_allowed(k text, teaching boolean default false, persona_filter text default null)
returns boolean language sql stable security definer set search_path='' as $$
 select unipathway_identity.session_approved() is true and exists(
 select 1 from public.uni_lab_subjects a join public.profiles f on f.user_id=a.member and f.tenant_id=a.tenant_id
 join public.user_roles r on r.user_id=f.user_id and r.role::text=a.persona and
 ((r.role::text='superadmin' and r.tenant_id is null) or (r.role::text<>'superadmin' and r.tenant_id=f.tenant_id))
 where a.member=auth.uid() and a.enabled and a.subject=k and (not teaching or a.persona<>'student')
 and (persona_filter is null or a.persona=persona_filter))
$$;
create function public.uni_lab_permissions(p_role text,p_action text default 'mine',p_member uuid default null,p_persona text default null,p_kind text default null,p_enabled boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c uuid:=public.get_user_tenant_id(auth.uid()); t uuid; owner_role boolean;
begin
 if u is null or unipathway_identity.session_approved() is not true then raise exception 'Verify session' using errcode='42501'; end if;
 if p_action='mine' and p_role is not null then
 return jsonb_build_object('member',u,'centre',c,'role',p_role,'tech',public.uni_lab_allowed('tech',false,p_role),'language',public.uni_lab_allowed('language',false,p_role));end if;
 owner_role:=exists(select 1 from public.user_roles where user_id=u and role::text='superadmin' and tenant_id is null and p_role='superadmin');
 if not owner_role and not exists(select 1 from public.user_roles where user_id=u and role::text='centre_director' and tenant_id=c and p_role='centre_director') then raise exception 'Director required' using errcode='42501';end if;
 if p_action='set' then
 select f.tenant_id into t from public.profiles f join public.user_roles r on r.user_id=f.user_id where f.user_id=p_member and f.tenant_id is not null and (owner_role or f.tenant_id=c)
 and r.role::text=p_persona and ((p_persona='superadmin' and owner_role and r.tenant_id is null) or (p_persona in ('student','lecturer','programme_leader','centre_director') and r.tenant_id=f.tenant_id));
 if t is null or p_kind is null or p_kind not in ('language','tech') or p_enabled is null then raise exception 'Invalid lab assignment' using errcode='42501';end if;
 insert into public.uni_lab_subjects(tenant_id,member,persona,subject,enabled,by_user) values(t,p_member,p_persona,p_kind,p_enabled,u)
 on conflict(tenant_id,member,persona,subject) do update set enabled=excluded.enabled,by_user=u,changed_at=now();
 return jsonb_build_object('ok',true);
 elsif p_action='roster' then
 return (select coalesce(jsonb_agg(jsonb_build_object('id',f.user_id,'centre',f.tenant_id,'name',f.full_name,'role',r.role,
 'language',exists(select 1 from public.uni_lab_subjects a where a.member=f.user_id and a.tenant_id=f.tenant_id and a.persona=r.role::text and a.subject='language' and a.enabled),
 'tech',exists(select 1 from public.uni_lab_subjects a where a.member=f.user_id and a.tenant_id=f.tenant_id and a.persona=r.role::text and a.subject='tech' and a.enabled)) order by f.full_name),'[]'::jsonb)
 from public.profiles f join public.user_roles r on r.user_id=f.user_id where f.tenant_id is not null and (owner_role or f.tenant_id=c) and
 ((r.role::text='superadmin' and owner_role and r.tenant_id is null) or (r.role::text in ('student','lecturer','programme_leader','centre_director') and r.tenant_id=f.tenant_id)));
 end if;
 raise exception 'Unknown action';
end $$;

create function public.uni_lab_session_scope(sid uuid,t uuid,teacher boolean,k text default null)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.interactive_lab_sessions s where s.id=sid and s.tenant_id=t and t=public.get_user_tenant_id(auth.uid()) and (k is null or s.kind=k)
 and public.uni_lab_allowed(s.kind,teacher) and (not teacher or s.created_by=auth.uid()))
$$;
revoke all on function public.uni_lab_allowed(text,boolean,text),public.uni_lab_permissions(text,text,uuid,text,text,boolean),public.uni_lab_session_scope(uuid,uuid,boolean,text) from public,anon;
grant execute on function public.uni_lab_allowed(text,boolean,text),public.uni_lab_permissions(text,text,uuid,text,text,boolean),public.uni_lab_session_scope(uuid,uuid,boolean,text) to authenticated;

create policy subject_session_read on public.interactive_lab_sessions as restrictive for select to authenticated using
(tenant_id=public.get_user_tenant_id(auth.uid()) and public.uni_lab_allowed(kind) and (public.is_lab_participant(id) or (created_by=auth.uid() and public.uni_lab_allowed(kind,true))));
create policy subject_session_open on public.interactive_lab_sessions as restrictive for insert to authenticated with check(public.uni_lab_allowed(kind,true));
create policy subject_session_manage on public.interactive_lab_sessions as restrictive for update to authenticated using(created_by=auth.uid() and public.uni_lab_allowed(kind,true)) with check(created_by=auth.uid() and public.uni_lab_allowed(kind,true));
create policy subject_roster_read on public.interactive_lab_participants as restrictive for select to authenticated using(public.uni_lab_session_scope(session_id,tenant_id,user_id<>auth.uid()));
create policy subject_roster_edit on public.interactive_lab_participants as restrictive for update to authenticated using(public.uni_lab_session_scope(session_id,tenant_id,true));
create policy subject_work_read on public.interactive_lab_attempts as restrictive for select to authenticated using
(tenant_id=public.get_user_tenant_id(auth.uid()) and ((user_id=auth.uid() and public.uni_lab_allowed(lab_kind)) or public.uni_lab_session_scope(session_id,tenant_id,true,lab_kind)));
create policy subject_work_write on public.interactive_lab_attempts as restrictive for insert to authenticated with check
(public.uni_lab_allowed(lab_kind) and (audio_path is null or lab_kind='language') and (session_id is null or public.uni_lab_session_scope(session_id,tenant_id,false,lab_kind)));
create policy subject_work_review on public.interactive_lab_attempts as restrictive for update to authenticated using(public.uni_lab_session_scope(session_id,tenant_id,true,lab_kind));
create policy subject_audio_write on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'language-lab-recordings' or public.uni_lab_allowed('language'));
create policy subject_audio_read on storage.objects as restrictive for select to authenticated using(bucket_id<>'language-lab-recordings' or
 (public.uni_lab_allowed('language') and (split_part(name,'/',1)=auth.uid()::text or exists(select 1 from public.interactive_lab_attempts a where a.audio_path=objects.name and a.lab_kind='language' and public.uni_lab_session_scope(a.session_id,a.tenant_id,true,'language')))));

CREATE OR REPLACE FUNCTION public.get_uni_lab_lesson(p_lab uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE l public.uni_lesson_labs;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required';END IF;
 SELECT * INTO l FROM public.uni_lesson_labs WHERE lab_id=p_lab;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF NOT public.uni_lab_session_scope(p_lab,l.tenant_id,true) OR l.tenant_id IS DISTINCT FROM public.get_user_tenant_id(auth.uid()) OR NOT public.uni_calendar_manage(l.lesson_id) THEN RAISE EXCEPTION 'Assigned educator required' USING ERRCODE='42501';END IF;
 RETURN l.lesson_id;
END $function$;

CREATE OR REPLACE FUNCTION public.get_uni_lesson_labs(p_lesson uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 FROM public.uni_lesson_labs l JOIN public.interactive_lab_sessions lab ON lab.id=l.lab_id AND lab.tenant_id=l.tenant_id AND lab.kind=l.kind WHERE public.uni_lab_allowed(lab.kind,manager) AND (NOT manager OR lab.created_by=auth.uid()) AND l.lesson_id=s.id AND l.tenant_id=s.tenant_id),'[]'::jsonb));
END $function$;

CREATE OR REPLACE FUNCTION public.join_interactive_lab(p_code text, p_location text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_session public.interactive_lab_sessions; v_name text; v_tenant uuid := public.get_user_tenant_id(auth.uid());
BEGIN
  IF auth.uid() IS NULL OR v_tenant IS NULL THEN RAISE EXCEPTION 'Sign in with a centre account to join'; END IF;
  IF p_location IS NULL OR p_location NOT IN ('in_class','remote') THEN RAISE EXCEPTION 'Choose in class or remote'; END IF;
  SELECT * INTO v_session FROM public.interactive_lab_sessions s
   WHERE s.join_code = upper(btrim(p_code)) AND s.status = 'live' AND s.tenant_id = v_tenant;
  IF NOT FOUND OR NOT public.uni_lab_allowed(v_session.kind) OR NOT unipathway_acl.linked_lab_joinable(v_session.id,v_tenant) THEN RAISE EXCEPTION 'No authorised live lab session matches that code'; END IF;
  IF v_session.locked AND NOT EXISTS (SELECT 1 FROM public.interactive_lab_participants p WHERE p.session_id = v_session.id AND p.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Your teacher has closed joining for this session';
  END IF;
  SELECT coalesce(nullif(btrim(pr.full_name), ''), split_part(pr.email, '@', 1), 'Student') INTO v_name
   FROM public.profiles pr WHERE pr.user_id = auth.uid() AND pr.tenant_id=v_tenant LIMIT 1;
  INSERT INTO public.interactive_lab_participants (session_id, tenant_id, user_id, display_name, location)
  VALUES (v_session.id, v_tenant, auth.uid(), left(coalesce(v_name, 'Student'), 120), p_location)
  ON CONFLICT (session_id, user_id) DO UPDATE SET location = EXCLUDED.location, last_seen = now();
  RETURN v_session.id;
END $function$;

CREATE OR REPLACE FUNCTION public.open_interactive_lab(p_kind text, p_title text)
 RETURNS interactive_lab_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tenant uuid := public.get_user_tenant_id(auth.uid());
  v_code text; v_row public.interactive_lab_sessions; i int;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
 IF public.uni_lab_allowed(p_kind,true) IS NOT TRUE THEN RAISE EXCEPTION 'Teaching assignment required' USING ERRCODE='42501';END IF;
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
END $function$;

CREATE OR REPLACE FUNCTION public.open_uni_lesson_lab(p_lesson uuid, p_kind text, p_title text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s public.live_class_sessions; l public.uni_lesson_labs; lab public.interactive_lab_sessions;
BEGIN
 IF public.uni_lab_allowed(p_kind,true) IS NOT TRUE THEN RAISE EXCEPTION 'Teaching assignment required' USING ERRCODE='42501';END IF;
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
END $function$;

CREATE OR REPLACE FUNCTION public.touch_interactive_lab(p_session uuid, p_status text, p_hand boolean, p_activity text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF p_status NOT IN ('working','stuck','done') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  UPDATE public.interactive_lab_participants p
     SET status = p_status, hand_raised = coalesce(p_hand, false),
         current_activity = left(p_activity, 80), last_seen = now()
   WHERE public.uni_lab_session_scope(p_session,p.tenant_id,false) AND p.session_id = p_session AND p.user_id = auth.uid() AND p.tenant_id=public.get_user_tenant_id(auth.uid()) AND unipathway_acl.linked_lab_joinable(p_session,p.tenant_id)
     AND EXISTS (SELECT 1 FROM public.interactive_lab_sessions s WHERE s.id = p.session_id AND s.status = 'live');
END $function$;

create function public.uni_join_subject_lab(p_code text,p_location text,p_kind text,p_role text) returns uuid language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 if p_role is null or public.uni_lab_allowed(p_kind,false,p_role) is not true then raise exception 'Assignment required' using errcode='42501';end if;
 sid:=public.join_interactive_lab(p_code,p_location);
 if not public.uni_lab_session_scope(sid,public.get_user_tenant_id(auth.uid()),false,p_kind) then raise exception 'Choose the assigned subject' using errcode='42501';end if;
 return sid;
end $$;
revoke all on function public.uni_join_subject_lab(text,text,text,text) from public,anon;
grant execute on function public.uni_join_subject_lab(text,text,text,text) to authenticated;