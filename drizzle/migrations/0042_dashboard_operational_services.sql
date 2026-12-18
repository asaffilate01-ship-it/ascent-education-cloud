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
-- Forward candidate: do not replay or execute in Lovable without recorded migration,
-- schema verification, backup and authorisation. Gates default off.
-- Privileged RPCs bypass ordinary table RLS. Install the identity foundation
-- before this candidate and deny inactive or unapproved institutional sessions.
do $identity_preflight$
begin
 if to_regprocedure('public.unipathway_institutional_access()') is null
 or to_regclass('public.tenants') is null
 then raise exception 'Institutional access and tenant foundations required';end if;
end $identity_preflight$;
create schema if not exists uni_agent_network;
revoke all on schema uni_agent_network from public,anon,authenticated;
create table if not exists uni_agent_network.gates(tenant_id uuid primary key, enabled boolean not null default false);
create table if not exists uni_agent_network.entries(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,agent_id uuid not null,
 kind text not null check(kind in ('school','college','academy','sub_agent','other')),
 name text not null check(length(name) between 2 and 160),city text not null default '',
 created_at timestamptz not null default now(),unique(tenant_id,agent_id,id));
create table if not exists uni_agent_network.referrals(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,agent_id uuid not null,
 partner_id uuid,student_name text not null,contact_email text not null,contact_phone text not null,
 programme text not null,contact_kind text not null check(contact_kind in ('adult_student','parent_guardian')),
 consent_reference text not null,consent_at timestamptz not null default now(),
 state text not null default 'submitted' check(state in ('submitted','accepted','declined')),
 application_id uuid unique,reviewed_by uuid,reviewed_at timestamptz,review_note text,
 created_at timestamptz not null default now(),
 foreign key(tenant_id,agent_id,partner_id) references uni_agent_network.entries(tenant_id,agent_id,id),
 check((state='accepted')=(application_id is not null)));
create table if not exists uni_agent_network.expenses(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,agent_id uuid not null,
 label text not null,amount_pkr numeric(14,2) not null check(amount_pkr>0),expense_date date not null,
 created_at timestamptz not null default now());
create table if not exists uni_agent_network.recommendations(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,agent_id uuid not null,
 subject text not null,detail text not null,created_at timestamptz not null default now());
create table if not exists uni_agent_network.requests(
 tenant_id uuid not null,actor_id uuid not null,request_id uuid not null,action text not null,payload jsonb not null,
 result_id uuid not null,created_at timestamptz not null default now(),primary key(tenant_id,actor_id,request_id));
create index if not exists uni_agent_referral_review_idx on uni_agent_network.referrals(tenant_id,state,created_at);
create index if not exists uni_agent_entries_owner_idx on uni_agent_network.entries(tenant_id,agent_id);
alter table uni_agent_network.gates enable row level security;
alter table uni_agent_network.entries enable row level security;
alter table uni_agent_network.referrals enable row level security;
alter table uni_agent_network.expenses enable row level security;
alter table uni_agent_network.recommendations enable row level security;
alter table uni_agent_network.requests enable row level security;
revoke all on all tables in schema uni_agent_network from public,anon,authenticated;
grant usage on schema uni_agent_network to service_role;
grant select,insert,update on uni_agent_network.gates to service_role;
-- Exact tenant memberships, not a role supplied by an arbitrary client.
create or replace function uni_agent_network.actor(p_tenant uuid,p_role text)
returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or p_tenant is null or p_role is null or p_role not in ('agent','centre_director','admissions_admin','finance_officer')
 or public.unipathway_institutional_access() is distinct from true
 or not exists(select 1 from public.tenants t where t.id=p_tenant and t.slug='unipathway' and t.status::text='active')
 or (select count(*) from public.profiles p2 where p2.user_id=u)<>1
 or not exists(select 1 from public.user_roles r where r.user_id=u and r.tenant_id=p_tenant and r.role::text=p_role)
 or not exists(select 1 from public.profiles p where p.user_id=u and p.tenant_id=p_tenant)
 then raise exception 'Verified centre membership required' using errcode='42501'; end if;
 return u;
