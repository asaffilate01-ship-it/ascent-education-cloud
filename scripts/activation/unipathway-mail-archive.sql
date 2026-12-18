-- Forward only. A mailbox owner is pinned at capture, never inferred from message headers.
create schema uni_archive;
revoke all on schema uni_archive from public, anon, authenticated, service_role;
-- Pin the existing approved identity. Reusing the email does not transfer audit rights.
create table uni_archive.auditor (account uuid primary key, centre uuid not null);
alter table uni_archive.auditor enable row level security;
do $bind$
declare principal uuid; campus uuid;
begin
 select u.id,t.id into strict principal,campus from auth.users u
 join public.profiles p on p.user_id=u.id join public.tenants t on t.id=p.tenant_id
 where lower(u.email)='admin@unipathway.pk' and u.email_confirmed_at is not null
 and t.slug='unipathway' and t.status='active' and unipathway_identity.account_approved(u.id) is true;
 insert into uni_archive.auditor values(principal,campus);
end $bind$;
create table uni_archive.mail (
 id uuid primary key default gen_random_uuid(),
 centre uuid not null, mailbox text not null, owner_id uuid,
 source text not null check(source in ('imap','resend','smtp')),
 source_key text not null check(length(source_key) between 1 and 2048),
 direction text not null check(direction in ('inbound','outbound')),
 sender text not null, addresses text not null, subject text not null, body text not null,
 attachments integer not null check(attachments>=0), fingerprint text,
 occurred timestamptz not null, captured timestamptz not null default clock_timestamp(),
 unique(centre,source,mailbox,source_key)
);
create index mail_owner_time on uni_archive.mail(centre,owner_id,occurred desc,id desc);
create index mail_time on uni_archive.mail(centre,occurred desc,id desc);
create table uni_archive.views (
 actor uuid not null, message uuid not null references uni_archive.mail(id),
 audit boolean not null, opened timestamptz not null default clock_timestamp()
);
create index mail_views on uni_archive.views(actor,message,audit);
alter table uni_archive.mail enable row level security;
alter table uni_archive.views enable row level security;
revoke all on all tables in schema uni_archive from public,anon,authenticated,service_role;

