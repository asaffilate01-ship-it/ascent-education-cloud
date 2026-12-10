-- REVIEW CANDIDATE ONLY. Generate a timestamped migration using the project's
-- Supabase CLI after isolated replay/approval. Never run this against production as-is.
-- No activation, billing, lease execution, personal KYC documents or payment processing.
create table public.uni_franchise_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  revision integer not null check (revision > 0),
  city text not null check (length(btrim(city)) between 1 and 120),
  jurisdiction text not null check (jurisdiction in ('Pakistan','AJK')),
  package text not null check (package in ('express','standard','regional_academy')),
  operator_name text not null check (length(btrim(operator_name)) between 1 and 160),
  property_model text not null check (property_model in ('hq_head_lease','authorised_local_entity','tripartite')),
  head_start date, head_end date, sub_start date, sub_end date,
  legal_ref text not null default '' check (length(legal_ref) <= 160),
  landlord_ref text not null default '' check (length(landlord_ref) <= 160),
  compliance_ref text not null default '' check (length(compliance_ref) <= 160),
  rent_minor bigint not null check (rent_minor between 0 and 10000000000),
  deposit_minor bigint not null check (deposit_minor between 0 and 10000000000),
  setup_minor bigint not null check (setup_minor between 0 and 10000000000),
  centre_gross_minor bigint not null check (centre_gross_minor between 0 and 10000000000),
  consultancy_minor bigint not null check (consultancy_minor between 0 and 10000000000),
  refunds_minor bigint not null check (refunds_minor between 0 and 10000000000),
  taxes_minor bigint not null check (taxes_minor between 0 and 10000000000),
  pass_through_minor bigint not null check (pass_through_minor between 0 and 10000000000),
  online_referrals_minor bigint not null check (online_referrals_minor between 0 and 10000000000),
  staff_minor bigint not null check (staff_minor between 0 and 10000000000),
  lecturer_minor bigint not null check (lecturer_minor between 0 and 10000000000),
  hr_minor bigint not null check (hr_minor between 0 and 10000000000),
  other_minor bigint not null check (other_minor between 0 and 10000000000),
  review_status text not null default 'draft' check (review_status in ('draft','needs_legal_review','ready_for_review')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (tenant_id, revision),
  check (refunds_minor + taxes_minor + pass_through_minor <= centre_gross_minor + consultancy_minor),
  check ((head_start is null and head_end is null) or (head_start is not null and head_end is not null and head_end > head_start)),
  check ((sub_start is null and sub_end is null) or (sub_start is not null and sub_end is not null and sub_end > sub_start)),
  check (sub_start is null or (head_start is not null and sub_start >= head_start and sub_end <= head_end)),
  check (review_status <> 'ready_for_review' or (length(btrim(legal_ref)) > 0 and length(btrim(landlord_ref)) > 0 and length(btrim(compliance_ref)) > 0 and head_start is not null and (property_model = 'tripartite' or sub_start is not null)))
);
alter table public.uni_franchise_plans enable row level security;
revoke all on public.uni_franchise_plans from public, anon, authenticated;
grant select on public.uni_franchise_plans to authenticated;
grant insert (tenant_id, revision, city, jurisdiction, package, operator_name, property_model, head_start, head_end, sub_start, sub_end, legal_ref, landlord_ref, compliance_ref, rent_minor, deposit_minor, setup_minor, centre_gross_minor, consultancy_minor, refunds_minor, taxes_minor, pass_through_minor, online_referrals_minor, staff_minor, lecturer_minor, hr_minor, other_minor, review_status) on public.uni_franchise_plans to authenticated;
-- Own verified profile and role membership are the existing application's authority.
-- No security-definer function or user-editable JWT metadata.
create policy uni_franchise_plan_read on public.uni_franchise_plans for select to authenticated using (
  exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'superadmin' and r.tenant_id is null)
  or exists (
    select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id and p.tenant_id = r.tenant_id
    where r.user_id = (select auth.uid()) and r.role = 'centre_director' and r.tenant_id = uni_franchise_plans.tenant_id
  )
);
create policy uni_franchise_plan_append on public.uni_franchise_plans for insert to authenticated with check (
  created_by = (select auth.uid()) and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'superadmin' and r.tenant_id is null)
);
-- Append-only snapshots; no update/delete permissions or policies. Database
-- owner/service credentials must not be used for the browser.

