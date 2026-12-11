-- REVIEW CANDIDATE ONLY. Install through approved managed migrations after
-- franchise-services, institutional MFA and actual tenant role acceptance.
-- A quote is not a booking. A reviewed delivery is not an issued invoice or payment.
begin;
do $guard$
begin
 if to_regclass('public.uni_franchise_service_requests') is null
 or to_regclass('public.uni_franchise_service_reviews') is null
 or to_regprocedure('unipathway_identity.session_approved()') is null
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='uni_franchise_service_requests' and policyname='unipathway_approved_mfa_session' and permissive='RESTRICTIVE')
 then raise exception 'Reviewed franchise service and session schema required'; end if;
end
$guard$;
create table public.uni_franchise_service_acceptances(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,request_id uuid not null unique,
 quote_id uuid not null references public.uni_franchise_service_reviews(id) on delete restrict,
 decision text not null check(decision in ('accepted','declined')),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,request_id) references public.uni_franchise_service_requests(tenant_id,plan_id,id) on delete restrict,
 unique(tenant_id,plan_id,request_id,id)
);
create table public.uni_franchise_service_deliveries(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,request_id uuid not null unique,
 acceptance_id uuid not null,service_kind text not null check(service_kind in ('lecturer','hr')),
 actual_students integer not null check(actual_students between 0 and 100000),
 actual_minutes integer not null check(actual_minutes between 0 and 60000),
 rate_minor bigint not null check(rate_minor between 1 and 10000000000),
 charge_minor bigint generated always as (case when service_kind='lecturer' then rate_minor*actual_students else (rate_minor*actual_minutes+30)/60 end) stored,
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 check(charge_minor between 0 and 10000000000),
 check((service_kind='lecturer' and actual_minutes=0) or (service_kind='hr' and actual_students=0)),
 foreign key(tenant_id,plan_id,request_id,acceptance_id) references public.uni_franchise_service_acceptances(tenant_id,plan_id,request_id,id) on delete restrict,
 unique(tenant_id,plan_id,request_id,id)
);
create table public.uni_franchise_delivery_reviews(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,request_id uuid not null unique,
 delivery_id uuid not null,
 decision text not null check(decision in ('ready_for_billing_review','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,request_id,delivery_id) references public.uni_franchise_service_deliveries(tenant_id,plan_id,request_id,id) on delete restrict
);
alter table public.uni_franchise_service_acceptances enable row level security;
revoke all on public.uni_franchise_service_acceptances from public,anon,authenticated;
grant select on public.uni_franchise_service_acceptances to authenticated;
create policy franchise_delivery_scope on public.uni_franchise_service_acceptances for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_acceptances as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_service_deliveries enable row level security;
revoke all on public.uni_franchise_service_deliveries from public,anon,authenticated;
grant select on public.uni_franchise_service_deliveries to authenticated;
create policy franchise_delivery_scope on public.uni_franchise_service_deliveries for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_deliveries as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_delivery_reviews enable row level security;
revoke all on public.uni_franchise_delivery_reviews from public,anon,authenticated;
grant select on public.uni_franchise_delivery_reviews to authenticated;
create policy franchise_delivery_scope on public.uni_franchise_delivery_reviews for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_delivery_reviews as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
grant insert(tenant_id,plan_id,request_id,quote_id,decision,evidence_ref) on public.uni_franchise_service_acceptances to authenticated;
grant insert(tenant_id,plan_id,request_id,acceptance_id,service_kind,actual_students,actual_minutes,rate_minor,evidence_ref) on public.uni_franchise_service_deliveries to authenticated;
grant insert(tenant_id,plan_id,request_id,delivery_id,decision,review_ref) on public.uni_franchise_delivery_reviews to authenticated;
-- Only the receiving centre can accept/decline the independently quoted terms.
-- Require the latest plan, a not-yet-started/starting period and immutable quote.
create policy franchise_accept_quote on public.uni_franchise_service_acceptances for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and exists(select 1 from public.uni_franchise_service_requests s
 join public.uni_franchise_service_reviews q on q.tenant_id=s.tenant_id and q.plan_id=s.plan_id and q.request_id=s.id
 join public.uni_franchise_plans p on p.tenant_id=s.tenant_id and p.id=s.plan_id
 where s.tenant_id=uni_franchise_service_acceptances.tenant_id and s.plan_id=uni_franchise_service_acceptances.plan_id
 and s.id=uni_franchise_service_acceptances.request_id and q.id=uni_franchise_service_acceptances.quote_id
 and q.decision='quoted_for_planning' and q.reviewed_by<>(select auth.uid())
 and s.period_start>=(now() at time zone 'Asia/Karachi')::date
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
-- A centre can declare completed quantities only against accepted terms;
-- historical accepted quotes remain reviewable after a new planning revision.
create policy franchise_record_delivery on public.uni_franchise_service_deliveries for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and exists(select 1 from public.uni_franchise_service_requests s
 join public.uni_franchise_service_acceptances a on a.tenant_id=s.tenant_id and a.plan_id=s.plan_id and a.request_id=s.id
 join public.uni_franchise_service_reviews q on q.tenant_id=s.tenant_id and q.plan_id=s.plan_id and q.request_id=s.id and q.id=a.quote_id
 where s.tenant_id=uni_franchise_service_deliveries.tenant_id and s.plan_id=uni_franchise_service_deliveries.plan_id
 and s.id=uni_franchise_service_deliveries.request_id and a.id=uni_franchise_service_deliveries.acceptance_id
 and a.decision='accepted' and q.decision='quoted_for_planning'
 and s.period_end<(now() at time zone 'Asia/Karachi')::date
 and s.service_kind=uni_franchise_service_deliveries.service_kind
 and q.rate_minor=uni_franchise_service_deliveries.rate_minor
 and uni_franchise_service_deliveries.actual_students<=s.requested_students
 and uni_franchise_service_deliveries.actual_minutes<=s.requested_minutes
 and uni_franchise_service_deliveries.charge_minor<=q.quoted_minor)
);
-- No amount may be changed at review. Independent HQ reviews only evidence.
create policy franchise_review_delivery on public.uni_franchise_delivery_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and exists(select 1 from public.uni_franchise_service_deliveries d
 join public.uni_franchise_service_acceptances a on a.tenant_id=d.tenant_id and a.plan_id=d.plan_id and a.request_id=d.request_id and a.id=d.acceptance_id
 where d.tenant_id=uni_franchise_delivery_reviews.tenant_id and d.plan_id=uni_franchise_delivery_reviews.plan_id
 and d.request_id=uni_franchise_delivery_reviews.request_id and d.id=uni_franchise_delivery_reviews.delivery_id
 and d.created_by<>(select auth.uid()) and a.created_by<>(select auth.uid()) and a.decision='accepted')
);
-- Append only. No updates/deletes, booking, timesheet approval, invoice,
-- accounting posting or disbursement. Source evidence must be independently checked.
commit;
