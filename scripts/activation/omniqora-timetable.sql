-- Optional, separate from schedule-notifications.sql. Empty bindings disable all access.
-- Requires authenticated institutional access, timetable audit and exclusion constraints.
create schema uni_timetable;
--> statement-breakpoint
revoke all on schema uni_timetable from public,anon,authenticated,service_role;
--> statement-breakpoint

create table uni_timetable.binding(
 run uuid primary key, tenant uuid not null, lecture uuid unique not null,
 module uuid not null, tutor uuid not null, director uuid not null check(director<>tutor),
 enabled boolean not null default false, expires timestamptz not null,
 credential_digest bytea not null check(length(credential_digest)=32),
 approval uuid not null, credential uuid not null
);
--> statement-breakpoint
-- Reserved IDs have no public lecture until the director accepts a first slot.
create table uni_timetable.draft(
 run uuid primary key references uni_timetable.binding,
 begins date not null, ends date not null check(ends between begins and begins+366),
 cohort text check(length(cohort)<=100), academic_year text not null check(length(academic_year) between 4 and 12),
 semester smallint not null check(semester between 1 and 3),
 revision timestamptz not null default clock_timestamp()
);
--> statement-breakpoint
alter table uni_timetable.draft enable row level security;
--> statement-breakpoint
-- Each option is a separately verified weekly window for this exact run.
create table uni_timetable.choice(
 id uuid primary key, run uuid not null references uni_timetable.binding,
 weekday integer not null check(weekday between 1 and 7),
 starts time not null check(extract(second from starts)=0),
 room text not null check(room ~ '^[A-Za-z0-9_-]{1,80}$'),
 valid_from date not null, valid_until date not null check(valid_until>=valid_from),
 evidence uuid not null, expires timestamptz not null, enabled boolean not null default false,
 operation text not null default 'move' check(operation in ('create','move','cancel'))
);
--> statement-breakpoint
create table uni_timetable.review(
 id uuid primary key, run uuid not null references uni_timetable.binding,
 tenant uuid not null, lecture uuid not null, proposer uuid not null, version timestamptz not null,
 baseline jsonb not null, proposed jsonb not null, created timestamptz not null default clock_timestamp(),
 state text not null default 'pending' check(state in ('pending','approved','declined','withdrawn','stale')),
 decided timestamptz, reviewer uuid, applied_version timestamptz, reason text
);
--> statement-breakpoint
create unique index one_open_proposal on uni_timetable.review(run) where state='pending';
--> statement-breakpoint
revoke all on all tables in schema uni_timetable from public,anon,authenticated,service_role;
--> statement-breakpoint
alter table uni_timetable.binding enable row level security;
--> statement-breakpoint
alter table uni_timetable.choice enable row level security;
--> statement-breakpoint
alter table uni_timetable.review enable row level security;
--> statement-breakpoint