end $$;
revoke all on function uni_agent_network.actor(uuid,text) from public,anon,authenticated;
create or replace function public.get_uni_agent_network(p_tenant uuid,p_role text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
declare enabled boolean:=exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled);
declare commissions jsonb:=null;
begin
 if not enabled then return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'enabled',false); end if;
 if p_role='agent' and to_regclass('public.centre_fee_commission_lines') is not null and to_regclass('public.centre_fee_referrers') is not null then
  execute 'select case when count(distinct r.id)=1 then jsonb_build_object(''approved'',coalesce(sum(l.signed_pkr) filter(where l.status=''approved''),0)::text,''paid'',coalesce(sum(l.signed_pkr) filter(where l.status=''paid''),0)::text) else null end from public.centre_fee_referrers r left join public.centre_fee_commission_lines l on l.payee_referrer_id=r.id and l.tenant_id=r.tenant_id and l.kind=''direct'' and l.bps=500 where r.tenant_id=$1 and r.user_id=$2 and r.designation=''referrer'' and r.active and r.direct_bps=500' into commissions using p_tenant,u;
 end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'enabled',true,
  'entries',case when p_role='agent' then coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from (select id,kind,name,city,created_at from uni_agent_network.entries where tenant_id=p_tenant and agent_id=u order by created_at desc,id limit 101)e),'[]'::jsonb) else '[]'::jsonb end,
  'referrals',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (select id,agent_id,partner_id,student_name,contact_kind,programme,state,application_id,case when p_role='agent' then null else review_note end as review_note,created_at from uni_agent_network.referrals where tenant_id=p_tenant and (p_role<>'agent' or agent_id=u) and p_role<>'finance_officer' order by created_at desc,id limit 101)r),'[]'::jsonb),
  'recommendations',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (select id,agent_id,subject,detail,created_at from uni_agent_network.recommendations where tenant_id=p_tenant and (p_role<>'agent' or agent_id=u) and p_role<>'finance_officer' order by created_at desc,id limit 101)r),'[]'::jsonb),
  'expenses',case when p_role='agent' then coalesce((select jsonb_agg(to_jsonb(e) order by e.expense_date desc) from (select id,label,amount_pkr::text,expense_date from uni_agent_network.expenses where tenant_id=p_tenant and agent_id=u order by expense_date desc,id limit 101)e),'[]'::jsonb) else '[]'::jsonb end,
  'expense_total',case when p_role='agent' then (select coalesce(sum(amount_pkr),0)::text from uni_agent_network.expenses where tenant_id=p_tenant and agent_id=u) else null end,
  'commissions',commissions);
