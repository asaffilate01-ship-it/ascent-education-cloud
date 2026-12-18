-- REVIEW INPUT ONLY: never run automatically. Requires the tracked institutional
-- wrapper and original school-trials installation. No registration or seed data.
-- The operator must reconcile any legacy bookings before introducing v2.
do $$
begin
 if to_regprocedure('public.unipathway_institutional_access()') is null
 or to_regclass('school_trials.site') is null
 or to_regclass('public.parent_student_links') is null then
  raise exception 'Missing trial/identity/guardian dependency';
 end if;
 if exists(select from school_trials.site) then
  raise exception 'Remove legacy registration through approved reconciliation first';
 end if;
 if exists(select from school_trials.bookings b join school_trials.sessions s on s.id=b.session_id
    where b.cancelled is null and s.starts>now()) then
  raise exception 'Reconcile upcoming legacy reservations first; never infer learner identity';
 end if;
end $$;
-- No legacy public write or private account agenda remains callable after cutover.
revoke all on function public.school_trial_change(text,uuid,text,text,timestamptz,integer,text,text),
 public.school_trial_agenda(boolean), public.school_trial_times(text,text) from public,anon,authenticated;

-- A distinct singleton gate. No row is inserted. Calendar evidence must cover
-- ordinary teaching as well as trials; expiry closes new reservations/listings.
create table school_trials.learner_gate(
 singleton boolean primary key default true check(singleton),
 tenant uuid unique not null references public.tenants(id),
 enabled boolean not null default false,
 calendar_verified_until timestamptz not null check(isfinite(calendar_verified_until)),
 calendar_reference text not null check(length(trim(calendar_reference))>0),
 approval_reference text not null check(length(trim(approval_reference))>0)
);
create table school_trials.resources(
 tenant uuid not null references public.tenants(id), id uuid not null default gen_random_uuid(),
 delivery text not null check(delivery in ('centre','online')),
 capacity integer not null check(capacity between 1 and 20),
 approval_reference text not null check(length(trim(approval_reference))>0),
 enabled boolean not null default false, primary key(tenant,id)
);
-- Private stable tutor identity and approved public presentation.
create table school_trials.approved_tutors(
 tenant uuid not null references public.tenants(id), tutor_id uuid not null,
 tutor text not null check(length(trim(tutor)) between 2 and 70),
 bio text not null check(length(trim(bio)) between 10 and 220),
 consent_reference text not null check(length(trim(consent_reference))>0),
 enabled boolean not null default false, primary key(tenant,tutor_id)
);
-- Ordinary classes and unavailable periods imported/verified by timetable owner.
-- No client write grant. Check half-open intervals against trial session duration.
create table school_trials.calendar_blocks(
 id uuid primary key default gen_random_uuid(), tenant uuid not null references public.tenants(id),
 resource_id uuid, tutor_id uuid, starts timestamptz not null, ends timestamptz not null,
 reference text not null check(length(trim(reference))>0),
 check(resource_id is not null or tutor_id is not null), check(isfinite(starts) and isfinite(ends) and ends>starts),
 foreign key(tenant,resource_id) references school_trials.resources(tenant,id)
);
create table school_trials.learner_sessions(
 id uuid primary key default gen_random_uuid(), tenant uuid not null references public.tenants(id),
 track text not null check(track in ('class-9','class-10','class-11','class-12','matric','fsc','ics','icom','o-levels','igcse','edexcel','as-levels','a-levels','exam-revision','private-candidates')),
 delivery text not null check(delivery in ('centre','online')),
 starts timestamptz not null check(isfinite(starts) and extract(minute from starts at time zone 'Asia/Karachi') in (0,30)
   and extract(second from starts)=0 and extract(hour from starts at time zone 'Asia/Karachi') between 8 and 20),
 resource_id uuid not null, tutor_id uuid not null, seats integer not null check(seats between 1 and 20),
 approval_reference text not null check(length(trim(approval_reference))>0),
 published boolean not null default false, withdrawn boolean not null default false,
 unique(tenant,id),
 foreign key(tenant,resource_id) references school_trials.resources(tenant,id),
 foreign key(tenant,tutor_id) references school_trials.approved_tutors(tenant,tutor_id)
);
create unique index learner_trial_resource_clash on school_trials.learner_sessions(tenant,resource_id,starts) where not withdrawn and published;
create unique index learner_trial_tutor_clash on school_trials.learner_sessions(tenant,tutor_id,starts) where not withdrawn and published;
-- Explicit trial-specific authorization, not implied by attendance/schedule sharing.
-- Operator records verified evidence and exact link revision; no self-grant.
create table school_trials.guardian_trial_permissions(
 link_id uuid primary key references public.parent_student_links(id) on delete cascade,
 verified_at timestamptz not null, approved_by uuid not null,
 evidence_reference text not null check(length(trim(evidence_reference))>0),
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null check(expires_at>approved_at), revoked_at timestamptz
);
create table school_trials.learner_bookings(
 tenant uuid not null, session_id uuid not null, learner_id uuid not null,
 reserved_by uuid not null, reserved_at timestamptz not null default clock_timestamp(),
 cancelled_at timestamptz, cancelled_by uuid,
 primary key(session_id,learner_id),
 foreign key(tenant,session_id) references school_trials.learner_sessions(tenant,id),
 check((cancelled_at is null)=(cancelled_by is null))
);
create index learner_trial_active on school_trials.learner_bookings(tenant,learner_id) where cancelled_at is null;
create table school_trials.learner_booking_events(
 id uuid primary key default gen_random_uuid(), tenant uuid not null, session_id uuid not null,
 learner_id uuid not null, actor uuid not null, action text not null check(action in ('reserve','cancel')),
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(tenant,session_id) references school_trials.learner_sessions(tenant,id)
);
alter table school_trials.learner_gate enable row level security;
alter table school_trials.resources enable row level security;
alter table school_trials.approved_tutors enable row level security;
alter table school_trials.calendar_blocks enable row level security;
alter table school_trials.learner_sessions enable row level security;
alter table school_trials.guardian_trial_permissions enable row level security;
alter table school_trials.learner_bookings enable row level security;
alter table school_trials.learner_booking_events enable row level security;
revoke all on all tables in schema school_trials from public,anon,authenticated;

