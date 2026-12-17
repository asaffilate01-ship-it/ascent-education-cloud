-- Apply after campus-access-forward in the same reviewed rollout. No connector role is created.
create table campus_access.links (
 tenant uuid not null references public.tenants(id), asset text not null,
 status text not null check(status in ('online','offline','unknown')),
 observed timestamptz not null default now(), primary key(tenant,asset),
 check(asset ~ '^(ptcl|stormfiber|switch|lab-switch|dvr|ap-[1-8]|screen-[1-9])$')
);
create table campus_access.leases (
 tenant uuid not null references public.tenants(id), account text not null, device text not null,
 ticket uuid primary key default gen_random_uuid(), vlan integer not null check(vlan in(20,30,40,50)),
 started timestamptz not null default clock_timestamp(), deadline timestamptz not null,
 stopped timestamptz, check(device ~ '^[0-9a-f]{64}$')
);
create index campus_lease_lookup on campus_access.leases(tenant,account,deadline) where stopped is null;
create table campus_access.delegates (
 tenant uuid not null references public.tenants(id), person uuid not null, capability text not null
 check(capability ~ '^(network|floor|screen-[1-9])$'), expires timestamptz not null,
 primary key(tenant,person,capability)
);
create table campus_access.notices (
 tenant uuid not null references public.tenants(id), screen text not null check(screen ~ '^screen-[1-9]$'),
 message text not null check(length(message) between 1 and 240), expires timestamptz not null,
 primary key(tenant,screen)
);
alter table campus_access.links enable row level security;
alter table campus_access.leases enable row level security;
alter table campus_access.delegates enable row level security;
alter table campus_access.notices enable row level security;
revoke all on campus_access.links,campus_access.leases,campus_access.delegates,campus_access.notices from public,anon,authenticated;

-- Only bind dedicated LOGIN roles via a direct, verified TLS connection.
create function campus_access.site() returns uuid language sql stable security definer set search_path='' as $$
 select b.tenant from campus_access.connectors b join public.tenants t on t.id=b.tenant
 where b.login=session_user and t.status::text='active'
$$;
create function campus_access.report(asset_key text,health text) returns void
language plpgsql security definer set search_path='' as $$
begin
 insert into campus_access.links values(campus_access.site(),asset_key,health,clock_timestamp())
 on conflict(tenant,asset) do update set status=excluded.status,observed=excluded.observed;
end $$;

-- RADIUS must authenticate the certificate first. Serialize allocation across all APs.
create function campus_access.admit(identity_email text,device_hash text,guest_code text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=campus_access.site(); mail text:=lower(identity_email); policy record; token uuid; remaining int;
begin
 if t is null or device_hash is null or device_hash !~ '^[0-9a-f]{64}$' or mail is null or length(mail)>254 then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(t::text||mail,0));
 if guest_code is null then
   select * into policy from campus_access.radius_policy(mail);
 else
   select * into policy from campus_access.redeem_guest(mail,guest_code);
 end if;
 if policy.vlan is null or policy.session_seconds<1 then return null; end if;
 -- Retransmitted authorisation for the same credential does not extend the original deadline.
 select ticket,floor(extract(epoch from deadline-clock_timestamp()))::int into token,remaining
 from campus_access.leases where tenant=t and account=mail and device=device_hash and vlan=policy.vlan
 and stopped is null and deadline>clock_timestamp() order by deadline desc limit 1;
 if token is null then
  if (select count(*) from campus_access.leases where tenant=t and account=mail and stopped is null
       and deadline>clock_timestamp())>=policy.simultaneous_use then return null; end if;
  remaining:=policy.session_seconds;
  insert into campus_access.leases(tenant,account,device,vlan,deadline)
  values(t,mail,device_hash,policy.vlan,now()+make_interval(secs=>remaining)) returning ticket into token;
 end if;
 if remaining<1 then return null; end if;
 return jsonb_build_object('ticket',token,'vlan',policy.vlan,'seconds',least(remaining,policy.session_seconds));