end $$;
revoke all on function public.get_uni_agent_network(uuid,text) from public,anon,authenticated;
grant execute on function public.get_uni_agent_network(uuid,text) to authenticated;
create or replace function public.manage_uni_agent_network(p_tenant uuid,p_role text,p_request uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
declare prior uni_agent_network.requests; rid uuid; r uni_agent_network.referrals; aid uuid;
declare name text; email text; phone text; course text; kind text; partner uuid; note text; amount numeric; d date;
begin
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) then raise exception 'Network not enabled' using errcode='42501'; end if;
 if p_request is null or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>12000 then raise exception 'Invalid request'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||u::text||p_request::text,0));
 select * into prior from uni_agent_network.requests where tenant_id=p_tenant and actor_id=u and request_id=p_request;
 if found then
  if prior.action<>p_action or prior.payload<>p_payload then raise exception 'Request already used with different details'; end if;
  return jsonb_build_object('tenant',p_tenant,'actor',u,'request',p_request,'id',prior.result_id);
 end if;
 if p_role='agent' and p_action='partner' then
  name:=btrim(coalesce(p_payload->>'name','')); kind:=p_payload->>'kind';
  if length(name) not between 2 and 160 or kind is null or kind not in ('school','college','academy','sub_agent','other') or length(coalesce(p_payload->>'city',''))>100 then raise exception 'Invalid organisation'; end if;
  insert into uni_agent_network.entries(tenant_id,agent_id,kind,name,city) values(p_tenant,u,kind,name,btrim(coalesce(p_payload->>'city',''))) returning id into rid;
 elsif p_role='agent' and p_action='refer' then
  name:=btrim(coalesce(p_payload->>'name',''));email:=lower(btrim(coalesce(p_payload->>'email','')));phone:=btrim(coalesce(p_payload->>'phone',''));course:=btrim(coalesce(p_payload->>'programme',''));kind:=p_payload->>'contact_kind';note:=btrim(coalesce(p_payload->>'consent_reference',''));
  if length(name) not between 2 and 120 or length(email)>200 or email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(phone)>40 or length(course) not between 2 and 160 or kind is null or kind not in ('adult_student','parent_guardian') or length(note) not between 8 and 200 or p_payload->>'consent' is distinct from 'true' then raise exception 'Valid adult or guardian consent and contact required'; end if;
  partner:=nullif(p_payload->>'partner_id','')::uuid;
  if partner is not null and not exists(select 1 from uni_agent_network.entries e where e.id=partner and e.tenant_id=p_tenant and e.agent_id=u) then raise exception 'Recruitment source unavailable' using errcode='42501'; end if;
  -- Centre-wide duplicate prevention on matching learner name and contact; never reveal the other agent.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||lower(name)||email,1));
  if exists(select 1 from uni_agent_network.referrals x where x.tenant_id=p_tenant and lower(x.student_name)=lower(name) and x.contact_email=email and x.state<>'declined') then raise exception 'Referral requires centre duplicate review'; end if;
  insert into uni_agent_network.referrals(tenant_id,agent_id,partner_id,student_name,contact_email,contact_phone,programme,contact_kind,consent_reference)
   values(p_tenant,u,partner,name,email,phone,course,kind,note) returning id into rid;
 elsif p_role='agent' and p_action='expense' then
  name:=btrim(coalesce(p_payload->>'label',''));amount:=(p_payload->>'amount')::numeric;d:=(p_payload->>'date')::date;
  if length(name) not between 2 and 160 or amount is null or amount<=0 or amount>100000000 or amount<>round(amount,2) or d is null or d>current_date then raise exception 'Invalid expense'; end if;
  insert into uni_agent_network.expenses(tenant_id,agent_id,label,amount_pkr,expense_date) values(p_tenant,u,name,amount,d) returning id into rid;
 elsif p_role='agent' and p_action='recommend' then
  name:=btrim(coalesce(p_payload->>'subject',''));note:=btrim(coalesce(p_payload->>'detail',''));
  if length(name) not between 2 and 120 or length(note) not between 10 and 2000 then raise exception 'Invalid recommendation'; end if;
  insert into uni_agent_network.recommendations(tenant_id,agent_id,subject,detail) values(p_tenant,u,name,note) returning id into rid;
 elsif p_role in ('centre_director','admissions_admin') and p_action in ('accept','decline') then
  note:=btrim(coalesce(p_payload->>'note',''));
  if length(note) not between 10 and 500 then raise exception 'Reviewed decision reference required'; end if;
  select * into r from uni_agent_network.referrals x where x.id=(p_payload->>'id')::uuid and x.tenant_id=p_tenant for update;
  if not found or r.state<>'submitted' then raise exception 'Referral unavailable for review'; end if;
  if p_action='accept' then
   if p_payload->>'reviewed_consent' is distinct from 'true' then raise exception 'Confirm reviewed contact permission'; end if;
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||lower(r.student_name)||r.contact_email,1));
   if exists(select 1 from public.applications a where a.tenant_id=p_tenant and lower(btrim(a.student_name))=lower(r.student_name) and lower(btrim(a.email))=r.contact_email) then raise exception 'Existing application requires separate attribution review'; end if;
   insert into public.applications(tenant_id,agent_id,student_name,email,phone,programme_name,source,notes,stage)
    values(p_tenant,r.agent_id,r.student_name,r.contact_email,r.contact_phone,r.programme,'agent_referral','Recruitment referral '||r.id::text||'; contact type: '||r.contact_kind||'. Confirm identity, consent, interview and documents separately.','lead') returning id into aid;
  end if;
  update uni_agent_network.referrals set state=case when p_action='accept' then 'accepted' else 'declined' end,application_id=aid,reviewed_by=u,reviewed_at=now(),review_note=note where id=r.id;
  rid:=r.id;
 else raise exception 'Action not authorised' using errcode='42501'; end if;
 insert into uni_agent_network.requests(tenant_id,actor_id,request_id,action,payload,result_id) values(p_tenant,u,p_request,p_action,p_payload,rid);
 return jsonb_build_object('tenant',p_tenant,'actor',u,'request',p_request,'id',rid);