-- Ordinary staff edits cannot bypass independent review for a linked class.
-- Disable a binding explicitly before returning a class to manual control.
create function uni_timetable.manual_allowed(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select not exists(select from uni_timetable.binding where lecture=p_id and enabled)
$$;
--> statement-breakpoint
revoke all on function uni_timetable.manual_allowed(uuid) from public,anon,service_role;
--> statement-breakpoint
grant execute on function uni_timetable.manual_allowed(uuid) to authenticated;
--> statement-breakpoint
create policy uni_managed_timetable on public.scheduled_lectures as restrictive
 for update to authenticated using (uni_timetable.manual_allowed(id)) with check (uni_timetable.manual_allowed(id));
--> statement-breakpoint
create policy uni_managed_creation on public.scheduled_lectures as restrictive
 for insert to authenticated with check (uni_timetable.manual_allowed(id));
--> statement-breakpoint
create policy uni_managed_deletion on public.scheduled_lectures as restrictive
 for delete to authenticated using (uni_timetable.manual_allowed(id));
--> statement-breakpoint

create function public.uni_timetable_exchange(p_run uuid,p_tenant uuid,p_lecture uuid,p_tutor uuid,p_director uuid,p_role text,p_command jsonb)
returns jsonb language plpgsql security definer set search_path='' set lock_timeout='1500ms' as $$
declare
 b uni_timetable.binding; l public.scheduled_lectures; r uni_timetable.review;
 actor uuid:=auth.uid(); cmd text:=p_command->>'action'; request_id uuid:=(p_command->>'id')::uuid;
 token text:=current_setting('request.headers',true)::jsonb->>'x-uni-timetable';
 choices jsonb; slot jsonb; original jsonb; minutes int; why text:=btrim(p_command->>'reason');
 receipt jsonb; history jsonb; current_slot jsonb; first_day date;
 d uni_timetable.draft; creating boolean:=false; cutover date; today date:=(clock_timestamp() at time zone 'Asia/Karachi')::date;
 title text;
begin
 select * into strict b from uni_timetable.binding where run=p_run and tenant=p_tenant and lecture=p_lecture and tutor=p_tutor and director=p_director and enabled for update;
 if actor is null or b.expires<=clock_timestamp() or token is null or length(token)<32
    or pg_catalog.sha256(convert_to(token,'UTF8')) is distinct from b.credential_digest
    or (auth.jwt()->>'aal') is distinct from 'aal2'
    or public.unipathway_institutional_access() is not true
    or public.get_user_tenant_id(actor) is distinct from b.tenant
    or not exists(select 1 from public.user_roles where user_id=b.tutor and tenant_id=b.tenant and role='lecturer')
    or not exists(select 1 from public.user_roles where user_id=b.director and tenant_id=b.tenant and role='centre_director')
    or (case when actor=b.tutor then 'tutor' when actor=b.director then 'director' else 'denied' end) is distinct from p_role
    or p_role is null or p_role not in ('tutor','director') then raise exception 'Unavailable'; end if;

 select * into l from public.scheduled_lectures where id=b.lecture for update;
 if not found then
   select * into strict d from uni_timetable.draft where run=p_run for update;
   creating:=true;
   l.id:=b.lecture; l.tenant_id:=b.tenant; l.module_id:=b.module; l.lecturer_id:=b.tutor;
   l.effective_from:=d.begins; l.effective_until:=d.ends; l.cohort_reference:=d.cohort;
   l.is_active:=false; l.updated_at:=d.revision; l.recurrence:='weekly';
   l.academic_year:=d.academic_year; l.semester:=d.semester;
 elsif (l.tenant_id,l.module_id,l.lecturer_id) is distinct from (b.tenant,b.module,b.tutor) then
   raise exception 'Class mismatch';
 end if;
 select m.title into strict title from public.modules m join public.programmes p
   on p.id=m.programme_id and p.tenant_id=m.tenant_id
   where m.tenant_id=b.tenant and m.id=b.module and m.lecturer_id=b.tutor
     and p.status::text='active' and m.status::text='active' and p.awarding_body::text<>'UNIPATHWAY_DRAFT' for share of m,p;
 -- Tie the reviewed credential to the exact run. Do not infer qualification from a role.
 perform 1 from public.education_staff_credentials c where c.tenant_id=b.tenant
   and c.id=b.credential and c.staff_id=b.tutor and c.status='reviewed'
   and c.verified_by<>b.tutor and c.verified_at<=clock_timestamp()
   and nullif(btrim(c.evidence_reference),'') is not null
   and (c.issued_on is null or c.issued_on<=today)
   and (c.expires_on is null or c.expires_on>=greatest(today,l.effective_until)) for share;
 if not found then raise exception 'Tutor credential does not cover the term'; end if;
 cutover:=greatest(l.effective_from,today+1);
 perform 1 from public.module_staff_eligibility where tenant_id=b.tenant and module_id=b.module
    and user_id=b.tutor and active and approved_by<>b.tutor and approved_at<=now() for share;
 if not found then raise exception 'Eligibility unavailable'; end if;
 if not creating and (l.room is null or l.room !~ '^[A-Za-z0-9_-]{1,80}$')
   then raise exception 'Assignment unavailable'; end if;
 if cmd is null or cmd not in ('read','propose','approve','decline','withdraw') or
    (cmd<>'read' and request_id is null) then raise exception 'Unknown command'; end if;
 minutes:=case when creating then 90 else extract(epoch from (l.end_time-l.start_time))/60 end;
 original:=jsonb_build_object('weekday',l.day_of_week,'start',to_char(l.start_time,'HH24:MI'),
    'room',l.room,'from',l.effective_from,'until',l.effective_until,'minutes',minutes,'active',l.is_active,
    'draft',creating,'cohort',l.cohort_reference,'year',l.academic_year,'semester',l.semester,'module',title);
 -- Protect all proposals against external changes, including a cancelled class.
 update uni_timetable.review set state='stale',decided=clock_timestamp()
   where run=p_run and state='pending' and (version is distinct from l.updated_at or baseline<>original
     or (proposed->>'from')::date is distinct from cutover
     or proposer<>b.tutor or lecture<>l.id or tenant<>b.tenant);
 if (creating or l.is_active) and l.recurrence='weekly' and minutes in (45,90)
    and (creating or extract(epoch from (l.end_time-l.start_time))=minutes*60)
    and l.effective_until-l.effective_from between 0 and 366
    and cutover<=l.effective_until
    and (l.effective_from>today or (not creating and l.day_of_week<>extract(isodow from today))) then
   perform 1 from uni_timetable.choice where run=p_run for share;
   select jsonb_agg(jsonb_build_object('id',c.id,'weekday',c.weekday,'start',to_char(c.starts,'HH24:MI'),
     'room',c.room,'evidence',c.evidence,'operation',c.operation,'from',cutover) order by c.weekday,c.starts,c.id) into choices
   from uni_timetable.choice c where c.run=p_run and c.enabled and c.expires>clock_timestamp()
     and c.valid_from<=cutover and c.valid_until>=l.effective_until
     and ((not creating and c.operation='cancel' and (c.weekday,c.starts,c.room)=(l.day_of_week,l.start_time,l.room)
       and cutover+((c.weekday-extract(isodow from cutover)::int+7)%7)<=l.effective_until)
     or (c.operation=case when creating then 'create' else 'move' end
     and c.weekday<=5 and ((c.starts>='09:00' and c.starts+make_interval(mins=>minutes)<='12:00')
       or (c.starts>='14:00' and c.starts+make_interval(mins=>minutes)<='17:00')
       or (c.starts>='18:00' and c.starts+make_interval(mins=>minutes)<='21:00'))
     and c.starts+make_interval(mins=>minutes)>c.starts
     and cutover+((c.weekday-extract(isodow from cutover)::int+7)%7)<=l.effective_until
     and not exists(select from public.scheduled_lectures x where x.id<>l.id and x.tenant_id=b.tenant
        and x.is_active and x.day_of_week=c.weekday and x.effective_from<=l.effective_until
        and (x.effective_until is null or x.effective_until>=cutover)
        and x.start_time<c.starts+make_interval(mins=>minutes) and c.starts<x.end_time
        and (x.lecturer_id=b.tutor or x.module_id=b.module or
          (lower(c.room)<>'virtual' and lower(btrim(x.room))=lower(c.room)) or
          (nullif(btrim(l.cohort_reference),'') is not null and lower(btrim(x.cohort_reference))=lower(btrim(l.cohort_reference)))))

     and (c.weekday,c.starts,c.room) is distinct from (l.day_of_week,l.start_time,l.room)));
 end if;
 choices:=coalesce(choices,'[]'::jsonb);
 if jsonb_array_length(choices)>32 then raise exception 'Too many verified windows'; end if;
 if cmd<>'read' then
   select * into r from uni_timetable.review where id=request_id and run=p_run and tenant=b.tenant and lecture=b.lecture;
   if cmd='propose' then
     if p_role<>'tutor' then raise exception 'Tutor required'; end if;
     if r.id is null then
       select value into strict slot from jsonb_array_elements(choices) where value->>'id'=p_command->>'choice';
       if slot is distinct from p_command->'expected' then raise exception 'Choice changed'; end if;
       if (p_command->>'version')::timestamptz is distinct from l.updated_at or l.updated_at is null then raise exception 'Stale class'; end if;
       insert into uni_timetable.review(id,run,tenant,lecture,proposer,version,baseline,proposed)
         values(request_id,p_run,b.tenant,l.id,actor,l.updated_at,original,slot) returning * into r;
     elsif r.proposed is distinct from p_command->'expected' or r.proposer<>actor or r.proposed->>'id' is distinct from p_command->>'choice'
       or r.version is distinct from (p_command->>'version')::timestamptz then raise exception 'Reused request'; end if;
   else
     if r.id is null or why is null or length(why) not between 5 and 300
       or (cmd='withdraw' and (actor<>r.proposer or p_role<>'tutor'))
       or (cmd<>'withdraw' and (p_role<>'director' or actor=r.proposer)) then raise exception 'Decision unavailable'; end if;
     if r.state='pending' then
       if cmd='approve' then
         select value into slot from jsonb_array_elements(choices) where value=r.proposed;
         if not found then raise exception 'Schedule conflict or expired choice'; end if;
         if slot is distinct from p_command->'expected' or r.version is distinct from l.updated_at
           or r.baseline<>original then raise exception 'Review again'; end if;
         if slot->>'operation'='cancel' then
           update public.scheduled_lectures set is_active=false,change_reason=why,updated_at=clock_timestamp()
             where id=l.id and tenant_id=b.tenant and updated_at=r.version and is_active returning * into strict l;
         else
         first_day:=cutover+(((slot->>'weekday')::int-extract(isodow from cutover)::int+7)%7);
         if first_day>l.effective_until then raise exception 'No occurrence'; end if;
         -- A concurrent conflicting weekly write is also rejected by the existing GiST constraints.
         lock table public.teaching_assignments in share mode;
         if exists(select 1 from public.teaching_assignments a
            cross join generate_series(0,(l.effective_until-first_day)/7) n
            cross join lateral (select (first_day+7*n+(slot->>'start')::time) at time zone 'Asia/Karachi' as start_at) s
            where a.tenant_id=b.tenant and a.status is distinct from 'cancelled'
            and (a.lecturer_id=b.tutor or a.module_id=b.module or lower(btrim(a.room_or_link))=lower(slot->>'room')
              or (nullif(btrim(l.cohort_reference),'') is not null and lower(btrim(a.cohort_reference))=lower(btrim(l.cohort_reference))))
            and (a.starts_at is null or a.ends_at is null or a.ends_at<=a.starts_at
              or (a.starts_at<s.start_at+make_interval(mins=>minutes) and a.ends_at>s.start_at)))
            then raise exception 'Dated booking conflict'; end if;
         if creating then
           insert into public.scheduled_lectures(id,tenant_id,module_id,lecturer_id,day_of_week,start_time,end_time,room,
             effective_from,effective_until,cohort_reference,academic_year,semester,change_reason,updated_at)
           values(b.lecture,b.tenant,b.module,b.tutor,(slot->>'weekday')::int,(slot->>'start')::time,
             (slot->>'start')::time+make_interval(mins=>minutes),slot->>'room',d.begins,d.ends,d.cohort,d.academic_year,d.semester,why,clock_timestamp())
           returning * into strict l;
           delete from uni_timetable.draft where run=p_run;
         else
         update public.scheduled_lectures set effective_from=cutover,day_of_week=(slot->>'weekday')::int,
           start_time=(slot->>'start')::time,end_time=(slot->>'start')::time+make_interval(mins=>minutes),
           room=slot->>'room',updated_at=clock_timestamp(),change_reason=why
           where id=l.id and tenant_id=b.tenant and updated_at=r.version and is_active returning * into strict l;
         end if;
         end if;
         if l.updated_at is null or l.updated_at<=r.version then raise exception 'Version not advanced'; end if;
       end if;
       update uni_timetable.review set state=case cmd when 'approve' then 'approved' when 'decline' then 'declined' else 'withdrawn' end,
         reviewer=actor,decided=clock_timestamp(),reason=why,applied_version=case when cmd='approve' then l.updated_at end
         where id=request_id returning * into r;
     elsif r.state<>(case cmd when 'approve' then 'approved' when 'decline' then 'declined' else 'withdrawn' end)
       or r.reviewer is distinct from actor or r.reason is distinct from why or (cmd='approve' and r.proposed is distinct from p_command->'expected')
       then raise exception 'Decision changed'; end if;
   end if;
   receipt:=jsonb_build_object('id',r.id,'state',r.state,'version',r.applied_version);
 end if;
 select coalesce(jsonb_agg(to_jsonb(h) order by h.created desc),'[]'::jsonb) into history from (
    select id,proposed,state,version,created,decided,applied_version from uni_timetable.review
    where run=p_run and tenant=b.tenant and lecture=l.id order by created desc limit 10) h;
 current_slot:=original||jsonb_build_object('active',l.is_active,'draft',creating and not l.is_active,'from',l.effective_from,'weekday',l.day_of_week,'start',to_char(l.start_time,'HH24:MI'),'room',l.room);
 return jsonb_build_object('run',p_run,'tenant',b.tenant,'lecture',l.id,'version',l.updated_at,
    'current',current_slot,'history',history,'choices',choices,'receipt',receipt);
end $$;
--> statement-breakpoint
revoke all on function public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb) from public,anon,service_role;
--> statement-breakpoint
grant execute on function public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb) to authenticated;
--> statement-breakpoint

