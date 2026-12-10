-- REVIEW CANDIDATE ONLY. Managed migration after franchise access and institutional
-- session acceptance. Shared-service requests and independent cost proposals,
-- not staff bookings, approved timesheets, invoices, payroll or settlement.
begin;
do $block$
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null
 or to_regprocedure('unipathway_franchise_private.is_hq()') is null
 or to_regprocedure('unipathway_franchise_private.is_centre_director(uuid)') is null
 or to_regclass('public.student_enrolments') is null or to_regclass('public.programmes') is null
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='uni_franchise_plans' and policyname='unipathway_approved_mfa_session' and permissive='RESTRICTIVE')
 then raise exception 'Reviewed franchise access and academic schema required'; end if;
end
$block$;
create table public.uni_franchise_service_requests(
 id uuid primary key, tenant_id uuid not null, plan_id uuid not null,
 service_kind text not null check(service_kind in ('lecturer','hr')),
 programme_id uuid references public.programmes(id) on delete restrict,
 programme_title text,
 period_start date not null, period_end date not null,
 request_ref text not null check(request_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 requested_students integer not null check(requested_students between 0 and 100000),
 active_students integer not null check(active_students between 0 and 100000),
 requested_minutes integer not null check(requested_minutes between 0 and 60000),
 created_by uuid not null, created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,plan_id,id), unique(tenant_id,plan_id,request_ref),
 check(period_end>=period_start and period_end-period_start<=366),
 check((service_kind='lecturer' and programme_id is not null and programme_title is not null and requested_students>0 and requested_students<=active_students and requested_minutes=0)
 or (service_kind='hr' and programme_id is null and programme_title is null and requested_students=0 and active_students=0 and requested_minutes>0))
);
create table public.uni_franchise_service_reviews(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, plan_id uuid not null, request_id uuid not null unique,
 decision text not null check(decision in ('quoted_for_planning','changes_requested')),
 rate_minor bigint not null check(rate_minor between 0 and 10000000000),
 quoted_minor bigint not null check(quoted_minor between 0 and 10000000000),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null, reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,request_id) references public.uni_franchise_service_requests(tenant_id,plan_id,id) on delete restrict,
 check((decision='quoted_for_planning' and rate_minor>0 and quoted_minor>0) or (decision='changes_requested' and rate_minor=0 and quoted_minor=0))
);
alter table public.uni_franchise_service_requests enable row level security;
alter table public.uni_franchise_service_reviews enable row level security;
revoke all on public.uni_franchise_service_requests,public.uni_franchise_service_reviews from public,anon,authenticated;
grant select on public.uni_franchise_service_requests,public.uni_franchise_service_reviews to authenticated;
create policy franchise_service_request_read on public.uni_franchise_service_requests for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy franchise_service_review_read on public.uni_franchise_service_reviews for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_requests as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_reviews as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
-- Internal helpers have no client grant. All commands check the real current
-- session and canonical roles before reading cross-RLS academic records.
create function unipathway_franchise_private.service_scope(p_tenant uuid,p_plan uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved()
 and (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=p_tenant and p.id=p_plan
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
$fn$;
create function unipathway_franchise_private.active_students(p_tenant uuid,p_programme uuid)
returns integer language sql stable security invoker set search_path=''
as $fn$
 select count(distinct e.student_id)::integer from public.student_enrolments e
 where e.tenant_id=p_tenant and e.programme_id=p_programme and e.status='active'
 and e.enrolled_at<=now() and e.completed_at is null
 and exists(select 1 from public.profiles p where p.user_id=e.student_id and p.tenant_id=p_tenant)
$fn$;
revoke all on function unipathway_franchise_private.service_scope(uuid,uuid),unipathway_franchise_private.active_students(uuid,uuid) from public,anon,authenticated;
create function unipathway_franchise_private.service_programmes(p_tenant uuid,p_plan uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $fn$
declare rows jsonb;
begin
 if not unipathway_franchise_private.service_scope(p_tenant,p_plan) then raise exception 'Verified current franchise plan required' using errcode='42501'; end if;
 if (select count(*) from public.programmes p where p.tenant_id=p_tenant and p.status::text='active')>500 then raise exception 'Programme catalogue requires scoped review'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'active_students',unipathway_franchise_private.active_students(p_tenant,p.id)) order by p.title,p.id),'[]'::jsonb) into rows
 from public.programmes p where p.tenant_id=p_tenant and p.status::text='active';
 return jsonb_build_object('version','uni-franchise-service-programmes-v1','tenant_id',p_tenant,'plan_id',p_plan,'programmes',rows);
