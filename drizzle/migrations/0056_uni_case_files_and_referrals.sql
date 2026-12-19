-- Separate permission for referrals. Does not enable finance, expenses, nominations or sub-agents.
create table uni_agent_network.referral_gates(tenant_id uuid primary key,enabled boolean not null default false);
alter table uni_agent_network.referral_gates enable row level security;
revoke all on uni_agent_network.referral_gates from public,anon,authenticated,service_role;
do $verify$
declare c uuid;
begin
 select id into strict c from public.tenants where slug='unipathway' and status='active';
 if exists(select 1 from uni_agent_network.gates where tenant_id=c and enabled) then raise exception 'Review existing network activation'; end if;
 insert into uni_agent_network.referral_gates values(c,true);
end $verify$;
CREATE OR REPLACE FUNCTION public.get_uni_agent_network(p_tenant uuid, p_role text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
declare enabled boolean:=exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled);
declare commissions jsonb:=null;
begin
 if not enabled and p_role in ('agent','centre_director','admissions_admin') and exists(select 1 from uni_agent_network.referral_gates g where g.tenant_id=p_tenant and g.enabled) then
  return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'enabled',true,'referralsOnly',true,
  'referrals',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (select id,agent_id,partner_id,student_name,contact_kind,programme,state,application_id,case when p_role='agent' then null else review_note end as review_note,created_at from uni_agent_network.referrals where tenant_id=p_tenant and (p_role<>'agent' or agent_id=u) and p_role<>'finance_officer' order by created_at desc,id limit 101)r),'[]'::jsonb),
  'entries','[]'::jsonb,'expenses','[]'::jsonb,'recommendations','[]'::jsonb,'expense_total',null,'commissions',null);
 end if;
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
end $function$;
CREATE OR REPLACE FUNCTION public.get_uni_agent_referral_review(p_tenant uuid, p_role text, p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role); r uni_agent_network.referrals;
begin
 if p_role not in ('centre_director','admissions_admin') or not (exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) or exists(select 1 from uni_agent_network.referral_gates g where g.tenant_id=p_tenant and g.enabled)) then raise exception 'Review unavailable' using errcode='42501'; end if;
 select * into r from uni_agent_network.referrals x where x.tenant_id=p_tenant and x.id=p_id;
 if not found then raise exception 'Review unavailable'; end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'id',r.id,'name',r.student_name,'email',r.contact_email,'phone',r.contact_phone,'contact_kind',r.contact_kind,'consent_reference',r.consent_reference,'consent_at',r.consent_at,'state',r.state);
end $function$;
CREATE OR REPLACE FUNCTION public.manage_uni_agent_network(p_tenant uuid, p_role text, p_request uuid, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
declare prior uni_agent_network.requests; rid uuid; r uni_agent_network.referrals; aid uuid;
declare name text; email text; phone text; course text; kind text; partner uuid; note text; amount numeric; d date;
begin
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) and ((exists(select 1 from uni_agent_network.referral_gates g where g.tenant_id=p_tenant and g.enabled) and
  ((p_role='agent' and p_action='refer' and nullif(p_payload->>'partner_id','') is null)
   or (p_role in ('admissions_admin','centre_director') and p_action in ('accept','decline')))) is not true) then raise exception 'Network not enabled' using errcode='42501'; end if;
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
end $function$;