end $$;
revoke all on function public.manage_uni_agent_network(uuid,text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.manage_uni_agent_network(uuid,text,uuid,text,jsonb) to authenticated;
-- Review-specific contact details are not returned in bulk or to other agents.
create or replace function public.get_uni_agent_referral_review(p_tenant uuid,p_role text,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role); r uni_agent_network.referrals;
begin
 if p_role not in ('centre_director','admissions_admin') or not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) then raise exception 'Review unavailable' using errcode='42501'; end if;
 select * into r from uni_agent_network.referrals x where x.tenant_id=p_tenant and x.id=p_id;
 if not found then raise exception 'Review unavailable'; end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'id',r.id,'name',r.student_name,'email',r.contact_email,'phone',r.contact_phone,'contact_kind',r.contact_kind,'consent_reference',r.consent_reference,'consent_at',r.consent_at,'state',r.state);
end $$;
revoke all on function public.get_uni_agent_referral_review(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.get_uni_agent_referral_review(uuid,text,uuid) to authenticated;
-- Source-only managed forward specification. No live schema install or seed.
DO $preflight$
BEGIN
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL
 OR to_regclass('public.tenants') IS NULL OR to_regclass('public.profiles') IS NULL OR to_regclass('public.user_roles') IS NULL
 THEN RAISE EXCEPTION 'Verified institutional identity foundation required'; END IF;
 IF to_regnamespace('uni_workforce') IS NOT NULL THEN RAISE EXCEPTION 'Existing workforce register requires reconciliation'; END IF;
END $preflight$;
CREATE SCHEMA uni_workforce;
REVOKE ALL ON SCHEMA uni_workforce FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE uni_workforce.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id), enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE uni_workforce.projects(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),created_by uuid NOT NULL,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 5 AND 160),
 organisation_label text NOT NULL CHECK(length(btrim(organisation_label)) BETWEEN 2 AND 160),
 sector text NOT NULL CHECK(sector IN ('technology','finance','manufacturing','education','hospitality','energy','community')),
 funding_route text NOT NULL CHECK(funding_route IN ('employer','csr','development','cofunded','unconfirmed')),
 learner_target integer NOT NULL CHECK(learner_target BETWEEN 1 AND 10000),
 teaching_weeks integer NOT NULL CHECK(teaching_weeks BETWEEN 1 AND 52),
 weekly_hours integer NOT NULL CHECK(weekly_hours BETWEEN 1 AND 40),
 completion_target integer NOT NULL CHECK(completion_target BETWEEN 0 AND 100),
 stage text NOT NULL DEFAULT 'prospect' CHECK(stage IN ('prospect','scoping','due_diligence','contract_review','delivery_planning','closed','withdrawn')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_workforce_projects_centre ON uni_workforce.projects(tenant_id,updated_at DESC,id);
CREATE TABLE uni_workforce.events(
 project_id uuid NOT NULL REFERENCES uni_workforce.projects(id),revision integer NOT NULL,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor uuid NOT NULL,
 from_stage text,to_stage text NOT NULL,review_reference text,recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(project_id,revision)
);
ALTER TABLE uni_workforce.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_workforce.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_workforce.events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA uni_workforce FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION uni_workforce.actor(p_tenant uuid,p_role text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL OR p_tenant IS NULL OR p_role IS NULL OR p_role NOT IN ('centre_director','admissions_admin')
 OR public.unipathway_institutional_access() IS DISTINCT FROM TRUE
 OR NOT EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.slug='unipathway' AND t.status::text='active')
 OR (SELECT count(*) FROM public.profiles p WHERE p.user_id=u)<>1
 OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=u AND p.tenant_id=p_tenant)
 OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=u AND r.tenant_id=p_tenant AND r.role::text=p_role)
 THEN RAISE EXCEPTION 'Verified institutional centre role required' USING ERRCODE='42501'; END IF;
 RETURN u;
