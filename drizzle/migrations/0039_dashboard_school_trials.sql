-- Tracked migration input for the restricted hosted campus installation only.
-- Session checks use the authenticated caller and expose only a boolean.
do $preflight$
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null
    or to_regprocedure('public.unipathway_institutional_access()') is not null
 then raise exception 'Reconcile identity function signatures first'; end if;
end $preflight$;
CREATE FUNCTION public.unipathway_institutional_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_identity.session_approved() $fn$;
REVOKE ALL ON FUNCTION public.unipathway_institutional_access() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_institutional_access() TO authenticated;
do $verify$
begin
 if has_function_privilege('anon','public.unipathway_institutional_access()','EXECUTE')
 or not has_function_privilege('authenticated','public.unipathway_institutional_access()','EXECUTE')
 or not has_function_privilege('authenticated','unipathway_identity.session_approved()','EXECUTE')
 then raise exception 'Unexpected session check permissions'; end if;
end $verify$;
-- Additive tracked migration input. Empty site registration keeps the public listing closed.
create schema school_trials;
revoke all on schema school_trials from public,anon,authenticated;
create table school_trials.site(singleton boolean primary key default true check(singleton),tenant uuid unique not null references public.tenants(id));
create table school_trials.sessions(
 id uuid primary key default gen_random_uuid(), tenant uuid not null references public.tenants(id),
 track text not null check(track in ('class-9','class-10','class-11','class-12','matric','fsc','ics','icom','o-levels','igcse','edexcel','as-levels','a-levels','exam-revision','private-candidates')),
 delivery text not null check(delivery in ('online','centre')),
 starts timestamptz not null, tutor text not null check(length(trim(tutor)) between 2 and 70),
 bio text not null check(length(trim(bio)) between 10 and 220),
 seats integer not null check(seats between 1 and 20), publisher uuid not null,
 withdrawn boolean not null default false, created timestamptz not null default now(),
 unique(tenant,track,delivery,starts));
create table school_trials.bookings(
 session_id uuid references school_trials.sessions(id),account uuid not null,
 reserved timestamptz not null default now(),cancelled timestamptz,primary key(session_id,account));
create index on school_trials.bookings(account) where cancelled is null;
alter table school_trials.sessions enable row level security;
alter table school_trials.bookings enable row level security;
alter table school_trials.site enable row level security;
revoke all on all tables in schema school_trials from public,anon,authenticated;
create function public.school_trial_times(p_track text,p_delivery text)
returns table(id uuid,starts timestamptz,tutor text,bio text,available bigint,mine boolean)
language sql stable security definer set search_path='' as $$
 select s.id,s.starts,s.tutor,s.bio,s.seats-count(b.account),
 coalesce(bool_or(b.account=auth.uid() and public.unipathway_institutional_access()),false)
 from school_trials.sessions s join school_trials.site c on c.tenant=s.tenant
 join public.tenants t on t.id=s.tenant and t.status='active'
 left join school_trials.bookings b on b.session_id=s.id and b.cancelled is null
 where s.track=p_track and s.delivery=p_delivery and not s.withdrawn and s.starts>now()
 group by s.id order by s.starts limit 100
$$;
create function public.school_trial_change(p_action text,p_id uuid default null,p_track text default null,p_delivery text default null,p_starts timestamptz default null,p_seats integer default null,p_tutor text default null,p_bio text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); centre uuid; target school_trials.sessions; receipt uuid;
begin
 if actor is null or public.unipathway_institutional_access() is not true then raise exception 'Access denied';end if;
 select c.tenant into centre from school_trials.site c join public.tenants t on t.id=c.tenant and t.status='active'
 join public.profiles p on p.tenant_id=c.tenant and p.user_id=actor for update of p;
 if centre is null then raise exception 'Access denied'; end if;
 if p_action in ('publish','withdraw') then
  if not exists(select from public.user_roles where tenant_id=centre and user_id=actor and role::text in ('centre_director','admissions_admin')) then raise exception 'Access denied';end if;
  if p_action='publish' then
   if p_starts is null or p_starts<=now() or p_starts>now()+interval '180 days' or not isfinite(p_starts)
    or extract(minute from p_starts at time zone 'Asia/Karachi') not in (0,30) or extract(second from p_starts)<>0
    or extract(hour from p_starts at time zone 'Asia/Karachi') not between 8 and 20 then raise exception 'Invalid session time';end if;
   insert into school_trials.sessions(tenant,track,delivery,starts,seats,tutor,bio,publisher)
    values(centre,p_track,p_delivery,p_starts,p_seats,trim(p_tutor),trim(p_bio),actor) returning id into receipt;
   return receipt;
  end if;
 elsif not exists(select from public.user_roles where tenant_id=centre and user_id=actor and role::text in ('student','parent_guardian')) then raise exception 'Access denied';end if;
 select * into target from school_trials.sessions where tenant=centre and id=p_id and not withdrawn for update;
 if not found or target.starts<=clock_timestamp() then raise exception 'Unavailable';end if;
 if p_action='withdraw' then
  if exists(select from school_trials.bookings where session_id=p_id and cancelled is null) then raise exception 'Resolve existing bookings first';end if;
  update school_trials.sessions set withdrawn=true where id=p_id;
 elsif p_action='cancel' then
  update school_trials.bookings set cancelled=clock_timestamp() where account=actor and session_id=p_id and cancelled is null;
  if not found then raise exception 'Booking missing';end if;
 elsif p_action='reserve' then
  if exists(select from school_trials.bookings where account=actor and session_id=p_id and cancelled is null) then return p_id;end if;
  if (select count(*) from school_trials.bookings where session_id=p_id and cancelled is null)>=target.seats
   or exists(select from school_trials.bookings b join school_trials.sessions s on s.id=b.session_id where b.account=actor and b.cancelled is null and s.starts>now() and (s.starts=target.starts or s.track=target.track)) then raise exception 'Unavailable';end if;
  insert into school_trials.bookings(session_id,account) values(p_id,actor)
  on conflict(session_id,account) do update set reserved=clock_timestamp(),cancelled=null;
 else raise exception 'Invalid action';end if;
 return p_id;