-- Additive. Requires the approved inbox readers migration. No senders enabled on installation.
create table uni_archive.cases (
 id uuid primary key default gen_random_uuid(), centre uuid not null, creator uuid not null, role_name text not null,
 kind text not null check(kind in ('candidate','application','student','course','module','tutor','staff')),
 record_id uuid not null, title text not null check(length(trim(title)) between 1 and 120),
 updated timestamptz not null default now(), unique(centre,creator,role_name,kind,record_id)
);
create table uni_archive.case_links (
 file uuid not null references uni_archive.cases, message uuid not null references uni_archive.mail,
 linked timestamptz not null default now(), primary key(file,message)
);
create table uni_archive.case_tasks (
 id uuid primary key default gen_random_uuid(), file uuid not null references uni_archive.cases,
 assignee uuid not null, instruction text not null check(length(trim(instruction)) between 1 and 300),
 due date not null, completed timestamptz
);
create index case_assigned on uni_archive.case_tasks(assignee,due);
create table uni_archive.case_events (
 id bigint generated always as identity primary key, file uuid not null references uni_archive.cases,
 actor uuid not null, action text not null, item uuid, happened timestamptz not null default clock_timestamp()
);
create index case_events_order on uni_archive.case_events(file,id desc);
create table uni_archive.case_senders (
 centre uuid not null, account uuid not null, enabled boolean not null default false,
 primary key(centre,account), foreign key(centre,account) references uni_archive.inbox_reader(centre,account) on delete cascade
);
create table uni_archive.case_outbox (
 id uuid primary key, file uuid not null references uni_archive.cases, sender text not null,
 recipient text not null check(length(recipient)<=254 and recipient ~ '^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$'),
 subject text not null check(length(trim(subject)) between 1 and 200 and subject !~ '[[:cntrl:]]'),
 body text not null check(length(trim(body)) between 1 and 50000),
 state text not null default 'draft' check(state in ('draft','queued','sending','accepted','unknown','cancelled')),
 queued_at timestamptz, claimed_at timestamptz, created timestamptz not null default now()
);
create index case_queue on uni_archive.case_outbox(sender,queued_at) where state='queued';
alter table uni_archive.cases enable row level security;
alter table uni_archive.case_events enable row level security;
alter table uni_archive.case_tasks enable row level security;
alter table uni_archive.case_links enable row level security;
alter table uni_archive.case_senders enable row level security;
alter table uni_archive.case_outbox enable row level security;
revoke all on uni_archive.cases,uni_archive.case_events,uni_archive.case_tasks,uni_archive.case_links,uni_archive.case_senders,uni_archive.case_outbox from public,anon,authenticated,service_role;

create function uni_archive.case_staff(c uuid,u uuid,r text default null) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.user_roles a join public.profiles p on p.user_id=a.user_id and p.tenant_id=a.tenant_id
 join public.tenants t on t.id=a.tenant_id join auth.users x on x.id=a.user_id
 where t.id=c and t.status='active' and t.slug='unipathway' and a.user_id=u and (r is null or a.role::text=r)
 and x.deleted_at is null and x.email_confirmed_at is not null and unipathway_identity.account_approved(u)
 and a.role::text in ('admissions_admin','centre_director','office_admin','hr_officer','secretary','lecturer','programme_leader',
 'iqa_officer','assessor','exams_officer','finance_officer','marketing_officer','welfare_officer'))
$$;
create function uni_archive.case_sender(c uuid,u uuid,r text) returns text language sql stable set search_path='' as $$
 select i.address from uni_archive.case_senders s join uni_archive.inbox_reader i using(centre,account)
 join auth.users x on x.id=i.account where s.centre=c and s.account=u and s.enabled and i.required_role=r
 and lower(x.email)=i.address and uni_archive.case_staff(c,u,r)
 and exists(select 1 from auth.mfa_factors f where f.user_id=u and f.status='verified')
$$;
revoke all on function uni_archive.case_staff(uuid,uuid,text),uni_archive.case_sender(uuid,uuid,text) from public,anon,authenticated,service_role;

create function public.uni_case_work(p_centre uuid,p_role text,p_action text,p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); f uni_archive.cases; obj uuid; who uuid; k text:=p_args->>'kind';
 file_id uuid:=(p_args->>'file')::uuid; target uuid:=(p_args->>'record')::uuid;
 sender_address text; receipt jsonb; data jsonb; viewer text; ok boolean;