create function public.capture_uni_email(p_event jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 c uuid; box text:=lower(p_event->>'mailbox'); who uuid:=(p_event->>'owner')::uuid;
 src text:=p_event->>'source'; result uuid; k text:=p_event->>'key';
begin
 select t.id into strict c from public.tenants t where t.slug='unipathway' and t.status='active';
 if box is null or box !~ '^[a-z0-9._+-]+@unipathway[.]pk$' or
    (src<>'imap' and (who is not null or p_event->>'direction'<>'outbound')) then
   raise exception 'invalid archive source';
 end if;
 if who is not null and (box in ('jobs@unipathway.pk','admissions@unipathway.pk','info@unipathway.pk','notifications@unipathway.pk')
   or exists(select 1 from public.uni_mailboxes b where lower(b.address)=box)
   or not exists(select 1 from auth.users u join public.profiles p on p.user_id=u.id
     join public.user_roles r on r.user_id=p.user_id and r.tenant_id=p.tenant_id
     where p.tenant_id=c and u.id=who and u.email_confirmed_at is not null and lower(u.email)=box and u.deleted_at is null)) then
  raise exception 'unverified mailbox binding';
 end if;
 insert into uni_archive.mail(centre,mailbox,owner_id,source,source_key,direction,sender,addresses,subject,body,attachments,fingerprint,occurred)
 values(c,box,who,src,k,p_event->>'direction',p_event->>'sender',p_event->>'addresses',p_event->>'subject',
   p_event->>'body',coalesce((p_event->>'attachments')::int,0),p_event->>'sha256',coalesce((p_event->>'at')::timestamptz,now()))
 on conflict(centre,source,mailbox,source_key) do nothing returning id into result;
 if result is null then
  select m.id into strict result from uni_archive.mail m where m.centre=c and m.source=src and m.mailbox=box and m.source_key=k
   and m.owner_id is not distinct from who and m.fingerprint is not distinct from (p_event->>'sha256');
 end if;
 return result;
end $$;
revoke all on function public.capture_uni_email(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.capture_uni_email(jsonb) to service_role;

create function public.uni_email_history(p_centre uuid,p_folder text default 'all',p_search text default '',p_page integer default 0,p_message uuid default null,p_audit boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 viewer uuid:=auth.uid(); addr text; allowed boolean:=false; result jsonb; unread bigint;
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
 if p_message is not null then
  select jsonb_build_object('id',m.id,'mailbox',m.mailbox,'sender',m.sender,'addresses',m.addresses,'subject',m.subject,'body',m.body,
    'direction',m.direction,'source',m.source,'occurred',m.occurred,'captured',m.captured,'attachments',m.attachments,'sha256',m.fingerprint)
   into result from uni_archive.mail m where m.id=p_message and m.centre=p_centre and (p_audit or (m.owner_id=viewer and m.mailbox=addr));
  if result is null then raise exception 'Access unavailable' using errcode='42501'; end if;
  insert into uni_archive.views(actor,message,audit) values(viewer,p_message,p_audit);
  if p_audit then
   result:=result || jsonb_build_object('history',(
    select coalesce(jsonb_agg(h order by h.opened desc),'[]'::jsonb)
    from (select v.actor,v.opened,v.audit from uni_archive.views v where v.message=p_message order by v.opened desc limit 100) h));
  end if;
  return result;
 end if;
 select count(*) into unread from uni_archive.mail m where m.centre=p_centre and m.owner_id=viewer and m.mailbox=addr and m.direction='inbound'
 and not exists(select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and not v.audit);
 if p_folder='count' then return jsonb_build_object('unread',unread); end if;
 select coalesce(jsonb_agg(q order by q.occurred desc,q.id desc),'[]'::jsonb) into result from (
  select m.id,m.mailbox,m.sender,m.addresses,m.subject,m.direction,m.occurred,m.source,
    exists(select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and v.audit=p_audit) as opened
  from uni_archive.mail m where m.centre=p_centre and (p_audit or (m.owner_id=viewer and m.mailbox=addr))
    and (p_folder='all' or m.direction=p_folder or (p_folder='unread' and m.direction='inbound' and not exists(
      select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and v.audit=p_audit)))
    and (coalesce(p_search,'')='' or strpos(lower(concat_ws(' ',m.mailbox,m.subject,m.sender,m.addresses)),lower(p_search))>0)
  order by m.occurred desc,m.id desc limit 21 offset p_page*20
 ) q;
 return jsonb_build_object('items',result,'unread',unread,'canAudit',allowed);
end $$;
revoke all on function public.uni_email_history(uuid,text,text,integer,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.uni_email_history(uuid,text,text,integer,uuid,boolean) to authenticated;

create function uni_archive.accepted_send() returns trigger language plpgsql security definer set search_path='' as $$
declare subj text;
begin
 select th.subject into strict subj from public.uni_mail_threads th join public.uni_mailboxes b on b.id=th.mailbox_id
 join public.tenants t on t.id=b.tenant_id where th.id=new.thread_id and t.slug='unipathway' and lower(b.address)=lower(new.from_address);
 perform public.capture_uni_email(jsonb_build_object('source','smtp','key',new.id,'mailbox',new.from_address,
 'direction','outbound','sender',new.from_address,'addresses',array_to_string(new.to_addresses,', '),'subject',subj,'body',new.body_text));
 return new;
exception when others then
 raise warning 'Accepted send archive gap % (%)',new.id,sqlstate;
 return new;
end $$;
revoke all on function uni_archive.accepted_send() from public,anon,authenticated,service_role;
create trigger uni_mail_sent_archive after update of state on public.uni_mail_messages
for each row when (old.state='sending' and new.state='accepted') execute function uni_archive.accepted_send();
