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