END $fn$;
REVOKE ALL ON FUNCTION uni_workforce.actor(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_uni_workforce_projects(p_tenant uuid,p_role text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,p_role);
DECLARE active boolean:=EXISTS(SELECT 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled);
BEGIN
 RETURN jsonb_build_object('version','unipathway-workforce-v1','tenant',p_tenant,'actor',u,'role',p_role,'enabled',active,
 'items',CASE WHEN NOT active THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC,r.id) FROM (
 SELECT id,title,organisation_label,sector,funding_route,learner_target,teaching_weeks,weekly_hours,completion_target,stage,revision,updated_at
 FROM uni_workforce.projects WHERE tenant_id=p_tenant ORDER BY updated_at DESC,id LIMIT 51
 )r),'[]'::jsonb) END);
END $fn$;
REVOKE ALL ON FUNCTION public.get_uni_workforce_projects(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_uni_workforce_projects(uuid,text) TO authenticated;

-- Fixed idempotency key and immutable planning fields. No client-supplied
-- stage, approval, user, timestamp, funds-received or outcome assertions.
CREATE FUNCTION public.create_uni_workforce_project(p_tenant uuid,p_request uuid,p_payload jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,'centre_director'); r uni_workforce.projects; inserted uuid;
DECLARE title_value text;organisation_value text; sector_value text;funding_value text;
DECLARE learners integer;weeks integer;hours integer;target integer;
BEGIN
 PERFORM 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workforce project register is disabled'; END IF;
 IF p_request IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
 OR NOT (p_payload ?& ARRAY['title','organisation_label','sector','funding_route','learner_target','teaching_weeks','weekly_hours','completion_target'])
 OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>8
 OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) e WHERE e.key IN ('title','organisation_label','sector','funding_route') AND jsonb_typeof(e.value)<>'string')
 OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) e WHERE e.key IN ('learner_target','teaching_weeks','weekly_hours','completion_target') AND (jsonb_typeof(e.value)<>'number' OR e.value::text !~ '^(0|[1-9][0-9]{0,4})$'))
 THEN RAISE EXCEPTION 'Invalid bounded planning brief'; END IF;
 title_value:=btrim(p_payload->>'title');organisation_value:=btrim(p_payload->>'organisation_label');sector_value:=p_payload->>'sector';funding_value:=p_payload->>'funding_route';
 learners:=(p_payload->>'learner_target')::integer;weeks:=(p_payload->>'teaching_weeks')::integer;hours:=(p_payload->>'weekly_hours')::integer;target:=(p_payload->>'completion_target')::integer;
 IF title_value ~ '[[:cntrl:]]' OR organisation_value ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'Invalid planning labels'; END IF;
 INSERT INTO uni_workforce.projects(id,tenant_id,created_by,title,organisation_label,sector,funding_route,learner_target,teaching_weeks,weekly_hours,completion_target)
 VALUES(p_request,p_tenant,u,title_value,organisation_value,sector_value,funding_value,learners,weeks,hours,target)
 ON CONFLICT(id) DO NOTHING RETURNING id INTO inserted;
 IF inserted IS NOT NULL THEN
  INSERT INTO uni_workforce.events(project_id,revision,tenant_id,actor,from_stage,to_stage) VALUES(inserted,1,p_tenant,u,NULL,'prospect');
  RETURN inserted;
 END IF;
 SELECT * INTO r FROM uni_workforce.projects WHERE id=p_request AND tenant_id=p_tenant AND created_by=u;
 IF NOT FOUND OR (r.title,r.organisation_label,r.sector,r.funding_route,r.learner_target,r.teaching_weeks,r.weekly_hours,r.completion_target)
 IS DISTINCT FROM (title_value,organisation_value,sector_value,funding_value,learners,weeks,hours,target)
 THEN RAISE EXCEPTION 'Planning request conflict; refresh register'; END IF;
 RETURN r.id;