-- Use explicit tenant, actual role membership and approved session on every private read/write.
create function school_trials.actor_role(p_tenant uuid,p_role text,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from public.profiles p join public.user_roles r on r.user_id=p.user_id and r.tenant_id=p.tenant_id
 where p.user_id=p_actor and p.tenant_id=p_tenant and r.role::text=p_role)
$$;
create function school_trials.authorized_learner(p_tenant uuid,p_actor uuid,p_learner uuid)
returns boolean language sql stable set search_path='' as $$
 select school_trials.actor_role(p_tenant,'student',p_learner)
 and ((p_actor=p_learner) or (school_trials.actor_role(p_tenant,'parent_guardian',p_actor)
 and exists(select from public.parent_student_links l join school_trials.guardian_trial_permissions c on c.link_id=l.id
 where l.tenant_id=p_tenant and l.parent_id=p_actor and l.student_id=p_learner and l.verified
 and c.approved_by not in (p_actor,p_learner)
 and (school_trials.actor_role(p_tenant,'admissions_admin',c.approved_by) or school_trials.actor_role(p_tenant,'centre_director',c.approved_by))
 and l.verified_at=c.verified_at and l.verified_by is not null and nullif(trim(l.verification_reference),'') is not null
 and c.approved_at<=now() and c.expires_at>now() and c.revoked_at is null)))
$$;
-- A previously revoked/reverified link must never resurrect approval.
create function school_trials.invalidate_trial_permission() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (new.parent_id,new.student_id,new.tenant_id,new.verified,new.verified_at,new.verified_by,new.verification_reference)
    is distinct from (old.parent_id,old.student_id,old.tenant_id,old.verified,old.verified_at,old.verified_by,old.verification_reference) then
  update school_trials.guardian_trial_permissions set revoked_at=clock_timestamp() where link_id=old.id and revoked_at is null;
 end if;
 return new;
end $$;
revoke all on function school_trials.invalidate_trial_permission() from public,anon,authenticated;
create trigger school_trial_permission_link_change after update on public.parent_student_links
 for each row execute function school_trials.invalidate_trial_permission();
create function school_trials.slot_verified(p_session school_trials.learner_sessions)
returns boolean language sql stable set search_path='' as $$
 select exists(select from school_trials.resources r join school_trials.approved_tutors t on t.tenant=r.tenant
 where r.tenant=p_session.tenant and r.id=p_session.resource_id and r.delivery=p_session.delivery
 and r.enabled and r.capacity>=p_session.seats and t.tutor_id=p_session.tutor_id and t.enabled
 and exists(select from public.profiles p where p.tenant_id=t.tenant and p.user_id=t.tutor_id))
 and not exists(select from school_trials.calendar_blocks b where b.tenant=p_session.tenant
 and (b.resource_id=p_session.resource_id or b.tutor_id=p_session.tutor_id)
 and b.starts<p_session.starts+interval '30 minutes' and b.ends>p_session.starts)
$$;
revoke all on function school_trials.actor_role(uuid,text,uuid),school_trials.authorized_learner(uuid,uuid,uuid),
 school_trials.slot_verified(school_trials.learner_sessions) from public,anon,authenticated;
