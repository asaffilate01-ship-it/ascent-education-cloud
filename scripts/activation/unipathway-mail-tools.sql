-- After 0056. No new readers by default. Membership never grants access to cases or sending.
create table uni_archive.department_readers(
 centre uuid not null, mailbox text not null, account uuid not null, role_name text not null,
 primary key(centre,mailbox,account),
 check ((mailbox='admin@unipathway.pk' and role_name='admissions_admin') or
 (mailbox='jobs@unipathway.pk' and role_name='hr_officer'))
);
alter table uni_archive.department_readers enable row level security;
revoke all on uni_archive.department_readers from public,anon,authenticated,service_role;
alter table uni_archive.case_outbox add column enclosure jsonb;
-- One private document per draft, never a URL, path or executable.
alter table uni_archive.case_outbox add constraint case_document_valid check(enclosure is null or coalesce((
 jsonb_typeof(enclosure)='object' and enclosure - 'name' - 'data'='{}'::jsonb
 and jsonb_typeof(enclosure->'name')='string' and jsonb_typeof(enclosure->'data')='string'
 and enclosure->>'name' ~ '^[A-Za-z0-9 _-]{1,90}[.](pdf|png|jpg|jpeg)$'
 and length(enclosure->>'data') between 8 and 1398104
 and enclosure->>'data' ~ '^[A-Za-z0-9+/]+={0,2}$'
 and octet_length(decode(enclosure->>'data','base64')) between 5 and 1048576
 and case split_part(enclosure->>'name','.',2)
 when 'pdf' then substring(decode(enclosure->>'data','base64'),1,5)=decode('255044462d','hex')
 when 'png' then substring(decode(enclosure->>'data','base64'),1,8)=decode('89504e470d0a1a0a','hex')
 else substring(decode(enclosure->>'data','base64'),1,3)=decode('ffd8ff','hex') end
),false));

create function public.uni_department_mail(p_centre uuid,p_role text,p_page integer default 0,p_message uuid default null,p_search text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); box text; result jsonb;
begin
 if p_role is null or p_page is null or p_page not between 0 and 100000 or length(p_search)>150
 or unipathway_identity.session_approved() is not true or not uni_archive.case_staff(p_centre,me,p_role)
 or not exists(select 1 from auth.mfa_factors where user_id=me and status='verified')
 then raise exception 'Unavailable' using errcode='42501'; end if;
 select r.address into box from uni_archive.inbox_reader r
 where r.centre=p_centre and r.required_role=p_role and r.address in ('jobs@unipathway.pk','admin@unipathway.pk')
 and (exists(select 1 from auth.users where id=me and r.account=me and lower(email)=r.address)
 or exists(select 1 from uni_archive.department_readers d where d.centre=r.centre and d.mailbox=r.address and d.account=me and d.role_name=p_role));
 if box is null then return jsonb_build_object('assigned',false); end if;
 if p_message is not null then
  select jsonb_build_object('id',id,'subject',subject,'body',body,'sender',sender,'addresses',addresses,'occurred',occurred)
  into strict result from uni_archive.mail where id=p_message and centre=p_centre and mailbox=box and owner_id is null and source in ('imap','smtp');
  insert into uni_archive.views(actor,message,audit) values(me,p_message,false);
  return result;
 end if;
 select coalesce(jsonb_agg(q order by q.occurred desc,q.id desc),'[]'::jsonb) into result from (
 select id,subject,direction,sender,addresses,occurred from uni_archive.mail where centre=p_centre and mailbox=box
 and owner_id is null and source in ('imap','smtp') and strpos(lower(concat_ws(' ',subject,sender,addresses)),lower(coalesce(p_search,'')))>0
 order by occurred desc,id desc limit 21 offset p_page*20) q;
 return jsonb_build_object('assigned',true,'mailbox',box,'items',result);