END $fn$;
REVOKE ALL ON FUNCTION public.create_uni_workforce_project(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_uni_workforce_project(uuid,uuid,jsonb) TO authenticated;

-- Project workflow only, not a funding award, executed contract or outcome.
CREATE FUNCTION public.advance_uni_workforce_project(p_tenant uuid,p_project uuid,p_revision integer,p_stage text,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,'centre_director'); r uni_workforce.projects;
BEGIN
 PERFORM 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workforce project register is disabled'; END IF;
 IF p_revision IS NULL OR p_revision<1 OR p_stage IS NULL OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 8 AND 240
 OR p_reference ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'Reviewed stage reference required'; END IF;
 SELECT * INTO r FROM uni_workforce.projects WHERE id=p_project AND tenant_id=p_tenant FOR UPDATE;
 IF NOT FOUND OR r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Refresh project revision'; END IF;
 IF NOT ((r.stage='prospect' AND p_stage='scoping') OR (r.stage='scoping' AND p_stage='due_diligence')
 OR (r.stage='due_diligence' AND p_stage='contract_review') OR (r.stage='contract_review' AND p_stage='delivery_planning')
 OR (r.stage='delivery_planning' AND p_stage='closed') OR (r.stage NOT IN ('closed','withdrawn') AND p_stage='withdrawn'))
 THEN RAISE EXCEPTION 'Invalid workforce stage transition'; END IF;
 INSERT INTO uni_workforce.events(project_id,revision,tenant_id,actor,from_stage,to_stage,review_reference)
 VALUES(r.id,r.revision+1,p_tenant,u,r.stage,p_stage,btrim(p_reference));
 UPDATE uni_workforce.projects SET revision=r.revision+1,stage=p_stage,updated_at=now() WHERE id=r.id AND tenant_id=p_tenant;
 RETURN jsonb_build_object('id',r.id,'revision',r.revision+1,'stage',p_stage);
END $fn$;
REVOKE ALL ON FUNCTION public.advance_uni_workforce_project(uuid,uuid,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.advance_uni_workforce_project(uuid,uuid,integer,text,text) TO authenticated;
-- Source-only managed extension. No project, funding or outcome approval.
DO $preflight$
BEGIN
 IF to_regprocedure('uni_workforce.actor(uuid,text)') IS NULL
 OR to_regclass('uni_workforce.projects') IS NULL OR to_regclass('uni_workforce.gates') IS NULL
 THEN RAISE EXCEPTION 'Verified workforce project foundation required'; END IF;
 IF to_regclass('uni_workforce.evidence_reviews') IS NOT NULL OR to_regclass('uni_workforce.evidence_gates') IS NOT NULL
 OR to_regprocedure('public.get_uni_workforce_evidence(uuid,text,uuid)') IS NOT NULL
 THEN RAISE EXCEPTION 'Existing evidence extension requires reconciliation'; END IF;
END $preflight$;
CREATE TABLE uni_workforce.evidence_gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE uni_workforce.evidence_reviews(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 project_id uuid NOT NULL REFERENCES uni_workforce.projects(id),
 evidence_kind text NOT NULL CHECK(evidence_kind IN ('demand','curriculum','partner','funding','safeguarding','delivery','outcomes')),
 revision integer NOT NULL CHECK(revision>0),
 project_revision integer NOT NULL CHECK(project_revision>0),
 state text NOT NULL CHECK(state IN ('reviewed','needs_action','withdrawn')),
 review_reference text NOT NULL CHECK(length(btrim(review_reference)) BETWEEN 8 AND 240),
 reviewed_by uuid NOT NULL,reviewed_at timestamptz NOT NULL DEFAULT now(),
 valid_until date,
 PRIMARY KEY(project_id,evidence_kind,revision),
 CHECK((state='reviewed')=(valid_until IS NOT NULL))
);
ALTER TABLE uni_workforce.evidence_gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_workforce.evidence_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON uni_workforce.evidence_gates,uni_workforce.evidence_reviews FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_uni_workforce_evidence(p_tenant uuid,p_role text,p_project uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,p_role);p uni_workforce.projects;
DECLARE enabled boolean:=EXISTS(SELECT 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled)
 AND EXISTS(SELECT 1 FROM uni_workforce.evidence_gates g WHERE g.tenant_id=p_tenant AND g.enabled);
DECLARE today date:=(now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
 IF p_project IS NULL THEN RAISE EXCEPTION 'Select a project'; END IF;
 IF NOT enabled THEN
  RETURN jsonb_build_object('version','unipathway-workforce-evidence-v1','tenant',p_tenant,'actor',u,'role',p_role,'project',p_project,'project_revision',NULL,'evaluated_on',today,'enabled',false,'items','[]'::jsonb);
 END IF;
 SELECT * INTO p FROM uni_workforce.projects WHERE id=p_project AND tenant_id=p_tenant;
 IF NOT FOUND THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('version','unipathway-workforce-evidence-v1','tenant',p_tenant,'actor',u,'role',p_role,'project',p.id,'project_revision',p.revision,'evaluated_on',today,'enabled',true,
 'items',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.evidence_kind) FROM (
 SELECT DISTINCT ON (e.evidence_kind) e.evidence_kind,e.revision,e.project_revision,e.state,e.reviewed_at,e.valid_until
 FROM uni_workforce.evidence_reviews e WHERE e.project_id=p.id AND e.tenant_id=p_tenant
 ORDER BY e.evidence_kind,e.revision DESC
 ) r),'[]'::jsonb));