end $$;
revoke all on function public.school_trial_times(text,text),public.school_trial_change(text,uuid,text,text,timestamptz,integer,text,text) from public,anon,authenticated;
grant execute on function public.school_trial_times(text,text) to anon,authenticated;
grant execute on function public.school_trial_change(text,uuid,text,text,timestamptz,integer,text,text) to authenticated;

create function public.school_trial_agenda(p_staff boolean default false)
returns table(id uuid,track text,delivery text,starts timestamptz,tutor text,holder text)
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); centre uuid;
begin
 if actor is null or public.unipathway_institutional_access() is not true then raise exception 'Access denied';end if;
 select c.tenant into centre from school_trials.site c join public.tenants t on t.id=c.tenant and t.status='active'
 join public.profiles p on p.tenant_id=c.tenant and p.user_id=actor;
 if centre is null or not exists(select from public.user_roles r where r.user_id=actor and r.tenant_id=centre and
 ((p_staff is true and r.role::text in ('admissions_admin','centre_director')) or
 (p_staff is false and r.role::text in ('student','parent_guardian')))) then raise exception 'Access denied';end if;
 return query select s.id,s.track,s.delivery,s.starts,s.tutor,case when p_staff then p.full_name::text else null::text end
 from school_trials.sessions s join school_trials.bookings b on b.session_id=s.id and b.cancelled is null
 join public.profiles p on p.user_id=b.account and p.tenant_id=s.tenant
 where s.tenant=centre and s.starts>now() and not s.withdrawn and (p_staff or b.account=actor)
 order by s.starts,s.id,b.account limit 501;
end $$;
revoke all on function public.school_trial_agenda(boolean) from public,anon;
grant execute on function public.school_trial_agenda(boolean) to authenticated;

-- Optional editorial feed. No client write grant. An operator publishes only independently
-- reviewed, de-identified copy and retains evidence in the centre's private files.
create table school_trials.highlights(
 id uuid primary key default gen_random_uuid(),
 tenant uuid not null references public.tenants(id),
 category text not null check(category in ('Family feedback','Learning achievement')),
 excerpt text not null check(length(trim(excerpt)) between 15 and 320),
 evidence_reference text not null check(length(trim(evidence_reference))>0),
 consent_reference text not null check(length(trim(consent_reference))>0),
 author uuid not null,reviewer uuid not null check(reviewer<>author),
 approved_at timestamptz not null,expires_at timestamptz not null check(expires_at>approved_at),withdrawn_at timestamptz
);
alter table school_trials.highlights enable row level security;
revoke all on school_trials.highlights from public,anon,authenticated;
create function public.school_highlights()
returns table(category text,excerpt text)
language sql stable security definer set search_path='' as $$
 select h.category,h.excerpt from school_trials.highlights h
 join school_trials.site c on c.tenant=h.tenant
 join public.tenants t on t.id=c.tenant and t.status='active'
 where h.approved_at<=now() and h.expires_at>now() and h.withdrawn_at is null
 order by h.approved_at desc,h.id limit 6
$$;
revoke all on function public.school_highlights() from public,anon,authenticated;
grant execute on function public.school_highlights() to anon,authenticated;