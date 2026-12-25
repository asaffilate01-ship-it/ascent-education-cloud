-- Private development candidate. Install as an additive tracked migration only after review.
-- No operational assignment, authorisation, lesson, timetable or booking writes.
create schema uni_january_planning;
revoke all on schema uni_january_planning from public, anon, authenticated, service_role;
create table uni_january_planning.entries(
 centre uuid not null, revision integer not null check(revision>0), request uuid not null,
 actor uuid not null, module uuid not null, recorded timestamptz not null default clock_timestamp(),
 source text not null, payload jsonb not null, primary key(centre,revision),unique(centre,request)
);
alter table uni_january_planning.entries enable row level security;
revoke all on uni_january_planning.entries from public,anon,authenticated,service_role;

create function public.uni_january_plan(p_centre uuid, p_event jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 a uuid:=auth.uid(); tenant uuid:=public.get_user_tenant_id(a);
 ver integer; src text; decisions jsonb; staff jsonb; evidence jsonb; history jsonb; windows jsonb; commitments jsonb;
 ev uni_january_planning.entries%rowtype; req uuid; m uuid; tutor uuid; kind text; d date; b time; e time;
 q public.uni_teaching_review_queue%rowtype;
begin
 if a is null or tenant is null or p_centre is distinct from tenant
 or (auth.jwt()->>'aal') is distinct from 'aal2' or public.unipathway_institutional_access() is not true
 or unipathway_school_drafts.can_read(tenant) is not true
 or not exists(select from public.tenants t join public.user_roles r on r.tenant_id=t.id
   where t.id=tenant and t.slug in ('unipathway','jhelum') and t.status::text in ('active','onboarding') and r.user_id=a and r.role::text='centre_director')
 then raise exception 'Verified centre director required' using errcode='42501'; end if;

 if p_event is not null then perform pg_advisory_xact_lock(hashtextextended('january-review:'||tenant::text,0)); end if;
 select coalesce(max(x.revision),0) into ver from uni_january_planning.entries x where x.centre=tenant;
 -- A change detector only. Never use this token to establish authority.
 select md5(jsonb_agg(jsonb_build_array(to_jsonb(j),u.lecturer_id,u.updated_at) order by j.module_id)::text)
 into src from public.uni_teaching_review_queue j join public.modules u on u.tenant_id=j.tenant_id and u.id=j.module_id and u.programme_id=j.programme_id
 where j.tenant_id=tenant and j.batch='jan-2027-v1';
 if src is null or exists(select from public.uni_teaching_review_queue j where j.tenant_id=tenant and j.batch='jan-2027-v1'
 and unipathway_school_drafts.review_queue_matches(j.tenant_id,j.programme_id,j.module_id,j.programme_code,j.module_code,j.module_title) is not true)
 then raise exception 'Refresh the review queue'; end if;

 select coalesce(jsonb_agg(jsonb_build_object('id',p.user_id,'name',coalesce(nullif(trim(p.full_name),''),'Lecturer'),
 'validUntil',(select max(coalesce(c.expires_on,date '2027-01-31')) from public.education_staff_credentials c
 where c.tenant_id=tenant and c.staff_id=p.user_id and c.status='reviewed' and c.verified_by is not null and c.verified_by<>c.staff_id
 and c.verified_at<=now() and (c.issued_on is null or c.issued_on<=current_date) and nullif(trim(c.evidence_reference),'') is not null
 and (c.expires_on is null or c.expires_on>=current_date))) order by p.user_id),'[]'::jsonb)
 into staff from public.profiles p where p.tenant_id=tenant and p.user_id<>a and exists(
 select from public.user_roles r where r.user_id=p.user_id and r.tenant_id=tenant and r.role::text='lecturer');

 select jsonb_agg(jsonb_build_object('module',j.module_id,'programme',j.programme_id,'linked',u.lecturer_id,
 'rights',exists(select from public.unipathway_material_rights mr where mr.tenant_id=tenant and mr.module_id=j.module_id and mr.review_status='approved'
 and mr.reviewed_by is not null and mr.reviewed_at<=now() and nullif(trim(mr.evidence_reference),'') is not null
 and exists(select from public.unipathway_course_specifications sp where sp.id=mr.specification_id and sp.tenant_id=tenant
 and sp.module_id=j.module_id and sp.review_status='reviewed' and sp.reviewed_by is not null and sp.reviewed_at<=now())
 and (mr.expires_at is null or mr.expires_at>=timestamptz '2027-02-01 00:00+05')),
 'spec',exists(select from public.unipathway_course_specifications s where s.tenant_id=tenant and s.module_id=j.module_id
 and s.review_status='reviewed' and s.reviewed_by is not null and s.reviewed_at<=now()),
 'curriculum',coalesce(cr.review_status='approved' and cr.approved_at<=now() and cr.approved_by is not null,false),
 'eventAt',case when cr.review_status='approved' then cr.approved_at end,
 'decision',exists(select from public.module_staff_eligibility x where x.tenant_id=tenant and x.module_id=j.module_id
 and x.user_id=u.lecturer_id and x.active and x.approved_by<>x.user_id and x.approved_at<=now()),
 'eligible',coalesce((select jsonb_agg(distinct x.user_id) from public.module_staff_eligibility x where x.tenant_id=tenant
 and x.module_id=j.module_id and x.active and x.approved_by<>x.user_id and x.approved_at<=now() and u.status::text='active'
 and exists(select from jsonb_array_elements(staff) person where person->>'id'=x.user_id::text)
 and exists(select from public.onboarding_teaching_reviews tr where tr.tenant_id=tenant and tr.lecturer_id=x.user_id
 and unipathway_module_allocation.current_review(tenant,x.user_id,tr.id) is not null)), '[]'::jsonb)
 ) order by j.module_id) into evidence
 from public.uni_teaching_review_queue j join public.modules u on u.tenant_id=j.tenant_id and u.id=j.module_id
 left join lateral (select c.* from public.unipathway_curriculum_reviews c where c.tenant_id=tenant and c.programme_id=j.programme_id
 order by c.updated_at desc,c.id desc limit 1) cr on true
 where j.tenant_id=tenant and j.batch='jan-2027-v1';

 -- Show existing decisions, including withdrawn records. Only references and timestamps cross this boundary.
 with visible as (select j.module_id,j.programme_id from public.uni_teaching_review_queue j where j.tenant_id=tenant and j.batch='jan-2027-v1'),
 audit as (
 select j.module_id as module,'Programme' as type,c.id as reference,c.approved_by as actor,c.approved_at as at,c.review_status as status
 from visible j join public.unipathway_curriculum_reviews c on c.tenant_id=tenant and c.programme_id=j.programme_id
 union all
 select j.module_id,'Specification',s.id,s.reviewed_by,s.reviewed_at,s.review_status
 from visible j join public.unipathway_course_specifications s on s.tenant_id=tenant and s.module_id=j.module_id
 union all
 select j.module_id,'Tutor eligibility',x.id,x.approved_by,x.approved_at,case when x.active then 'active' else 'inactive' end
 from visible j join public.module_staff_eligibility x on x.tenant_id=tenant and x.module_id=j.module_id)
 select coalesce(jsonb_agg(to_jsonb(audit) order by audit.at desc),'[]'::jsonb) into decisions from audit
 where audit.at<=now() and audit.actor is not null;

 -- Never return links, meeting notes or contact details. Split overnight commitments at local midnight.
 with actual as (
 select s.*,s.starts_at at time zone 'Asia/Karachi' as local_start,s.ends_at at time zone 'Asia/Karachi' as local_end
 from public.teaching_assignments s where s.tenant_id=tenant and s.status not in ('cancelled','completed')
 and s.starts_at<timestamptz '2027-02-01 00:00+05' and s.ends_at>timestamptz '2027-01-04 00:00+05'
 )
 select coalesce(jsonb_agg(jsonb_build_object('tenant_id',tenant,'id',s.id::text||'-'||n,'module_id',s.module_id,
 'lecturer_id',s.lecturer_id,'room',case when upper(trim(s.room_or_link)) in ('MAIN20','ROOM10A','ROOM10B','ROOM10C') then upper(trim(s.room_or_link)) end,
 'date',dte,'start_time',to_char(greatest(s.local_start,dte::timestamp),'HH24:MI'),
 'end_time',case when s.local_end>=dte+1 then '24:00' else to_char(s.local_end,'HH24:MI') end)), '[]'::jsonb)
 into commitments from actual s cross join generate_series(0,27) n cross join lateral (select date '2027-01-04'+n as dte) x
 where s.local_start<dte+1 and s.local_end>dte;

 if p_event is not null then
  if jsonb_typeof(p_event)<>'object' or octet_length(p_event::text)>1600 then raise exception 'Invalid review event'; end if;
  req:=(p_event->>'request')::uuid; m:=(p_event->>'module')::uuid; kind:=p_event->>'kind';
  select * into ev from uni_january_planning.entries h where h.centre=tenant and h.request=req;
  if found then
   if ev.actor<>a or ev.payload<>p_event then raise exception 'Request already used'; end if;
  else
   if (p_event->>'version')::integer is distinct from ver or p_event->>'source' is distinct from src then raise exception 'Refresh before recording'; end if;
   select * into strict q from public.uni_teaching_review_queue j where j.tenant_id=tenant and j.module_id=m and j.batch='jan-2027-v1';
   if not (p_event ?& array['kind','request','module','reason','source','version']) or kind is null or req is null
    or coalesce(length(trim(p_event->>'reason')),0) not between 4 and 160 or jsonb_typeof(p_event->'reason')<>'string'
    or (p_event-array['kind','request','module','reason','source','version','date','start','room','tutor','end','limit','result'])<>'{}'::jsonb
    then raise exception 'Invalid record'; end if;
   if exists(select from jsonb_each(p_event) x where jsonb_typeof(x.value) is distinct from case when x.key in ('version','limit') then 'number' else 'string' end) then raise exception 'Invalid record types'; end if;
   if (p_event-array['kind','request','module','reason','source','version']-
     case kind when 'move' then array['date','start','room'] when 'withdraw' then array['date','tutor']
     when 'availability' then array['date','start','end','tutor','limit'] else array['result'] end)<>'{}'::jsonb
     then raise exception 'Unexpected action fields'; end if;
   if kind in ('move','availability','withdraw') then
    d:=(p_event->>'date')::date;
    if d is null or d not between date '2027-01-04' and date '2027-01-30' or extract(isodow from d)=7 or d::text<>p_event->>'date' then raise exception 'Invalid date'; end if;
    if kind<>'withdraw' then
     b:=(p_event->>'start')::time;
     if b is null or b<time '08:00' or b>time '19:30' or to_char(b,'HH24:MI')<>p_event->>'start' then raise exception 'Invalid time'; end if;
    end if;
    if kind='move' then
     if not (p_event ? 'room') then raise exception 'Missing room'; end if;
     if (case when p_event->>'room'='MAIN20' then 20 when p_event->>'room' in ('ROOM10A','ROOM10B','ROOM10C') then 10 else 0 end)<q.capacity
      or exists(select from public.uni_teaching_review_queue j where j.tenant_id=tenant and j.batch=q.batch and j.module_id<>m
       and j.proposed_on=d and j.start_time<b+interval '90 minutes' and j.end_time>b and (j.room=p_event->>'room' or j.programme_id=q.programme_id))
      then raise exception 'Check the proposed room and programme'; end if;
    else
     tutor:=(p_event->>'tutor')::uuid;
     if not exists(select from jsonb_array_elements(staff) t where t->>'id'=tutor::text) then raise exception 'Unknown lecturer'; end if;
     if kind='availability' then
      e:=(p_event->>'end')::time;
      if e is null or e<b+interval '90 minutes' or e>time '21:00' or to_char(e,'HH24:MI')<>p_event->>'end'
       or coalesce((p_event->>'limit')::integer,0) not between 2 and 78 then raise exception 'Invalid availability'; end if;
     end if;
    end if;
   elsif kind='academic' then
    if coalesce(p_event->>'result','') not in ('Changes requested','Independent review requested') then raise exception 'No approval action'; end if;
   elsif kind='rehearsal' then
    if coalesce(p_event->>'result','') not in ('Classroom','Online','Hybrid') then raise exception 'Unknown rehearsal'; end if;
   else raise exception 'No live action'; end if;
   ver:=ver+1;
   insert into uni_january_planning.entries(centre,revision,request,actor,module,source,payload) values(tenant,ver,req,a,m,src,p_event);
  end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('module',x.module,'actor',x.actor,'kind',x.payload->>'kind',
 'at',x.recorded,'request',x.request,'current',x.source=src,'reason',x.payload->>'reason','revision',x.revision,
 'detail',case when x.payload->>'kind'='move' then concat_ws(' ',x.payload->>'date',x.payload->>'start',x.payload->>'room')
 when x.payload->>'kind' in ('availability','withdraw') then concat_ws(' ',x.payload->>'date',x.payload->>'start',x.payload->>'end',
 case when x.payload ? 'limit' then (x.payload->>'limit')||' h/week' end,'Lecturer',x.payload->>'tutor')
 else x.payload->>'result' end) order by x.revision desc),'[]'::jsonb) into history
 from uni_january_planning.entries x where x.centre=tenant and exists(select from jsonb_array_elements(evidence) f where f->>'module'=x.module::text);
 select coalesce(jsonb_agg(jsonb_build_object('tutor',w->>'tutor','date',w->>'date','start',w->>'start','end',w->>'end','limit',(w->>'limit')::integer)),'[]'::jsonb)
 into windows from (select distinct on ((x.payload->>'tutor'),(x.payload->>'date')) x.payload as w
 from uni_january_planning.entries x where x.centre=tenant and x.payload->>'kind' in ('availability','withdraw')
 order by x.payload->>'tutor',x.payload->>'date',x.revision desc) active
 where w->>'kind'='availability' and exists(select from jsonb_array_elements(staff) t where t->>'id'=w->>'tutor');
 return jsonb_build_object('tenant',tenant,'batch','jan-2027-v1','source',src,'version',ver,'staff',staff,'windows',windows,
 'modules',evidence,'decisions',decisions,'history',history,'commitments',commitments);
end $$;
revoke all on function public.uni_january_plan(uuid,jsonb) from public,anon,service_role;
grant execute on function public.uni_january_plan(uuid,jsonb) to authenticated;