begin
 if p_role is null or p_action is null or unipathway_identity.session_approved() is not true
 or not uni_archive.case_staff(p_centre,me,p_role) then raise exception 'Access denied' using errcode='42501'; end if;
 select lower(email) into strict viewer from auth.users where id=me;
 sender_address:=uni_archive.case_sender(p_centre,me,p_role);
 if p_action='list' then
  return jsonb_build_object('sender',sender_address,
   'files',coalesce((select jsonb_agg(q order by q.updated desc) from (
     select id,kind,record_id,title,updated from uni_archive.cases where centre=p_centre and creator=me and role_name=p_role
     and (coalesce(p_args->>'search','')='' or strpos(lower(title),lower(p_args->>'search'))>0)
     order by updated desc,id limit 101 offset greatest(0,least(100000,coalesce((p_args->>'offset')::int,0)))) q),'[]'::jsonb),
   'tasks',coalesce((select jsonb_agg(q order by q.due) from (
     select a.id,a.instruction,a.due from uni_archive.case_tasks a join uni_archive.cases b on b.id=a.file
     where a.assignee=me and b.centre=p_centre and a.completed is null order by a.due,a.id limit 100) q),'[]'::jsonb));
 end if;
 if p_action='create' then
  ok:=case k
   when 'candidate' then p_role in ('hr_officer','centre_director') and exists(select 1 from tutor_intake.applications where id=target and tenant=p_centre)
   when 'course' then exists(select 1 from public.programmes where id=target and tenant_id=p_centre)
   when 'module' then exists(select 1 from public.modules where id=target and tenant_id=p_centre)
   when 'application' then p_role in ('admissions_admin','centre_director') and exists(select 1 from public.applications where id=target and tenant_id=p_centre)
   when 'staff' then uni_archive.case_staff(p_centre,target)
   when 'student' then exists(select 1 from public.user_roles where user_id=target and tenant_id=p_centre and role::text='student')
   when 'tutor' then exists(select 1 from public.user_roles where user_id=target and tenant_id=p_centre and role::text='lecturer')
   else false end;
  if ok is not true then raise exception 'Record unavailable'; end if;
  insert into uni_archive.cases(centre,creator,role_name,kind,record_id,title)
   values(p_centre,me,p_role,k,target,trim(p_args->>'title')) on conflict do nothing returning id into file_id;
  if file_id is null then
   select id into strict file_id from uni_archive.cases where centre=p_centre and creator=me and role_name=p_role and kind=k and record_id=target;
   return jsonb_build_object('file',file_id);
  end if;
 elsif p_action='complete' then
  update uni_archive.case_tasks a set completed=now() from uni_archive.cases b
   where a.file=b.id and b.centre=p_centre and a.id=(p_args->>'task')::uuid and a.assignee=me and a.completed is null
   returning a.file,a.id into strict file_id,obj;
 else
  select * into strict f from uni_archive.cases where id=file_id and centre=p_centre and creator=me and role_name=p_role for update;
  if p_action='detail' then
   -- Re-evaluate the reader on every request. Linking never grants archive access.
   receipt:=public.uni_email_history(p_centre,'all','',0,null,false);
   return jsonb_build_object('file',file_id,'sender',sender_address,
   'messages',coalesce((select jsonb_agg(q order by q.occurred desc) from (
    select m.id,m.subject,m.direction,m.occurred,m.sender,m.addresses from uni_archive.case_links l join uni_archive.mail m on m.id=l.message
    where l.file=file_id and m.centre=p_centre and m.mailbox=viewer and (m.owner_id=me or (m.owner_id is null and (m.source='imap' or (m.source='smtp' and exists(select 1 from uni_archive.case_outbox x join uni_archive.cases z on z.id=x.file where 'case:'||x.id=m.source_key and z.creator=me and z.centre=p_centre and x.state='accepted'))) and m.mailbox=receipt->>'assignedInbox'))
    order by m.occurred desc,m.id limit 101 offset greatest(0,least(100000,coalesce((p_args->>'offset')::int,0)))) q),'[]'::jsonb),
   'tasks',coalesce((select jsonb_agg(q order by q.due) from (select id,instruction,assignee,due,completed from uni_archive.case_tasks where file=file_id) q),'[]'::jsonb),
   'events',coalesce((select jsonb_agg(q order by q.id desc) from (select id,actor,action,item,happened from uni_archive.case_events where file=file_id order by id desc limit 100) q),'[]'::jsonb),
   'outbox',coalesce((select jsonb_agg(q order by q.created desc) from (select id,recipient,subject,state,created from uni_archive.case_outbox where file=file_id order by created desc limit 100) q),'[]'::jsonb));
  elsif p_action='link' then
   obj:=(p_args->>'message')::uuid;
   if obj is null then raise exception 'Message required'; end if;
   perform public.uni_email_history(p_centre,'all','',0,obj,false);
   insert into uni_archive.case_links(file,message) values(file_id,obj) on conflict do nothing;
   if not found then return jsonb_build_object('file',file_id); end if;
  elsif p_action='unlink' then
   delete from uni_archive.case_links where file=file_id and message=(p_args->>'message')::uuid returning message into strict obj;
  elsif p_action='task' then
   select id into strict who from auth.users where lower(email)=lower(trim(p_args->>'assignee')) and uni_archive.case_staff(p_centre,id);
   insert into uni_archive.case_tasks(file,assignee,instruction,due) values(file_id,who,trim(p_args->>'instruction'),(p_args->>'due')::date) returning id into obj;
  elsif p_action='draft' then
   obj:=(p_args->>'request')::uuid;
   insert into uni_archive.case_outbox(id,file,sender,recipient,subject,body)
   values(obj,file_id,viewer,trim(p_args->>'recipient'),p_args->>'subject',p_args->>'body');
  elsif p_action='preview' then
   select jsonb_build_object('recipient',recipient,'subject',subject,'body',body,'state',state,'sender',sender)
   into strict data from uni_archive.case_outbox where id=(p_args->>'draft')::uuid and file=file_id;
   return data;
  elsif p_action='queue' then
   if sender_address is null then raise exception 'Sender disabled'; end if;
   perform pg_advisory_xact_lock(hashtext(sender_address));
   if (select count(*) from uni_archive.case_outbox where sender=sender_address and queued_at>now()-interval '1 hour')>=30 then raise exception 'Review send volume'; end if;
   update uni_archive.case_outbox set state='queued',queued_at=now() where id=(p_args->>'draft')::uuid and file=file_id
    and sender=sender_address and state='draft' returning id into strict obj;
  elsif p_action='cancel' then
   update uni_archive.case_outbox set state='cancelled' where file=file_id and id=(p_args->>'draft')::uuid and state in ('draft','queued') returning id into strict obj;
  else raise exception 'Unsupported action'; end if;
 end if;
 insert into uni_archive.case_events(file,actor,action,item) values(file_id,me,p_action,obj);
 update uni_archive.cases set updated=now() where id=file_id;
 return jsonb_build_object('file',file_id,'item',obj);