end
$fn$;
create function unipathway_franchise_private.submit_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_kind text,p_programme uuid,p_start date,p_end date,p_students integer,p_minutes integer,p_ref text)
returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare prior public.uni_franchise_service_requests%rowtype; enrolled integer:=0; programme_title text;
begin
 if not unipathway_franchise_private.service_scope(p_tenant,p_plan) then raise exception 'Verified current franchise plan required' using errcode='42501'; end if;
 if p_request is null or p_kind is null or p_kind not in ('lecturer','hr') or p_start is null or p_end is null or p_end<p_start or p_end-p_start>366
 or p_students is null or p_minutes is null or p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,100}$' then raise exception 'Invalid service request'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('uni-franchise-service:'||p_request::text,0));
 select * into prior from public.uni_franchise_service_requests where id=p_request;
 if found then
  if prior.tenant_id is distinct from p_tenant or prior.plan_id is distinct from p_plan or prior.created_by is distinct from auth.uid() or
  prior.service_kind is distinct from p_kind or prior.programme_id is distinct from p_programme or prior.period_start is distinct from p_start or prior.period_end is distinct from p_end
  or prior.requested_students is distinct from p_students or prior.requested_minutes is distinct from p_minutes or prior.request_ref is distinct from p_ref
  then raise exception 'Request identity mismatch'; end if;
  return jsonb_build_object('id',prior.id,'tenant_id',p_tenant,'plan_id',p_plan,'active_students',prior.active_students);
 end if;
 if p_start<(now() at time zone 'Asia/Karachi')::date or p_end>(now() at time zone 'Asia/Karachi')::date+366 then raise exception 'Future planning period required'; end if;
 if p_kind='lecturer' then
  select p.title into programme_title from public.programmes p where p.id=p_programme and p.tenant_id=p_tenant and p.status::text='active';
  if not found or p_students<1 or p_students>100000 or p_minutes<>0 then raise exception 'Valid centre programme and student count required'; end if;
  enrolled:=unipathway_franchise_private.active_students(p_tenant,p_programme);
  if p_students>enrolled or enrolled>100000 then raise exception 'Requested cohort exceeds current recorded enrolment'; end if;
 elsif p_programme is not null or p_students<>0 or p_minutes<1 or p_minutes>60000 then raise exception 'Valid HR minutes required'; end if;
 insert into public.uni_franchise_service_requests(id,tenant_id,plan_id,service_kind,programme_id,programme_title,period_start,period_end,request_ref,requested_students,active_students,requested_minutes,created_by)
 values(p_request,p_tenant,p_plan,p_kind,p_programme,programme_title,p_start,p_end,p_ref,p_students,enrolled,p_minutes,auth.uid());
 return jsonb_build_object('id',p_request,'tenant_id',p_tenant,'plan_id',p_plan,'active_students',enrolled);