-- Explicit public aggregate only. No learner identity, private room id or join link.
create function public.school_trial_v2_times(p_track text,p_delivery text)
returns table(id uuid,starts timestamptz,tutor text,bio text,available bigint)
language sql stable security definer set search_path='' as $$
 select s.id,s.starts,t.tutor,t.bio,s.seats-count(b.learner_id)
 from school_trials.learner_sessions s join school_trials.learner_gate g on g.tenant=s.tenant
 join public.tenants n on n.id=s.tenant and n.status='active'
 join school_trials.approved_tutors t on t.tenant=s.tenant and t.tutor_id=s.tutor_id
 left join school_trials.learner_bookings b on b.session_id=s.id and b.cancelled_at is null
 where g.enabled and g.calendar_verified_until>=s.starts+interval '30 minutes'
 and s.published and not s.withdrawn and s.starts>now() and s.track=p_track and s.delivery=p_delivery
 and school_trials.slot_verified(s)
 group by s.id,t.tutor,t.bio order by s.starts,s.id limit 100
$$;
-- Only explicit same-centre authorized learner choices. Private identity never in URL or public listing.
create function public.school_trial_v2_learners()
returns table(id uuid,label text)
language sql stable security definer set search_path='' as $$
 select p.user_id,p.full_name::text from public.profiles p join school_trials.learner_gate g on g.tenant=p.tenant_id
 join public.tenants n on n.id=g.tenant and n.status='active'
 where auth.uid() is not null and public.unipathway_institutional_access() is true
 and g.enabled and school_trials.authorized_learner(g.tenant,auth.uid(),p.user_id)
 order by p.full_name,p.user_id limit 101
$$;
-- Single gate row lock serializes all trial RPC writes, including distinct guardian
-- accounts attempting to book the same learner or last seat. Operator changes to
-- schedule/resources/consent must acquire the SAME row first.
create function public.school_trial_v2_change(p_action text,p_id uuid,p_learner uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); g school_trials.learner_gate; s school_trials.learner_sessions; changed boolean;
begin
 if a is null or public.unipathway_institutional_access() is not true then raise exception 'Access denied'; end if;
 select lg.* into g from school_trials.learner_gate lg join public.tenants n on n.id=lg.tenant and n.status='active'
 where lg.enabled for update of lg;
 if g.tenant is null then raise exception 'Access denied';end if;
 if p_action in ('publish','withdraw') then
  if p_learner is not null or not (school_trials.actor_role(g.tenant,'admissions_admin',a) or school_trials.actor_role(g.tenant,'centre_director',a))
  then raise exception 'Access denied';end if;
 else
  if p_learner is null or not school_trials.authorized_learner(g.tenant,a,p_learner) then raise exception 'Access denied';end if;
  -- Lock verified link(s) and dedicated consent against concurrent revocation.
  if a<>p_learner then
   perform 1 from public.parent_student_links l join school_trials.guardian_trial_permissions c on c.link_id=l.id
   where l.tenant_id=g.tenant and l.parent_id=a and l.student_id=p_learner for update of l,c;
   if not school_trials.authorized_learner(g.tenant,a,p_learner) then raise exception 'Access denied';end if;
  end if;
 end if;
 select * into s from school_trials.learner_sessions where id=p_id and tenant=g.tenant and not withdrawn for update;
 if not found or s.starts<=clock_timestamp() then raise exception 'Unavailable';end if;
 if p_action='withdraw' then
  if exists(select from school_trials.learner_bookings where session_id=p_id and cancelled_at is null) then raise exception 'Resolve bookings first';end if;
  update school_trials.learner_sessions set withdrawn=true where id=p_id;
 elsif p_action='publish' then
  if s.starts>clock_timestamp()+interval '180 days' or g.calendar_verified_until<s.starts+interval '30 minutes'
    or not school_trials.slot_verified(s) then raise exception 'Unavailable';end if;
  update school_trials.learner_sessions set published=true where id=p_id;
 elsif p_action='reserve' then
  if not s.published or g.calendar_verified_until<s.starts+interval '30 minutes' or not school_trials.slot_verified(s) then raise exception 'Unavailable';end if;
  if exists(select from school_trials.learner_bookings where session_id=p_id and learner_id=p_learner and cancelled_at is null) then return p_id;end if;
  if (select count(*) from school_trials.learner_bookings where session_id=p_id and cancelled_at is null)>=s.seats
  or exists(select from school_trials.learner_bookings b join school_trials.learner_sessions x on x.id=b.session_id
   where b.tenant=g.tenant and b.learner_id=p_learner and b.cancelled_at is null and x.starts>clock_timestamp()
   and (x.starts=s.starts or x.track=s.track)) then raise exception 'Unavailable';end if;
  insert into school_trials.learner_bookings(tenant,session_id,learner_id,reserved_by)
  values(g.tenant,p_id,p_learner,a) on conflict(session_id,learner_id) do update
   set reserved_by=a,reserved_at=clock_timestamp(),cancelled_at=null,cancelled_by=null;
  changed:=true;
 elsif p_action='cancel' then
  update school_trials.learner_bookings set cancelled_at=clock_timestamp(),cancelled_by=a
  where session_id=p_id and learner_id=p_learner and tenant=g.tenant and cancelled_at is null;
  changed:=found;
  if not changed and not exists(select from school_trials.learner_bookings where session_id=p_id and learner_id=p_learner and tenant=g.tenant) then
   raise exception 'Unavailable';end if;
 else raise exception 'Invalid action';end if;
 if changed then insert into school_trials.learner_booking_events(tenant,session_id,learner_id,actor,action) values(g.tenant,p_id,p_learner,a,p_action);end if;
 return p_id;
