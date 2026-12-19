-- Apply as one tracked migration after the existing domain mail archive.
-- Explicit account pins prevent access transfer if a mailbox address is recycled.
create table uni_archive.inbox_reader (
  centre uuid not null, account uuid not null, address text not null, required_role text not null,
  primary key (centre,account), unique (centre,address),
  check ((address='admin@unipathway.pk' and required_role='admissions_admin')
      or (address='jobs@unipathway.pk' and required_role='hr_officer'))
);
alter table uni_archive.inbox_reader enable row level security;
revoke all on uni_archive.inbox_reader from public,anon,authenticated,service_role;
do $pin$
declare n integer;
begin
 insert into uni_archive.inbox_reader(centre,account,address,required_role)
 select distinct t.id,u.id,lower(u.email),r.role::text
 from auth.users u join public.profiles p on p.user_id=u.id
 join public.tenants t on p.tenant_id=t.id
 join public.user_roles r on r.user_id=u.id and r.tenant_id=t.id
 where t.slug='unipathway' and t.status='active' and u.email_confirmed_at is not null and u.deleted_at is null
 and unipathway_identity.account_approved(u.id) is true
 and exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
 and ((lower(u.email)='admin@unipathway.pk' and r.role::text='admissions_admin'
      and exists(select 1 from uni_archive.auditor a where a.account=u.id and a.centre=t.id))
 or (lower(u.email)='jobs@unipathway.pk' and r.role::text='hr_officer'));
 get diagnostics n=row_count;
 if n<>2 then raise exception 'Both approved inbox readers are required'; end if;
end $pin$;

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
   into result from uni_archive.mail m where m.id=p_message and m.centre=p_centre and (p_audit or ((m.owner_id=viewer or (assigned and m.owner_id is null and m.source='imap')) and m.mailbox=addr));
  if result is null then raise exception 'Access unavailable' using errcode='42501'; end if;
  insert into uni_archive.views(actor,message,audit) values(viewer,p_message,p_audit);
  if p_audit then
   result:=result || jsonb_build_object('history',(
    select coalesce(jsonb_agg(h order by h.opened desc),'[]'::jsonb)
    from (select v.actor,v.opened,v.audit from uni_archive.views v where v.message=p_message order by v.opened desc limit 100) h));
  end if;
  return result;
 end if;
 select count(*) into unread from uni_archive.mail m where m.centre=p_centre and (m.owner_id=viewer or (assigned and m.owner_id is null and m.source='imap')) and m.mailbox=addr and m.direction='inbound'
 and not exists(select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and not v.audit);
 if p_folder='count' then return jsonb_build_object('unread',unread); end if;
 select coalesce(jsonb_agg(q order by q.occurred desc,q.id desc),'[]'::jsonb) into result from (
  select m.id,m.mailbox,m.sender,m.addresses,m.subject,m.direction,m.occurred,m.source,
    exists(select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and v.audit=p_audit) as opened
  from uni_archive.mail m where m.centre=p_centre and (p_audit or ((m.owner_id=viewer or (assigned and m.owner_id is null and m.source='imap')) and m.mailbox=addr))
    and (p_folder='all' or m.direction=p_folder or (p_folder='unread' and m.direction='inbound' and not exists(
      select 1 from uni_archive.views v where v.actor=viewer and v.message=m.id and v.audit=p_audit)))
    and (coalesce(p_search,'')='' or strpos(lower(concat_ws(' ',m.mailbox,m.subject,m.sender,m.addresses)),lower(p_search))>0)
  order by m.occurred desc,m.id desc limit 21 offset p_page*20
 ) q;
 return jsonb_build_object('items',result,'unread',unread,'canAudit',allowed,'assignedInbox',case when assigned then addr end);
end $$;
revoke all on function public.uni_email_history(uuid,text,text,integer,uuid,boolean) from public,anon,service_role;
grant execute on function public.uni_email_history(uuid,text,text,integer,uuid,boolean) to authenticated;