end
$fn$;
create function unipathway_franchise_private.review_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_decision text,p_rate bigint,p_ref text)
returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare req public.uni_franchise_service_requests%rowtype; old_review public.uni_franchise_service_reviews%rowtype; total bigint:=0; review_id uuid;
begin
 if not unipathway_franchise_private.is_hq() or not unipathway_franchise_private.service_scope(p_tenant,p_plan) then raise exception 'Independent HQ review required' using errcode='42501'; end if;
 if p_request is null or p_decision is null or p_decision not in ('quoted_for_planning','changes_requested') or p_rate is null or p_rate<0 or p_rate>10000000000
 or p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,100}$' then raise exception 'Invalid review'; end if;
 select * into req from public.uni_franchise_service_requests where id=p_request and tenant_id=p_tenant and plan_id=p_plan for update;
 if not found or req.created_by=auth.uid() then raise exception 'Independent HQ review required' using errcode='42501'; end if;
 select * into old_review from public.uni_franchise_service_reviews where request_id=p_request;
 if found then
  if old_review.reviewed_by is distinct from auth.uid() or old_review.decision is distinct from p_decision or old_review.rate_minor is distinct from p_rate or old_review.review_ref is distinct from p_ref then raise exception 'Review already recorded'; end if;
  return jsonb_build_object('id',old_review.id,'request_id',p_request,'decision',old_review.decision,'quoted_minor',old_review.quoted_minor);
 end if;
 if p_decision='quoted_for_planning' then
  if p_rate=0 or req.period_end<(now() at time zone 'Asia/Karachi')::date then raise exception 'Positive rate and current planning period required'; end if;
  if req.service_kind='lecturer' then
   if not exists(select 1 from public.programmes p where p.id=req.programme_id and p.tenant_id=p_tenant and p.status::text='active')
   or unipathway_franchise_private.active_students(p_tenant,req.programme_id)<>req.active_students then raise exception 'Recorded cohort changed; submit a fresh request'; end if;
   total:=p_rate*req.requested_students;
  else total:=(p_rate*req.requested_minutes+30)/60; end if;
  if total<=0 or total>10000000000 then raise exception 'Quote outside planning bounds'; end if;
 elsif p_rate<>0 then raise exception 'Changes requested must not carry a charge'; end if;
 insert into public.uni_franchise_service_reviews(tenant_id,plan_id,request_id,decision,rate_minor,quoted_minor,review_ref,reviewed_by)
 values(p_tenant,p_plan,p_request,p_decision,p_rate,total,p_ref,auth.uid()) returning id into review_id;
 return jsonb_build_object('id',review_id,'request_id',p_request,'decision',p_decision,'quoted_minor',total);
end
$fn$;
-- Public RPCs are invokers; only the narrowly scoped private routines may
-- perform the checked append and aggregate, with authenticated-only execute.
create function public.get_uni_franchise_service_programmes(p_tenant uuid,p_plan uuid)
returns jsonb language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.service_programmes(p_tenant,p_plan) $fn$;
create function public.submit_uni_franchise_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_kind text,p_programme uuid,p_start date,p_end date,p_students integer,p_minutes integer,p_ref text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select unipathway_franchise_private.submit_service_request(p_tenant,p_plan,p_request,p_kind,p_programme,p_start,p_end,p_students,p_minutes,p_ref) $fn$;
create function public.review_uni_franchise_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_decision text,p_rate bigint,p_ref text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select unipathway_franchise_private.review_service_request(p_tenant,p_plan,p_request,p_decision,p_rate,p_ref) $fn$;
revoke all on function
 unipathway_franchise_private.service_programmes(uuid,uuid),
 unipathway_franchise_private.submit_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 unipathway_franchise_private.review_service_request(uuid,uuid,uuid,text,bigint,text),
 public.get_uni_franchise_service_programmes(uuid,uuid),
 public.submit_uni_franchise_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 public.review_uni_franchise_service_request(uuid,uuid,uuid,text,bigint,text)
 from public,anon,authenticated;
grant execute on function
 unipathway_franchise_private.service_programmes(uuid,uuid),
 unipathway_franchise_private.submit_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 unipathway_franchise_private.review_service_request(uuid,uuid,uuid,text,bigint,text),
 public.get_uni_franchise_service_programmes(uuid,uuid),
 public.submit_uni_franchise_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 public.review_uni_franchise_service_request(uuid,uuid,uuid,text,bigint,text)
 to authenticated;
commit;