-- Optional owner-run reconciliation. No actor impersonation or booking writes.
create function uni_timetable.reconcile() returns integer language plpgsql
security invoker set search_path='' set lock_timeout='1500ms' as $$
declare affected integer;
begin
 with outdated as (
   select r.id from uni_timetable.review r
   join uni_timetable.binding b on b.run=r.run
   left join public.scheduled_lectures l on l.id=b.lecture
   left join uni_timetable.draft d on d.run=b.run
   left join uni_timetable.choice c on c.run=b.run and c.id=(r.proposed->>'id')::uuid
   where r.state='pending' and (
      not b.enabled or b.expires<=clock_timestamp()
      or (b.tenant,b.lecture,b.tutor) is distinct from (r.tenant,r.lecture,r.proposer)
      or (r.proposed->>'from')::date <= (clock_timestamp() at time zone 'Asia/Karachi')::date
      or c.enabled is not true or c.expires<=clock_timestamp()
      or (c.operation,c.weekday,to_char(c.starts,'HH24:MI'),c.room,c.evidence)
        is distinct from (r.proposed->>'operation',(r.proposed->>'weekday')::int,r.proposed->>'start',r.proposed->>'room',(r.proposed->>'evidence')::uuid)
      or case when r.proposed->>'operation'='create' then l.id is not null or d.revision is distinct from r.version
         else l.is_active is not true or l.updated_at is distinct from r.version
           or (l.tenant_id,l.module_id,l.lecturer_id) is distinct from (b.tenant,b.module,b.tutor) end
      or not exists(select from public.modules m join public.programmes p on p.id=m.programme_id and p.tenant_id=m.tenant_id
        where m.tenant_id=b.tenant and m.id=b.module and m.lecturer_id=b.tutor and m.status::text='active'
        and p.status::text='active' and p.awarding_body::text<>'UNIPATHWAY_DRAFT')
      or not exists(select from public.education_staff_credentials c where c.tenant_id=b.tenant and c.id=b.credential
        and c.staff_id=b.tutor and c.status='reviewed' and c.verified_by<>b.tutor and c.verified_at<=now()
        and nullif(btrim(c.evidence_reference),'') is not null
        and (c.issued_on is null or c.issued_on<=(now() at time zone 'Asia/Karachi')::date)
        and (c.expires_on is null or c.expires_on>=coalesce(l.effective_until,d.ends)))
      or not exists(select from public.module_staff_eligibility e where e.tenant_id=b.tenant and e.module_id=b.module
        and e.user_id=b.tutor and e.active and e.approved_by<>b.tutor and e.approved_at<=now())
      or not exists(select from public.user_roles u where u.tenant_id=b.tenant and u.user_id=b.tutor and u.role='lecturer')
      or not exists(select from public.user_roles u where u.tenant_id=b.tenant and u.user_id=b.director and u.role='centre_director')
   ) order by r.created,r.id limit 100 for update of b,r skip locked
 )
 update uni_timetable.review r set state='stale',decided=clock_timestamp(),reason='Reconciliation requires a new proposal'
 from outdated where r.id=outdated.id and r.state='pending';
 get diagnostics affected=row_count;
 return affected;
end $$;
--> statement-breakpoint
revoke all on function uni_timetable.reconcile() from public,anon,authenticated,service_role;
