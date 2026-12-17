-- Review after site operations and institutional identity. Run atomically.
create schema campus_access;
revoke all on schema campus_access from public,anon,authenticated;
grant usage on schema campus_access to authenticated;
create table campus_access.permissions(
 tenant uuid not null references public.tenants(id), person uuid not null,
 resource text not null, profile text not null check(profile in ('guard','student','staff','admin','reception')),
 until_at timestamptz not null, primary key(tenant,person,resource),
 check((profile='guard')=(resource not in ('wifi','reception')) and (profile='reception')=(resource='reception'))
);
create table campus_access.history(
 tenant uuid not null, actor uuid not null, person uuid not null, resource text not null,
 profile text not null, changed_at timestamptz not null default now(), until_at timestamptz not null
);
alter table campus_access.permissions enable row level security;
alter table campus_access.history enable row level security;
revoke all on campus_access.permissions,campus_access.history from public,anon,authenticated;

create table campus_access.owners(tenant uuid not null references public.tenants(id),person uuid not null,primary key(tenant,person));
alter table campus_access.owners enable row level security;
revoke all on campus_access.owners from public,anon,authenticated;
create function campus_access.owner_ok(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select unipathway_identity.session_approved() and exists(
 select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id
 join public.tenants n on n.id=t and n.status::text='active'
 join campus_access.owners o on o.tenant=t and o.person=r.user_id
 join unipathway_site_ops.gate g on g.singleton and g.owner_reads_enabled
 where r.user_id=auth.uid() and r.role::text='superadmin' and r.tenant_id is null)
$$;
create function campus_access.eligible(t uuid,u uuid,k text) returns boolean language sql stable security definer set search_path='' as $$
 select unipathway_identity.account_approved(u) and exists(
 select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
 join public.tenants n on n.id=t and n.status::text='active'
 where r.user_id=u and r.tenant_id=t and case k
 when 'guard' then r.role::text='security_officer'
 when 'student' then r.role::text='student' and exists(select 1 from public.student_enrolments e where e.student_id=u and e.tenant_id=t and e.status::text='active')
 when 'reception' then r.role::text in ('office_admin','secretary')
 when 'staff' then r.role::text in ('lecturer','office_admin','secretary','hr_officer','admissions_admin','assessor','programme_leader','iqa_officer','finance_officer','exams_officer','marketing_officer','welfare_officer','security_officer')
 when 'admin' then r.role::text='centre_director' else false end)
$$;
create function campus_access.assigned(t uuid,c uuid) returns boolean language sql stable security definer set search_path='' as $$
 select unipathway_identity.session_approved() and campus_access.eligible(t,auth.uid(),'guard')
 and exists(select 1 from campus_access.permissions x where x.tenant=t and x.person=auth.uid()
 and x.resource=c::text and x.profile='guard' and x.until_at>now())
$$;
-- Direct metadata reads still intersect existing site policies. Protect even against permissive legacy policies.
create policy campus_camera_scope on public.unipathway_cctv_cameras as restrictive for select to authenticated
 using(campus_access.owner_ok(tenant_id) or (enabled and security_live and campus_access.assigned(tenant_id,id)));
revoke insert,update,delete on public.unipathway_cctv_cameras from authenticated;
revoke insert(tenant_id,name,location,provider_camera_id,enabled,security_live,security_playback),
 update(enabled,security_live,security_playback) on public.unipathway_cctv_cameras from authenticated;

create or replace function unipathway_site_ops.camera_inventory(t uuid,p_role text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare boss boolean:=coalesce(p_role='superadmin' and campus_access.owner_ok(t),false);
begin
 if not boss and (p_role is distinct from 'security_officer' or not coalesce(unipathway_identity.session_approved() and campus_access.eligible(t,auth.uid(),'guard'),false)) then raise exception 'Access denied'; end if;
 return (select coalesce(jsonb_agg(q order by q.name,q.id),'[]') from
 (select id,tenant_id,name,location,enabled,security_live,false as security_playback
 from public.unipathway_cctv_cameras where tenant_id=t and (boss or (enabled and security_live and campus_access.assigned(t,id)))) q);
end $$;

create function public.campus_view_allowed(p_tenant uuid,p_camera uuid,p_role text,p_mode text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.unipathway_cctv_cameras c where c.id=p_camera and c.tenant_id=p_tenant and c.enabled and
 ((p_role='superadmin' and p_mode in ('live','playback') and campus_access.owner_ok(p_tenant))
 or (p_role='security_officer' and p_mode='live' and c.security_live and campus_access.assigned(p_tenant,p_camera)
 and (select x.until_at>=now()+interval '15 minutes' from campus_access.permissions x where x.tenant=p_tenant and x.person=auth.uid() and x.resource=p_camera::text))))
$$;

create function public.campus_control(p_tenant uuid,p_action text,p_profile text default null,p_email text default null,p_camera uuid default null,p_hours integer default null,p_person uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid; res text:=coalesce(p_camera::text,case when p_profile='reception' then 'reception' else 'wifi' end); expiry timestamptz;
begin
 if not coalesce(campus_access.owner_ok(p_tenant),false) then raise exception 'Owner verification required'; end if;
 if p_action='list' then
 return jsonb_build_object('tenant',p_tenant,'entries',(select coalesce(jsonb_agg(q order by q.until_at),'[]') from (
 select x.person,x.profile,x.resource,x.until_at,a.email from campus_access.permissions x left join auth.users a on a.id=x.person where x.tenant=p_tenant and x.until_at>now()) q));
 end if;
 if not exists(select 1 from unipathway_site_ops.gate where singleton and writes_enabled) then raise exception 'Writes disabled'; end if;
 if p_action='grant' then
 if p_hours is null or p_hours not between 1 and (case when p_camera is null then 8760 else 12 end) or lower(trim(p_email)) !~ '^[a-z0-9._+-]+@unipathway[.]pk$' then raise exception 'Check expiry and identity'; end if;
 select id into strict u from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
 if not coalesce(campus_access.eligible(p_tenant,u,p_profile),false) then raise exception 'Ineligible'; end if;
 if p_camera is not null and not exists(select 1 from public.unipathway_cctv_cameras where tenant_id=p_tenant and id=p_camera and enabled and security_live for update) then raise exception 'Camera unavailable'; end if;
 expiry:=now()+make_interval(hours=>p_hours);
 insert into campus_access.permissions values(p_tenant,u,res,p_profile,expiry)
 on conflict(tenant,person,resource) do update set profile=excluded.profile,until_at=excluded.until_at;
 elsif p_action='revoke' then
 u:=p_person; expiry:=now();
 delete from campus_access.permissions where tenant=p_tenant and person=u and resource=res and profile=p_profile;
 if not found then raise exception 'Permission changed'; end if;
 else raise exception 'Unknown action'; end if;
 insert into campus_access.history(tenant,actor,person,resource,profile,until_at) values(p_tenant,auth.uid(),u,res,p_profile,expiry);
 return jsonb_build_object('tenant',p_tenant,'action',p_action,'person',u,'until_at',expiry);
end $$;
-- Bind a separate non-browser database login to one campus. No credentials or default grants.
create table campus_access.connectors(login name primary key,tenant uuid not null references public.tenants(id));
alter table campus_access.connectors enable row level security;
revoke all on campus_access.connectors from public,anon,authenticated;
create function campus_access.radius_policy(identity_email text) returns table(vlan integer, simultaneous_use integer, session_seconds integer)
language sql stable security definer set search_path='' as $$
 select case x.profile when 'admin' then 20 when 'staff' then 30 when 'student' then 40 end,2,
 least(3600,floor(extract(epoch from x.until_at-now()))::integer)
 from campus_access.connectors b join campus_access.permissions x on x.tenant=b.tenant
 join auth.users a on a.id=x.person where b.login=session_user and x.resource='wifi' and x.until_at>=now()+interval '1 second'
 and a.email_confirmed_at is not null and lower(a.email)=lower(identity_email) and lower(a.email) ~ '^[a-z0-9._+-]+@unipathway[.]pk$'
 and campus_access.eligible(x.tenant,x.person,x.profile)
$$;
revoke all on all functions in schema campus_access from public,anon,authenticated;
grant execute on function campus_access.owner_ok(uuid),campus_access.assigned(uuid,uuid) to authenticated;
revoke all on function public.campus_view_allowed(uuid,uuid,text,text),public.campus_control(uuid,text,text,text,uuid,integer,uuid) from public,anon;
grant execute on function public.campus_view_allowed(uuid,uuid,text,text),public.campus_control(uuid,text,text,text,uuid,integer,uuid) to authenticated;

create function public.campus_camera(p_tenant uuid,p_camera uuid,p_enabled boolean,p_guard boolean,p_name text,p_location text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not coalesce(campus_access.owner_ok(p_tenant),false) or not exists(select 1 from unipathway_site_ops.gate where singleton and writes_enabled) then raise exception 'Access denied'; end if;
 if p_camera is null then
 if p_reference is null or p_reference !~ '^[A-Za-z0-9_-]{1,100}$' or nullif(trim(p_name),'') is null or nullif(trim(p_location),'') is null then raise exception 'Invalid camera'; end if;
 insert into public.unipathway_cctv_cameras(tenant_id,name,location,provider_camera_id,enabled,security_live,security_playback)
 values(p_tenant,trim(p_name),trim(p_location),p_reference,false,false,false) returning id into result;
 else
 update public.unipathway_cctv_cameras set enabled=p_enabled,security_live=p_enabled and p_guard,security_playback=false
 where tenant_id=p_tenant and id=p_camera returning id into strict result;
 if not (p_enabled and p_guard) then delete from campus_access.permissions where tenant=p_tenant and resource=p_camera::text; end if;
 end if;
 insert into campus_access.history(tenant,actor,person,resource,profile,until_at) values(p_tenant,auth.uid(),auth.uid(),result::text,case when p_camera is null then 'registered' when not p_enabled then 'disabled' when p_guard then 'guard-ready' else 'owner-only' end,now());
 return result;
end $$;
revoke all on function public.campus_camera(uuid,uuid,boolean,boolean,text,text,text) from public,anon;
grant execute on function public.campus_camera(uuid,uuid,boolean,boolean,text,text,text) to authenticated;

create table campus_access.passes(
 tenant uuid not null references public.tenants(id), issuer uuid not null,
 login text primary key, digest bytea not null, issued timestamptz not null default now(), used timestamptz
);
alter table campus_access.passes enable row level security;
revoke all on campus_access.passes from public,anon,authenticated;
create function public.campus_guest(p_tenant uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare code text:=substr(replace(gen_random_uuid()::text,'-',''),1,16);
 handle text:='guest-'||substr(gen_random_uuid()::text,1,8)||'@unipathway.pk';
begin
 if not exists(select 1 from unipathway_site_ops.gate where singleton and writes_enabled)
 or not coalesce(campus_access.owner_ok(p_tenant) or (
 unipathway_identity.session_approved() and campus_access.eligible(p_tenant,auth.uid(),'reception')
 and exists(select 1 from campus_access.permissions where person=auth.uid() and tenant=p_tenant and resource='reception' and until_at>now())),false)
 then raise exception 'Guest issuer permission required'; end if;
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 if (select count(*) from campus_access.passes where issuer=auth.uid() and issued>now()-interval '1 hour')>=30 then raise exception 'Issue limit reached'; end if;
 insert into campus_access.passes(tenant,issuer,login,digest) values(p_tenant,auth.uid(),handle,sha256(convert_to(code,'UTF8')));
 return jsonb_build_object('tenant',p_tenant,'login',handle,'code',code);
end $$;
create function campus_access.redeem_guest(handle text,passcode text)
returns table(vlan integer,simultaneous_use integer,session_seconds integer)
language sql security definer set search_path='' as $$
 update campus_access.passes p set used=clock_timestamp() from campus_access.connectors b join public.tenants n on n.id=b.tenant and n.status::text='active'
 where b.login=session_user and b.tenant=p.tenant and p.login=handle and p.digest=sha256(convert_to(passcode,'UTF8'))
 and p.used is null and p.issued>now()-interval '30 minutes' returning 50,1,5400
$$;
revoke all on function campus_access.redeem_guest(text,text),public.campus_guest(uuid) from public,anon,authenticated;
grant execute on function public.campus_guest(uuid) to authenticated;
