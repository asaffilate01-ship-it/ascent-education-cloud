-- New enquiries only. No access to form data or mail provider IDs for browser clients.
create index intake_centre_receipts on unipathway_messages.intake(tenant_id,created_at desc,request_id) where channel='admissions';
create function unipathway_messages.notify_intake_staff()
returns trigger language plpgsql security definer set search_path='' as $$
declare centre uuid; hiring boolean;
begin
 if tg_table_schema='tutor_intake' and tg_table_name='applications' then
  hiring:=true; centre:=new.tenant;
 elsif tg_table_schema='unipathway_messages' and tg_table_name='intake' then
  if new.channel<>'admissions' then return new; end if;
  hiring:=false; centre:=new.tenant_id;
 else raise exception 'Unexpected intake source'; end if;
 begin
  insert into public.notifications(user_id,tenant_id,title,message,type)
  select distinct r.user_id,centre,
   case when hiring then 'New tutor application' else 'New admissions enquiry' end,
   case when hiring then 'Open Tutor applications to review the new submission.' else 'Open Admissions to review the enquiry and check both email receipts.' end,
   'message'
  from public.user_roles r
  join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
  join public.tenants t on t.id=r.tenant_id
  where t.id=centre and t.slug='unipathway' and t.status='active'
    and unipathway_identity.account_approved(r.user_id) is true
    and r.role::text in ('centre_director',case when hiring then 'hr_officer' else 'admissions_admin' end);
 exception when others then
  -- Preserve intake and transactional email on a notification service error.
  raise warning 'Staff intake alert failed (%)',sqlstate;
 end;
 return new;
end $$;
revoke all on function unipathway_messages.notify_intake_staff() from public,anon,authenticated,service_role;
create trigger admissions_staff_alert after insert on unipathway_messages.intake
 for each row execute function unipathway_messages.notify_intake_staff();
create trigger tutor_staff_alert after insert on tutor_intake.applications
 for each row execute function unipathway_messages.notify_intake_staff();

create function public.admissions_email_status(p_centre uuid,p_pending boolean default false,p_offset integer default 0)
returns table(reference uuid,received timestamptz,staff_accepted boolean,family_accepted boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or unipathway_identity.session_approved() is not true or not exists(
  select 1 from public.profiles p
  join public.user_roles r on r.tenant_id=p.tenant_id and r.user_id=p.user_id
  join public.tenants t on t.id=p.tenant_id
  where p.user_id=auth.uid() and p.tenant_id=p_centre and t.slug='unipathway' and t.status='active'
   and r.role::text in ('admissions_admin','centre_director')
 ) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_offset is null or p_offset<0 or p_pending is null then raise exception 'Invalid filter'; end if;
 return query select i.request_id,i.created_at,i.team_email_id is not null,i.receipt_email_id is not null
 from unipathway_messages.intake i
 join public.applications a on a.id=i.application_id and a.tenant_id=i.tenant_id
 where i.channel='admissions' and i.tenant_id=p_centre and
 (not p_pending or i.team_email_id is null or i.receipt_email_id is null)
 order by i.created_at desc,i.request_id limit 21 offset p_offset;
end $$;
revoke all on function public.admissions_email_status(uuid,boolean,integer) from public,anon,service_role,authenticated;
grant execute on function public.admissions_email_status(uuid,boolean,integer) to authenticated;

-- Only the newly authorised institutional admissions account gets this additional
-- restriction. Existing applications policies still decide which rows are accessible.
create function unipathway_identity.admissions_session_allowed()
returns boolean language sql stable security definer set search_path='' as $$
 select case when exists(
  select 1 from unipathway_identity.approved_accounts a
  where a.user_id=auth.uid() and a.approved_email='admin@unipathway.pk'
 ) then unipathway_identity.session_approved() is true else true end
$$;
revoke all on function unipathway_identity.admissions_session_allowed() from public,anon,authenticated,service_role;
grant execute on function unipathway_identity.admissions_session_allowed() to authenticated;
create policy admissions_verified_session on public.applications as restrictive for all to authenticated
 using ((select unipathway_identity.admissions_session_allowed()))
 with check ((select unipathway_identity.admissions_session_allowed()));