end $$;
create function campus_access.stop_lease(token uuid,device_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update campus_access.leases set stopped=clock_timestamp() where tenant=campus_access.site()
 and ticket=token and device=device_hash and stopped is null;
 return found;
end $$;

create function campus_access.can_delegate(t uuid,u uuid,k text) returns boolean
language sql stable security definer set search_path='' as $$
 select unipathway_identity.account_approved(u) and exists(
 select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=t
 join public.tenants n on n.id=t and n.status::text='active' where r.user_id=u and r.tenant_id=t
 and ((k='network' and r.role::text in ('office_admin','centre_director'))
 or ((k='floor' or k ~ '^screen-[1-9]$') and r.role::text in ('centre_director','lecturer','programme_leader','assessor'))))
$$;
create function campus_access.has_scope(t uuid,k text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(campus_access.owner_ok(t) or (unipathway_identity.session_approved()
 and campus_access.can_delegate(t,auth.uid(),k) and exists(
 select 1 from campus_access.delegates d where d.tenant=t and d.person=auth.uid()
 and d.capability=k and d.expires>now())),false)
$$;
-- Delegates receive equipment status only. Names, account activity and audit require an owner.
create function public.campus_overview(p_tenant uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not campus_access.has_scope(p_tenant,'network') then raise exception 'Network permission required'; end if;
 result:=jsonb_build_object('tenant',p_tenant,'links',(select coalesce(jsonb_agg(x),'[]') from
 (select asset,case when observed<now()-interval '3 minutes' then 'stale' else status end as status,observed
 from campus_access.links where tenant=p_tenant order by asset) x));
 if not coalesce(campus_access.owner_ok(p_tenant),false) then return result; end if;
 return result||jsonb_build_object(
 'delegates',(select coalesce(jsonb_agg(x),'[]') from (select d.person,d.capability,d.expires,a.email
 from campus_access.delegates d left join auth.users a on a.id=d.person where d.tenant=p_tenant and d.expires>now() order by d.expires) x),
 'sessions',(select coalesce(jsonb_agg(x),'[]') from (select account,vlan,started,deadline,stopped from campus_access.leases
 where tenant=p_tenant order by started desc limit 100) x),
 'events',(select coalesce(jsonb_agg(x),'[]') from (select h.resource,h.profile,h.changed_at,h.until_at,a.email as actor,b.email as subject
 from campus_access.history h left join auth.users a on a.id=h.actor left join auth.users b on b.id=h.person
 where h.tenant=p_tenant order by h.changed_at desc limit 100) x),
 'notices',(select coalesce(jsonb_agg(x),'[]') from (select screen,message,expires from campus_access.notices where tenant=p_tenant and expires>now() order by screen) x));
end $$;

create function public.campus_manage(p_tenant uuid,p_action text,p_scope text,p_value text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); expiry timestamptz:=now(); i int; ch text; count_new int:=0;
begin
 if not coalesce(campus_access.owner_ok(p_tenant),false) or not exists(select 1 from unipathway_site_ops.gate where singleton and writes_enabled)
 then raise exception 'Owner write access required'; end if;
 if p_action='grant' then
  select id into strict u from auth.users where lower(email)=lower(trim(p_value)) and email_confirmed_at is not null
    and lower(email) ~ '^[a-z0-9._+-]+@unipathway[.]pk$';
  if not coalesce(campus_access.can_delegate(p_tenant,u,p_scope),false) then raise exception 'Ineligible account'; end if;
  expiry:=now()+interval '30 days';
  insert into campus_access.delegates values(p_tenant,u,p_scope,expiry)
   on conflict(tenant,person,capability) do update set expires=excluded.expires;
 elsif p_action='revoke' then
  u:=p_value::uuid;
  delete from campus_access.delegates where tenant=p_tenant and person=u and capability=p_scope;
  if not found then raise exception 'Assignment changed'; end if;
 elsif p_action in ('post','clear') and p_scope ~ '^(screen-[1-9]|all)$' then
  if p_action='clear' then
   delete from campus_access.notices where tenant=p_tenant and (screen=p_scope or p_scope='all');
  else
   expiry:=now()+interval '15 minutes';
   insert into campus_access.notices select p_tenant,'screen-'||s,btrim(p_value),expiry
   from generate_series(1,9) s where p_scope='all' or p_scope='screen-'||s
   on conflict(tenant,screen) do update set message=excluded.message,expires=excluded.expires;
  end if;
 elsif p_action='prepare' and p_scope='dvr' and p_value='16' then
  for i in 1..16 loop
   ch:='dvr1_ch'||lpad(i::text,2,'0');
   insert into public.unipathway_cctv_cameras(tenant_id,name,location,provider_camera_id,enabled,security_live,security_playback)
    values(p_tenant,'Camera '||lpad(i::text,2,'0'),'Floor 1 · DVR 1',ch,false,false,false)
    on conflict(tenant_id,provider_camera_id) do nothing;
   if found then count_new:=count_new+1; end if;
  end loop;
 else raise exception 'Unsupported action'; end if;
 insert into campus_access.history values(p_tenant,auth.uid(),u,p_scope,p_action,now(),expiry);
 return jsonb_build_object('tenant',p_tenant,'action',p_action,'created',count_new);
end $$;
create function public.campus_screen(p_tenant uuid,p_screen text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if p_screen is null or p_screen !~ '^screen-[1-9]$' or not campus_access.has_scope(p_tenant,p_screen) then raise exception 'Screen not assigned'; end if;
 return jsonb_build_object('tenant',p_tenant,'screen',p_screen,'notice',(select jsonb_build_object('text',message,'expires',expires)
 from campus_access.notices where tenant=p_tenant and screen=p_screen and expires>now()));
end $$;
revoke all on function campus_access.site(),campus_access.report(text,text),campus_access.admit(text,text,text),
 campus_access.stop_lease(uuid,text),campus_access.can_delegate(uuid,uuid,text),campus_access.has_scope(uuid,text) from public,anon,authenticated;
revoke all on function public.campus_overview(uuid),public.campus_manage(uuid,text,text,text),public.campus_screen(uuid,text) from public,anon;
grant execute on function public.campus_overview(uuid),public.campus_manage(uuid,text,text,text),public.campus_screen(uuid,text) to authenticated;

-- The local live proxy may only release an audited, current channel on its own recorder.
create function campus_access.may_stream(event_id uuid,viewer uuid,channel text,viewer_role text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
 select 1 from public.cctv_access_events e join public.unipathway_cctv_cameras c
 on e.camera_id=c.id and e.tenant_id=c.tenant_id join public.user_roles r on r.user_id=e.user_id
 join public.profiles p on p.user_id=e.user_id
 where e.id=event_id and e.tenant_id=campus_access.site() and e.user_id=viewer and e.mode='live'
 and e.created_at>now()-interval '5 minutes' and c.enabled and c.provider_camera_id=channel
 and unipathway_identity.account_approved(viewer) and r.role::text=viewer_role and
 ((viewer_role='superadmin' and r.tenant_id is null and exists(select 1 from campus_access.owners o where o.tenant=c.tenant_id and o.person=viewer)
 and exists(select 1 from unipathway_site_ops.gate where singleton and owner_reads_enabled))
 or (viewer_role='security_officer' and r.tenant_id=c.tenant_id and p.tenant_id=c.tenant_id and c.security_live
 and exists(select 1 from campus_access.permissions x where x.person=viewer and x.tenant=c.tenant_id and x.resource=c.id::text and x.until_at>now()))))
$$;
revoke all on function campus_access.may_stream(uuid,uuid,text,text) from public,anon,authenticated;
notify pgrst,'reload schema';

-- Named invitations. No financial orders, third-party accounts or remote desktop access.
create table campus_access.rooms(
 id uuid primary key default gen_random_uuid(),tenant uuid not null references public.tenants(id),
 tutor uuid not null,task text not null check(length(btrim(task)) between 5 and 240),
 deadline timestamptz not null default now()+interval '3 hours', ended timestamptz
);
create table campus_access.seats(
 room uuid references campus_access.rooms(id),person uuid not null, status text not null default 'invited'
 check(status in ('invited','working','help','submitted','left')),response text check(length(response)<=1000),
 seen timestamptz, primary key(room,person)
);
alter table campus_access.rooms enable row level security;
alter table campus_access.seats enable row level security;
revoke all on campus_access.rooms,campus_access.seats from public,anon,authenticated;
create function campus_access.has_floor_tutor(t uuid,u uuid) returns boolean language sql stable security definer set search_path='' as $$
 select (campus_access.can_delegate(t,u,'floor') and exists(select 1 from campus_access.delegates where tenant=t and person=u and capability='floor' and expires>now()))
 or (unipathway_identity.account_approved(u) and exists(select 1 from campus_access.owners o join public.user_roles r on r.user_id=o.person
 where o.tenant=t and o.person=u and r.role::text='superadmin' and r.tenant_id is null))
$$;
revoke all on function campus_access.has_floor_tutor(uuid,uuid) from public,anon,authenticated;
create function public.campus_floor(p_tenant uuid,p_as text,p_action text,p_room uuid default null,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); teacher boolean:=p_as='tutor'; who uuid; active_room uuid:=p_room; payload jsonb;
begin
 if not coalesce(unipathway_identity.session_approved() and
 ((p_as='tutor' and campus_access.has_scope(p_tenant,'floor')) or
 (p_as='student' and campus_access.eligible(p_tenant,me,'student'))),false)
 then raise exception 'Floor permission required'; end if;
 if p_action<>'list' and not exists(select 1 from unipathway_site_ops.gate where singleton and writes_enabled) then raise exception 'Writes disabled'; end if;
 if p_action='open' and teacher then
  perform pg_advisory_xact_lock(hashtextextended(me::text,1));
  if exists(select 1 from campus_access.rooms where tenant=p_tenant and tutor=me and ended is null and deadline>now()) then raise exception 'Already open'; end if;
  insert into campus_access.rooms(tenant,tutor,task) values(p_tenant,me,btrim(p_value)) returning id into active_room;
 elsif p_action<>'list' then
  select tutor into strict who from campus_access.rooms where id=p_room and tenant=p_tenant and deadline>now() and ended is null for update;
  if not coalesce(campus_access.has_floor_tutor(p_tenant,who),false) then raise exception 'Tutor permission ended'; end if;
  if teacher and who=me and p_action='invite' then
   select id into strict who from auth.users where lower(email)=lower(trim(p_value)) and email_confirmed_at is not null;
   if not coalesce(campus_access.eligible(p_tenant,who,'student'),false) then raise exception 'Active enrolment required'; end if;
   insert into campus_access.seats(room,person) values(p_room,who) on conflict do nothing;
  elsif teacher and who=me and p_action='end' then
   update campus_access.rooms set ended=now() where id=p_room;
  elsif teacher and who=me and p_action='remove' then
   delete from campus_access.seats where room=p_room and person=p_value::uuid;
   if not found then raise exception 'Unknown seat'; end if;
  elsif not teacher and p_action in ('working','help','submitted','left','heartbeat') then
   if p_action='submitted' and coalesce(length(trim(p_value)),0)<5 then raise exception 'Explain your decision'; end if;
   update campus_access.seats set status=case when p_action='heartbeat' then status else p_action end,
    seen=now(),response=case when p_action='submitted' then btrim(p_value) else response end
    where room=p_room and person=me and (p_action='working' or status not in ('invited','left'));
   if not found then raise exception 'Join an assigned seat first'; end if;
  else raise exception 'Access denied'; end if;
 end if;
 select coalesce(jsonb_agg(x order by x.deadline),'[]') into payload from (
  select r.id,r.task,r.deadline,(select coalesce(jsonb_agg(jsonb_build_object('person',s.person,
     'name',p.full_name,'status',s.status,'recent',coalesce(s.seen>now()-interval '60 seconds' and s.status<>'left',false),
     'response',s.response) order by p.full_name),'[]')
   from campus_access.seats s join public.profiles p on p.user_id=s.person and p.tenant_id=r.tenant
   where s.room=r.id and (teacher or s.person=me)) as seats
  from campus_access.rooms r where r.tenant=p_tenant and r.deadline>now() and r.ended is null
   and campus_access.has_floor_tutor(r.tenant,r.tutor)
   and ((teacher and r.tutor=me) or (not teacher and exists(select 1 from campus_access.seats where person=me and room=r.id)))
 ) x;
 return jsonb_build_object('tenant',p_tenant,'action',p_action,'room',active_room,'rooms',payload);
end $$;
revoke all on function public.campus_floor(uuid,text,text,uuid,text) from public,anon;
grant execute on function public.campus_floor(uuid,text,text,uuid,text) to authenticated;