end $$;
revoke all on function public.uni_department_mail(uuid,text,integer,uuid,text) from public,anon,service_role;
grant execute on function public.uni_department_mail(uuid,text,integer,uuid,text) to authenticated;
create or replace function public.uni_case_work(p_centre uuid,p_role text,p_action text,p_args jsonb default '{}')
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
 if p_action='matches' then
  if sender_address is null or p_role not in ('admissions_admin','hr_officer') or p_args->>'message' is null then return '[]'::jsonb; end if;
  -- Never match an address supplied by the caller. Verify personal access to the archived message.
  receipt:=public.uni_email_history(p_centre,'all','',0,(p_args->>'message')::uuid,false);
  if receipt->>'mailbox' is distinct from sender_address then return '[]'::jsonb; end if;
  viewer:=lower(trim(case when receipt->>'direction'='inbound' then receipt->>'sender' else receipt->>'addresses' end));
  if viewer ~ '^[^<>,;]*<[^<>]+>$' then viewer:=substring(viewer from '<([^<>]+)>'); end if;
  if viewer is null or viewer !~ '^[a-z0-9._+-]+@[a-z0-9.-]+[.][a-z]{2,}$' then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(q),'[]'::jsonb) into data from (
    select 'student' as kind,p.user_id as record,p.full_name as title from public.profiles p
     where p_role='admissions_admin' and p.tenant_id=p_centre and lower(trim(p.email))=viewer
     and exists(select 1 from public.user_roles r where r.tenant_id=p_centre and r.user_id=p.user_id and r.role::text='student')
    union all select 'application',a.id,a.student_name from public.applications a
     where p_role='admissions_admin' and a.tenant_id=p_centre and lower(trim(a.email))=viewer
    union all select 'candidate',a.id,a.form->>'name' from tutor_intake.applications a
     where p_role='hr_officer' and a.tenant=p_centre and lower(trim(a.form->>'email'))=viewer
    limit 11) q;
  return data;
 end if;
 if p_action='list' then
  return jsonb_build_object('sender',sender_address,'documents',true,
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
   return jsonb_build_object('file',file_id,'sender',sender_address,'documents',true,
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
  elsif p_action in ('draft','document_draft') then
   if p_action='document_draft' and p_args->'enclosure' is null then raise exception 'Missing document'; end if;
   obj:=(p_args->>'request')::uuid;
   insert into uni_archive.case_outbox(id,file,sender,recipient,subject,body,enclosure)
   values(obj,file_id,viewer,trim(p_args->>'recipient'),p_args->>'subject',p_args->>'body',case when p_action='document_draft' then p_args->'enclosure' end);
  elsif p_action='preview' then
   select jsonb_build_object('recipient',recipient,'subject',subject,'body',body,'state',state,'sender',sender,'document',enclosure->>'name')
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
create or replace function public.uni_case_transport(p_sender text,p_action text,p_id uuid,p_nonce uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j uni_archive.case_outbox; f uni_archive.cases; copy_id uuid;
begin
 delete from uni_archive.case_receipts where seen<now()-interval '10 minutes';
 insert into uni_archive.case_receipts(nonce) values(p_nonce);
 if p_action in ('claim','claim_documents') then
  update uni_archive.case_outbox o set state='sending',claimed_at=now()
  where o.id=(select d.id from uni_archive.case_outbox d join uni_archive.cases c on c.id=d.file
    where (d.enclosure is null or p_action='claim_documents') and d.sender=p_sender and d.state='queued' and d.queued_at>now()-interval '24 hours'
    and uni_archive.case_sender(c.centre,c.creator,c.role_name)=p_sender
    order by d.queued_at,d.id for update of d skip locked limit 1) returning o.* into j;
  if not found then return jsonb_build_object('idle',true); end if;
 elsif p_action in ('accepted','unknown') then
  update uni_archive.case_outbox set state=p_action where id=p_id and sender=p_sender and state='sending' returning * into strict j;
 else raise exception 'Unsupported action'; end if;
 select * into strict f from uni_archive.cases where id=j.file;
 if p_action='accepted' then
  insert into uni_archive.mail(centre,mailbox,owner_id,source,source_key,direction,sender,addresses,subject,body,attachments,occurred)
   values(f.centre,j.sender,null,'smtp','case:'||j.id,'outbound',j.sender,j.recipient,j.subject,j.body,case when j.enclosure is null then 0 else 1 end,now()) returning id into copy_id;
  insert into uni_archive.case_links(file,message) values(j.file,copy_id);
 end if;
 insert into uni_archive.case_events(file,actor,action,item) values(j.file,f.creator,'smtp_'||p_action,j.id);
 update uni_archive.cases set updated=now() where id=f.id;
 if p_action in ('claim','claim_documents') then return jsonb_build_object('id',j.id,'sender',j.sender,'recipient',j.recipient,'subject',j.subject,'body',j.body,'enclosure',j.enclosure); end if;
 return jsonb_build_object('recorded',true);
end $$;
revoke all on function public.uni_case_transport(text,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.uni_case_transport(text,text,uuid,uuid) to service_role;


create function public.uni_overdue_count(p_centre uuid,p_role text) returns integer
language sql stable security definer set search_path='' as $$
 select count(*)::integer from uni_archive.case_tasks a join uni_archive.cases b on b.id=a.file
 where p_role is not null and unipathway_identity.session_approved() is true
 and uni_archive.case_staff(p_centre,auth.uid(),p_role)
 and a.assignee=auth.uid() and b.centre=p_centre and a.completed is null
 and a.due<(now() at time zone 'Asia/Karachi')::date
$$;
revoke all on function public.uni_overdue_count(uuid,text) from public,anon,service_role;
grant execute on function public.uni_overdue_count(uuid,text) to authenticated;