end $$;
-- Exact authorized learner agenda; staff register is deliberately a different RPC.
create function public.school_trial_v2_agenda(p_learner uuid)
returns table(id uuid,track text,delivery text,starts timestamptz,tutor text)
language plpgsql stable security definer set search_path='' as $$
declare g uuid;
begin
 select lg.tenant into g from school_trials.learner_gate lg join public.tenants n on n.id=lg.tenant and n.status='active' where lg.enabled;
 if auth.uid() is null or g is null or public.unipathway_institutional_access() is not true
 or not school_trials.authorized_learner(g,auth.uid(),p_learner) then raise exception 'Access denied';end if;
 return query select s.id,s.track,s.delivery,s.starts,t.tutor from school_trials.learner_bookings b
 join school_trials.learner_sessions s on s.id=b.session_id join school_trials.approved_tutors t on t.tenant=s.tenant and t.tutor_id=s.tutor_id
 where b.tenant=g and b.learner_id=p_learner and b.cancelled_at is null and s.starts>now()
 order by s.starts,s.id limit 101;
end $$;
create function public.school_trial_v2_staff()
returns table(id uuid,track text,delivery text,starts timestamptz,tutor text,published boolean,available bigint)
language plpgsql stable security definer set search_path='' as $$
declare g uuid;
begin
 select lg.tenant into g from school_trials.learner_gate lg join public.tenants n on n.id=lg.tenant and n.status='active' where lg.enabled;
 if auth.uid() is null or g is null or public.unipathway_institutional_access() is not true
 or not (school_trials.actor_role(g,'centre_director',auth.uid()) or school_trials.actor_role(g,'admissions_admin',auth.uid())) then raise exception 'Access denied';end if;
 return query select s.id,s.track,s.delivery,s.starts,t.tutor,s.published,s.seats-count(b.learner_id)
 from school_trials.learner_sessions s join school_trials.approved_tutors t on t.tenant=s.tenant and t.tutor_id=s.tutor_id
 left join school_trials.learner_bookings b on b.session_id=s.id and b.cancelled_at is null
 where s.tenant=g and s.starts>now() and not s.withdrawn group by s.id,t.tutor order by s.starts,s.id limit 101;
end $$;
create function public.school_trial_v2_register(p_id uuid)
returns table(learner_id uuid,learner_name text)
language plpgsql stable security definer set search_path='' as $$
declare g uuid;
begin
 select lg.tenant into g from school_trials.learner_gate lg join public.tenants n on n.id=lg.tenant and n.status='active' where lg.enabled;
 if auth.uid() is null or g is null or public.unipathway_institutional_access() is not true
 or not (school_trials.actor_role(g,'centre_director',auth.uid()) or school_trials.actor_role(g,'admissions_admin',auth.uid()))
 then raise exception 'Access denied';end if;
 return query select b.learner_id,p.full_name::text from school_trials.learner_bookings b
 join public.profiles p on p.user_id=b.learner_id and p.tenant_id=b.tenant
 where b.tenant=g and b.session_id=p_id and b.cancelled_at is null order by p.full_name,b.learner_id limit 21;
end $$;
revoke all on function public.school_trial_v2_times(text,text),public.school_trial_v2_learners(),
 public.school_trial_v2_change(text,uuid,uuid),public.school_trial_v2_agenda(uuid),
 public.school_trial_v2_staff(),public.school_trial_v2_register(uuid) from public,anon,authenticated;
grant execute on function public.school_trial_v2_times(text,text) to anon,authenticated;
grant execute on function public.school_trial_v2_learners(),public.school_trial_v2_change(text,uuid,uuid),
 public.school_trial_v2_agenda(uuid),public.school_trial_v2_staff(),public.school_trial_v2_register(uuid) to authenticated;
