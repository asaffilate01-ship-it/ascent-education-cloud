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