END $fn$;
REVOKE ALL ON FUNCTION public.get_uni_workforce_evidence(uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_uni_workforce_evidence(uuid,text,uuid) TO authenticated;

CREATE FUNCTION public.review_uni_workforce_evidence(p_tenant uuid,p_project uuid,p_project_revision integer,p_kind text,p_revision integer,p_state text,p_reference text,p_valid_until date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,'centre_director');p uni_workforce.projects;r uni_workforce.evidence_reviews;
DECLARE next_revision integer;today date:=(now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
 PERFORM 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workforce project register disabled'; END IF;
 PERFORM 1 FROM uni_workforce.evidence_gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Evidence reviews disabled'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('demand','curriculum','partner','funding','safeguarding','delivery','outcomes')
 OR p_state IS NULL OR p_state NOT IN ('reviewed','needs_action','withdrawn')
 OR p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647
 OR p_project_revision IS NULL OR p_project_revision<1
 OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 8 AND 240 OR p_reference ~ '[[:cntrl:]]'
 OR (p_state='reviewed' AND (p_valid_until IS NULL OR p_valid_until<today OR p_valid_until>today+365))
 OR (p_state<>'reviewed' AND p_valid_until IS NOT NULL)
 THEN RAISE EXCEPTION 'Review reference, state and valid date required'; END IF;
 SELECT * INTO p FROM uni_workforce.projects WHERE id=p_project AND tenant_id=p_tenant FOR UPDATE;
 IF NOT FOUND OR p.revision<>p_project_revision OR p.stage IN ('closed','withdrawn')
 THEN RAISE EXCEPTION 'Refresh current open project'; END IF;
 SELECT * INTO r FROM uni_workforce.evidence_reviews WHERE project_id=p.id AND tenant_id=p_tenant AND evidence_kind=p_kind ORDER BY revision DESC LIMIT 1;
 IF coalesce(r.revision,0)<>p_revision THEN RAISE EXCEPTION 'Refresh evidence revision'; END IF;
 next_revision:=p_revision+1;
 INSERT INTO uni_workforce.evidence_reviews(tenant_id,project_id,evidence_kind,revision,project_revision,state,review_reference,reviewed_by,valid_until)
 VALUES(p_tenant,p.id,p_kind,next_revision,p.revision,p_state,btrim(p_reference),u,p_valid_until);
 RETURN jsonb_build_object('project',p.id,'project_revision',p.revision,'evidence_kind',p_kind,'revision',next_revision,'state',p_state,'valid_until',p_valid_until);
END $fn$;
REVOKE ALL ON FUNCTION public.review_uni_workforce_evidence(uuid,uuid,integer,text,integer,text,text,date) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.review_uni_workforce_evidence(uuid,uuid,integer,text,integer,text,text,date) TO authenticated;