-- P1–P8: immutable evidence submissions and independent HQ planning reviews.
-- References are opaque internal evidence IDs, never raw identity documents.
alter table public.uni_franchise_plans add constraint uni_franchise_plan_tenant_id_unique unique (tenant_id,id);
create table public.uni_franchise_evidence (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 plan_id uuid not null,
 check_key text not null check(check_key in ('operator_kyc','funding','property_legal','landlord_consent','agreement','territory','payment_mapping','settlement','lecturer','hr','agent','consultancy','academic','fitout','staff','support','renewal','continuity','release')),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 valid_until date not null,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,plan_id,id),
 unique(tenant_id,plan_id,check_key,evidence_ref,valid_until)
);
create index uni_franchise_evidence_plan_idx on public.uni_franchise_evidence(tenant_id,plan_id,check_key,created_at);
create table public.uni_franchise_reviews (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 plan_id uuid not null,
 submission_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),
 reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,submission_id) references public.uni_franchise_evidence(tenant_id,plan_id,id) on delete restrict
);
alter table public.uni_franchise_evidence enable row level security;
alter table public.uni_franchise_reviews enable row level security;
revoke all on public.uni_franchise_evidence, public.uni_franchise_reviews from public,anon,authenticated;
grant select on public.uni_franchise_evidence,public.uni_franchise_reviews to authenticated;
grant insert (tenant_id,plan_id,check_key,evidence_ref,valid_until) on public.uni_franchise_evidence to authenticated;
grant insert (tenant_id,plan_id,submission_id,decision,review_ref) on public.uni_franchise_reviews to authenticated;
create policy franchise_evidence_read on public.uni_franchise_evidence for select to authenticated using (
  exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
  or exists (select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
     where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_evidence.tenant_id)
);
create policy franchise_evidence_submit on public.uni_franchise_evidence for insert to authenticated with check(
 created_by=(select auth.uid()) and valid_until>=current_date and (
  exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
  or exists (select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
     where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_evidence.tenant_id)
)
 and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=uni_franchise_evidence.tenant_id and p.id=uni_franchise_evidence.plan_id
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
create policy franchise_review_read on public.uni_franchise_reviews for select to authenticated using (
  exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
  or exists (select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
     where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_reviews.tenant_id)
);
create policy franchise_review_append on public.uni_franchise_reviews for insert to authenticated with check (
 reviewed_by=(select auth.uid())
 and exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 and exists(select 1 from public.uni_franchise_evidence e join public.uni_franchise_plans p on p.tenant_id=e.tenant_id and p.id=e.plan_id
  where e.tenant_id=uni_franchise_reviews.tenant_id and e.plan_id=uni_franchise_reviews.plan_id and e.id=uni_franchise_reviews.submission_id
  and e.created_by<>(select auth.uid()) and e.valid_until>=current_date
  and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
-- No status mutation, e-signature, lease execution, activation, payment or
-- automatic approval is exposed. A new plan revision resets evidence readiness.

-- Commercial records: independently reviewed manual declarations, not a provider ledger.
create table public.uni_franchise_monthly_returns (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null, plan_id uuid not null,
 month_start date not null check(extract(day from month_start)=1),
 revision integer not null check(revision between 1 and 10000),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 classroom_minor bigint not null check(classroom_minor between 0 and 10000000000),
 hybrid_minor bigint not null check(hybrid_minor between 0 and 10000000000),
 consultancy_minor bigint not null check(consultancy_minor between 0 and 10000000000),
 physical_refunds_minor bigint not null check(physical_refunds_minor between 0 and 10000000000),
 physical_excluded_minor bigint not null check(physical_excluded_minor between 0 and 10000000000),
 online_minor bigint not null check(online_minor between 0 and 10000000000),
 online_refunds_minor bigint not null check(online_refunds_minor between 0 and 10000000000),
 online_excluded_minor bigint not null check(online_excluded_minor between 0 and 10000000000),
 rent_minor bigint not null check(rent_minor between 0 and 10000000000),
 staff_minor bigint not null check(staff_minor between 0 and 10000000000),
 lecturer_minor bigint not null check(lecturer_minor between 0 and 10000000000),
 hr_minor bigint not null check(hr_minor between 0 and 10000000000),
 utilities_minor bigint not null check(utilities_minor between 0 and 10000000000),
 other_minor bigint not null check(other_minor between 0 and 10000000000),
 physical_eligible_minor bigint generated always as (classroom_minor+hybrid_minor+consultancy_minor-physical_refunds_minor-physical_excluded_minor) stored,
 online_eligible_minor bigint generated always as (online_minor-online_refunds_minor-online_excluded_minor) stored,
 royalty_minor bigint generated always as (((classroom_minor+hybrid_minor+consultancy_minor-physical_refunds_minor-physical_excluded_minor)*2000+5000)/10000) stored,
 agent_minor bigint generated always as (((online_minor-online_refunds_minor-online_excluded_minor)*500+5000)/10000) stored,
 created_by uuid not null default auth.uid(), created_at timestamptz not null default now(),
 check(physical_refunds_minor+physical_excluded_minor<=classroom_minor+hybrid_minor+consultancy_minor),
 check(online_refunds_minor+online_excluded_minor<=online_minor),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,month_start,revision),unique(tenant_id,plan_id,id)
);
create table public.uni_franchise_return_reviews (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, plan_id uuid not null,
 return_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_review','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,return_id) references public.uni_franchise_monthly_returns(tenant_id,plan_id,id) on delete restrict
);
-- One commercial register for versioned agreement, intake and service evidence references.
-- No identity document content, e-signing, invoices, timesheet payments or live activation.
create table public.uni_franchise_commercial_records (
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,
 record_kind text not null check(record_kind in ('application','kyc','interview','head_lease','sublease','franchise_agreement','territory','lecturer_service','hr_service','agent_agreement','consultancy','inspection','continuity')),
 record_ref text not null check(record_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 version integer not null check(version between 1 and 10000),
 starts_on date,ends_on date,
 amount_minor bigint not null default 0 check(amount_minor between 0 and 10000000000),
 basis text not null check(basis in ('not_applicable','fixed','monthly','per_student','per_hour')),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 check(ends_on is null or (starts_on is not null and ends_on>=starts_on)),
 check(basis<>'not_applicable' or amount_minor=0),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,plan_id,record_kind,record_ref,version)
);
alter table public.uni_franchise_monthly_returns enable row level security;
alter table public.uni_franchise_return_reviews enable row level security;
alter table public.uni_franchise_commercial_records enable row level security;
revoke all on public.uni_franchise_monthly_returns,public.uni_franchise_return_reviews,public.uni_franchise_commercial_records from public,anon,authenticated;
grant select on public.uni_franchise_monthly_returns,public.uni_franchise_return_reviews,public.uni_franchise_commercial_records to authenticated;
grant insert(tenant_id,plan_id,month_start,revision,evidence_ref,classroom_minor,hybrid_minor,consultancy_minor,physical_refunds_minor,physical_excluded_minor,online_minor,online_refunds_minor,online_excluded_minor,rent_minor,staff_minor,lecturer_minor,hr_minor,utilities_minor,other_minor) on public.uni_franchise_monthly_returns to authenticated;
grant insert(tenant_id,plan_id,return_id,decision,review_ref) on public.uni_franchise_return_reviews to authenticated;
grant insert(tenant_id,plan_id,record_kind,record_ref,version,starts_on,ends_on,amount_minor,basis) on public.uni_franchise_commercial_records to authenticated;
create policy uni_franchise_monthly_returns_read on public.uni_franchise_monthly_returns for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 or exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_monthly_returns.tenant_id));
create policy uni_franchise_return_reviews_read on public.uni_franchise_return_reviews for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 or exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_return_reviews.tenant_id));
create policy uni_franchise_commercial_records_read on public.uni_franchise_commercial_records for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 or exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_commercial_records.tenant_id));
create policy franchise_return_submit on public.uni_franchise_monthly_returns for insert to authenticated with check(
 created_by=(select auth.uid()) and (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 or exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_monthly_returns.tenant_id)) and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=uni_franchise_monthly_returns.tenant_id and p.id=uni_franchise_monthly_returns.plan_id and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
 and month_start<date_trunc('month',current_date)::date
 and revision=1+coalesce((select max(r.revision) from public.uni_franchise_monthly_returns r where r.tenant_id=uni_franchise_monthly_returns.tenant_id and r.month_start=uni_franchise_monthly_returns.month_start),0)
);
create policy franchise_return_review on public.uni_franchise_return_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 and exists(select 1 from public.uni_franchise_monthly_returns m where m.tenant_id=uni_franchise_return_reviews.tenant_id and m.plan_id=uni_franchise_return_reviews.plan_id and m.id=uni_franchise_return_reviews.return_id
 and m.created_by<>(select auth.uid()) and not exists(select 1 from public.uni_franchise_monthly_returns n where n.tenant_id=m.tenant_id and n.month_start=m.month_start and n.revision>m.revision))
);
create policy franchise_commercial_append on public.uni_franchise_commercial_records for insert to authenticated with check(
 created_by=(select auth.uid()) and (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='superadmin' and r.tenant_id is null)
 or exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id where r.user_id=(select auth.uid()) and r.role='centre_director' and r.tenant_id=uni_franchise_commercial_records.tenant_id)) and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=uni_franchise_commercial_records.tenant_id and p.id=uni_franchise_commercial_records.plan_id and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
-- All are append-only manual submissions; no grant to modify, delete, sign, settle, or release.