end $$;
revoke all on function public.uni_case_work(uuid,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.uni_case_work(uuid,text,text,jsonb) to authenticated;

-- Claim once. An interrupted SMTP session is never automatically retried.
create table uni_archive.case_receipts(nonce uuid primary key, seen timestamptz not null default now());
alter table uni_archive.case_receipts enable row level security;
revoke all on uni_archive.case_receipts from public,anon,authenticated,service_role;
create function public.uni_case_transport(p_sender text,p_action text,p_id uuid,p_nonce uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j uni_archive.case_outbox; f uni_archive.cases; copy_id uuid;
begin
 delete from uni_archive.case_receipts where seen<now()-interval '10 minutes';
 insert into uni_archive.case_receipts(nonce) values(p_nonce);
 if p_action='claim' then
  update uni_archive.case_outbox o set state='sending',claimed_at=now()
  where o.id=(select d.id from uni_archive.case_outbox d join uni_archive.cases c on c.id=d.file
    where d.sender=p_sender and d.state='queued' and d.queued_at>now()-interval '24 hours'
    and uni_archive.case_sender(c.centre,c.creator,c.role_name)=p_sender
    order by d.queued_at,d.id for update of d skip locked limit 1) returning o.* into j;
  if not found then return jsonb_build_object('idle',true); end if;
 elsif p_action in ('accepted','unknown') then
  update uni_archive.case_outbox set state=p_action where id=p_id and sender=p_sender and state='sending' returning * into strict j;
 else raise exception 'Unsupported action'; end if;
 select * into strict f from uni_archive.cases where id=j.file;
 if p_action='accepted' then
  insert into uni_archive.mail(centre,mailbox,owner_id,source,source_key,direction,sender,addresses,subject,body,attachments,occurred)
   values(f.centre,j.sender,null,'smtp','case:'||j.id,'outbound',j.sender,j.recipient,j.subject,j.body,0,now()) returning id into copy_id;
  insert into uni_archive.case_links(file,message) values(j.file,copy_id);
 end if;
 insert into uni_archive.case_events(file,actor,action,item) values(j.file,f.creator,'smtp_'||p_action,j.id);
 update uni_archive.cases set updated=now() where id=f.id;
 if p_action='claim' then return jsonb_build_object('id',j.id,'sender',j.sender,'recipient',j.recipient,'subject',j.subject,'body',j.body); end if;
 return jsonb_build_object('recorded',true);
end $$;
revoke all on function public.uni_case_transport(text,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.uni_case_transport(text,text,uuid,uuid) to service_role;

-- Keep sent mail under the same live functional mailbox checks as received mail.
create or replace function public.uni_email_history(p_centre uuid,p_folder text default 'all',p_search text default '',p_page integer default 0,p_message uuid default null,p_audit boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 viewer uuid:=auth.uid(); addr text; allowed boolean:=false; result jsonb; unread bigint; assigned boolean:=false;
begin
 if unipathway_identity.session_approved() is not true or p_audit is null or p_page is null or p_page not between 0 and 100000
   or p_folder is null or p_folder not in ('all','inbound','outbound','unread','count') or length(p_search)>150 then
  raise exception 'Access unavailable' using errcode='42501';
 end if;
 select lower(u.email) into addr from auth.users u join public.profiles p on p.user_id=u.id
 join public.tenants t on t.id=p.tenant_id
 where u.id=viewer and t.id=p_centre and t.slug='unipathway' and t.status='active' and u.email_confirmed_at is not null
 and exists(select 1 from public.user_roles r where r.user_id=u.id and r.tenant_id=t.id);
 allowed:=addr='admin@unipathway.pk'
   and exists(select 1 from uni_archive.auditor a where a.account=viewer and a.centre=p_centre)
   and exists(select 1 from auth.mfa_factors f where f.user_id=viewer and f.status='verified');
 if addr is null or (p_audit and not allowed) then raise exception 'Access unavailable' using errcode='42501'; end if;
 -- Personal ownership, assigned functional mail and audit are separate scopes.
 assigned:=exists(
   select 1 from uni_archive.inbox_reader i
   join public.user_roles r on r.user_id=i.account and r.tenant_id=i.centre and r.role::text=i.required_role
   join auth.users u on u.id=i.account and u.deleted_at is null
   where i.centre=p_centre and i.account=viewer and i.address=addr
   and exists(select 1 from auth.mfa_factors f where f.user_id=viewer and f.status='verified')
 );
 if p_message is not null then
  select jsonb_build_object('id',m.id,'mailbox',m.mailbox,'sender',m.sender,'addresses',m.addresses,'subject',m.subject,'body',m.body,
    'direction',m.direction,'source',m.source,'occurred',m.occurred,'captured',m.captured,'attachments',m.attachments,'sha256',m.fingerprint)
   into result from uni_archive.mail m where m.id=p_message and m.centre=p_centre and (p_audit or ((m.owner_id=viewer or (assigned and m.owner_id is null and (m.source='imap' or (m.source='smtp' and exists(select 1 from uni_archive.case_outbox x join uni_archive.cases z on z.id=x.file where 'case:'||x.id=m.source_key and z.creator=viewer and z.centre=p_centre and x.state='accepted'))))) and m.mailbox=addr));
  if result is null then raise exception 'Access unavailable' using errcode='42501'; end if;
  insert into uni_archive.views(actor,message,audit) values(viewer,p_message,p_audit);
  if p_audit then
   result:=result || jsonb_build_object('history',(
    select coalesce(jsonb_agg(h order by h.opened desc),'[]'::jsonb)
    from (select v.actor,v.opened,v.audit from uni_archive.views v where v.message=p_message order by v.opened desc limit 100) h));
  end if;
  return result;
 end if;
 select count(*) into unread from uni_archive.mail m where m.centre=p_centre and (m.owner_id=viewer or (assigned and m.owner_id is null and (m.source='imap' or (m.source='smtp' and exists(select 1 from uni_archive.case_outbox x join uni_archive.cases z on z.id=x.file where 'case:'||x.id=m.source_key and z.creator=viewer and z.centre=p_centre and x.state='accepted'))))) and m.mailbox=addr and m.direction='inbound'
 and not exists(select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and not v.audit);
 if p_folder='count' then return jsonb_build_object('unread',unread); end if;
 select coalesce(jsonb_agg(q order by q.occurred desc,q.id desc),'[]'::jsonb) into result from (
  select m.id,m.mailbox,m.sender,m.addresses,m.subject,m.direction,m.occurred,m.source,
    exists(select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and v.audit=p_audit) as opened
  from uni_archive.mail m where m.centre=p_centre and (p_audit or ((m.owner_id=viewer or (assigned and m.owner_id is null and (m.source='imap' or (m.source='smtp' and exists(select 1 from uni_archive.case_outbox x join uni_archive.cases z on z.id=x.file where 'case:'||x.id=m.source_key and z.creator=viewer and z.centre=p_centre and x.state='accepted'))))) and m.mailbox=addr))
    and (p_folder='all' or m.direction=p_folder or (p_folder='unread' and m.direction='inbound' and not exists(
      select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and v.audit=p_audit)))
    and (coalesce(p_search,'')='' or strpos(lower(concat_ws(' ',m.mailbox,m.subject,m.sender,m.addresses)),lower(p_search))>0)
  order by m.occurred desc,m.id desc limit 21 offset p_page*20
 ) q;
 return jsonb_build_object('items',result,'unread',unread,'canAudit',allowed,'assignedInbox',case when assigned then addr end);
end $$;
revoke all on function public.uni_email_history(uuid,text,text,integer,uuid,boolean) from public,anon,service_role;
grant execute on function public.uni_email_history(uuid,text,text,integer,uuid,boolean) to authenticated;
