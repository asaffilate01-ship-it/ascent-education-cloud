-- Offline review candidate only. Legacy optional contracts from the Dec 23 dependency scan.
-- No links to live programmes, invitations, billing or publication are activated.
-- Existing tables must be reconciled separately. No automatic data backfill or provider permissions.
-- Composite keys bind relationships between new tables to a single tenant.
-- Institutional directors can review their own centre. Learner, partner and staff writes require
-- feature-specific review, not a blanket authenticated grant.

-- Adapted from 20260924103000_controlled_ai_assessment.sql
create table public.submission_attempts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  submission_id uuid not null references public.submissions(id),
  attempt_number integer not null check (attempt_number >= 1),
  submitted_at timestamptz not null default now(),
  deadline_at timestamptz,
  is_late boolean generated always as (deadline_at is not null and submitted_at > deadline_at) stored,
  file_reference text,
  content_hash text,
  word_count integer,
  status text not null default 'submitted' check (status in (
    'submitted','integrity_checked','ai_drafted','assessor_review',
    'resubmission_required','assessed','iqa_selected','iqa_approved',
    'iqa_action_required','released','superseded'
  )),
  unique(submission_id, attempt_number),
 unique(tenant_id,id)
);
alter table public.submission_attempts enable row level security;
revoke all on public.submission_attempts from public,anon,authenticated,service_role;
grant select on public.submission_attempts to authenticated;
create policy director_review on public.submission_attempts for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260924103000_controlled_ai_assessment.sql
create table public.ai_assessment_drafts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  submission_attempt_id uuid not null,
  specification_version text not null,
  rubric_version text not null,
  model_provider text,
  model_name text not null,
  prompt_version text not null,
  criteria_results jsonb not null default '[]'::jsonb,
  suggested_grade numeric,
  suggested_outcome text,
  confidence numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  integrity_flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,submission_attempt_id) references public.submission_attempts(tenant_id,id)
);
alter table public.ai_assessment_drafts enable row level security;
revoke all on public.ai_assessment_drafts from public,anon,authenticated,service_role;
grant select on public.ai_assessment_drafts to authenticated;
create policy director_review on public.ai_assessment_drafts for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927160000_regulatory_psdf_readiness.sql
create table public.regulatory_requirements (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), framework text not null check(framework in ('NAVTTC','NVQF','QAB','NAC_TVS','PSDF','OTHER')),
 requirement_code text not null, title text not null, category text not null, applies_to text not null default 'institute',
 source_url text, source_version text, mandatory boolean not null default true, evidence_types jsonb not null default '[]'::jsonb,
 active boolean not null default true, unique(tenant_id,framework,requirement_code,source_version),
 unique(tenant_id,id)
);
alter table public.regulatory_requirements enable row level security;
revoke all on public.regulatory_requirements from public,anon,authenticated,service_role;
grant select on public.regulatory_requirements to authenticated;
create policy director_review on public.regulatory_requirements for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927160000_regulatory_psdf_readiness.sql
create table public.approval_readiness (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), framework text not null, scope_type text not null, scope_reference text not null,
 requirement_id uuid not null, status text not null default 'gap' check(status in ('gap','in_progress','ready','submitted','verified','not_applicable')),
 evidence_reference text, owner_id uuid, due_at timestamptz, reviewer_id uuid, reviewed_at timestamptz, notes text, unique(tenant_id,scope_type,scope_reference,requirement_id),
 unique(tenant_id,id),
 foreign key(tenant_id,requirement_id) references public.regulatory_requirements(tenant_id,id)
);
alter table public.approval_readiness enable row level security;
revoke all on public.approval_readiness from public,anon,authenticated,service_role;
grant select on public.approval_readiness to authenticated;
create policy director_review on public.approval_readiness for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260924103000_controlled_ai_assessment.sql
create table public.assessor_decisions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  submission_attempt_id uuid not null,
  ai_draft_id uuid,
  assessor_id uuid not null,
  criteria_decisions jsonb not null default '[]'::jsonb,
  raw_grade numeric,
  feedback text,
  decision text not null check (decision in ('resubmission_required','assessed')),
  ai_agreement text check (ai_agreement is null or ai_agreement in ('agree','modified','rejected')),
  ai_variance numeric,
  declaration_accepted boolean not null default false,
  decided_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,submission_attempt_id) references public.submission_attempts(tenant_id,id),
 foreign key(tenant_id,ai_draft_id) references public.ai_assessment_drafts(tenant_id,id)
);
alter table public.assessor_decisions enable row level security;
revoke all on public.assessor_decisions from public,anon,authenticated,service_role;
grant select on public.assessor_decisions to authenticated;
create policy director_review on public.assessor_decisions for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929210000_secure_centre_it_lab.sql
create table public.centre_it_assets (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), asset_tag text not null, serial_reference text, device_type text not null default 'laptop',
 make_model text, status text not null default 'secured' check(status in ('secured','reserved','issued','in_lab','quarantine','repair','retired','lost')),
 secure_location text not null, assigned_room text, last_inventory_at timestamptz, disk_encryption_verified boolean not null default false,
 endpoint_management_status text, metadata jsonb not null default '{}'::jsonb, unique(tenant_id,asset_tag),
 unique(tenant_id,id)
);
alter table public.centre_it_assets enable row level security;
revoke all on public.centre_it_assets from public,anon,authenticated,service_role;
grant select on public.centre_it_assets to authenticated;
create policy director_review on public.centre_it_assets for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927133000_unified_course_directory.sql
create table public.corporate_learning_accounts (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), organisation_id uuid references public.career_organisations(id), company_name text not null,
 billing_model text not null default 'company_paid' check(billing_model in ('company_paid','employee_paid','subsidised','voucher','mixed')),
 account_manager_id uuid, active boolean not null default true, created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.corporate_learning_accounts enable row level security;
revoke all on public.corporate_learning_accounts from public,anon,authenticated,service_role;
grant select on public.corporate_learning_accounts to authenticated;
create policy director_review on public.corporate_learning_accounts for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927120000_schools_student_life_competitions.sql
create table public.schools (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), name text not null, code text not null, description text, head_user_id uuid, active boolean not null default true, unique(tenant_id,code),
 unique(tenant_id,id)
);
alter table public.schools enable row level security;
revoke all on public.schools from public,anon,authenticated,service_role;
grant select on public.schools to authenticated;
create policy director_review on public.schools for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927120000_schools_student_life_competitions.sql
create table public.school_departments (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), school_id uuid not null,
 name text not null, code text not null, head_user_id uuid, active boolean not null default true, unique(school_id,code),
 unique(tenant_id,id),
 foreign key(tenant_id,school_id) references public.schools(tenant_id,id)
);
alter table public.school_departments enable row level security;
revoke all on public.school_departments from public,anon,authenticated,service_role;
grant select on public.school_departments to authenticated;
create policy director_review on public.school_departments for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927133000_unified_course_directory.sql
create table public.course_catalogue (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), school_id uuid, department_id uuid,
 title text not null, slug text not null, course_family text not null check(course_family in ('regulated_pathway','professional','language','employer_short_course','vocational','trade','agriculture','hospitality','digital','custom_corporate')),
 awarding_route text not null default 'unipathway' check(awarding_route in ('OTHM','QUALIFI','IAB','ACCA','NAVTTC','TEVTA','partner_award','unipathway','non_award')),
 external_code text, level text, duration_value numeric, duration_unit text, delivery_modes text[] not null default array['online']::text[],
 practical_required boolean not null default false, employer_placement_supported boolean not null default false, description text, entry_requirements jsonb not null default '{}'::jsonb,
 price_pkr numeric, corporate_price_pkr numeric, active boolean not null default false, approval_status text not null default 'draft' check(approval_status in ('draft','review','approved','published','retired')),
 created_at timestamptz not null default now(), unique(tenant_id,slug),
 unique(tenant_id,id),
 foreign key(tenant_id,school_id) references public.schools(tenant_id,id),
 foreign key(tenant_id,department_id) references public.school_departments(tenant_id,id)
);
alter table public.course_catalogue enable row level security;
revoke all on public.course_catalogue from public,anon,authenticated,service_role;
grant select on public.course_catalogue to authenticated;
create policy director_review on public.course_catalogue for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927133000_unified_course_directory.sql
create table public.corporate_course_offers (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), corporate_account_id uuid not null,
 course_id uuid not null, seats integer, agreed_price_pkr numeric, delivery_mode text, city text, starts_on date, status text not null default 'proposed',
 unique(tenant_id,id),
 foreign key(tenant_id,corporate_account_id) references public.corporate_learning_accounts(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.corporate_course_offers enable row level security;
revoke all on public.corporate_course_offers from public,anon,authenticated,service_role;
grant select on public.corporate_course_offers to authenticated;
create policy director_review on public.corporate_course_offers for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929003000_unified_education_product_engine.sql
create table public.corporate_learners (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), corporate_account_id uuid not null,
 course_offer_id uuid, learner_user_id uuid, employee_reference text, department text,
 manager_reference text, status text not null default 'invited', enrolled_at timestamptz, completed_at timestamptz,
 unique(tenant_id,id),
 foreign key(tenant_id,corporate_account_id) references public.corporate_learning_accounts(tenant_id,id),
 foreign key(tenant_id,course_offer_id) references public.corporate_course_offers(tenant_id,id)
);
alter table public.corporate_learners enable row level security;
revoke all on public.corporate_learners from public,anon,authenticated,service_role;
grant select on public.corporate_learners to authenticated;
create policy director_review on public.corporate_learners for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929080000_unified_education_phase2.sql
create table public.corporate_seat_allocations (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), offer_id uuid not null,
 employee_name text not null, employee_email text, employee_reference text, learner_user_id uuid, invitation_status text not null default 'pending',
 invited_at timestamptz, accepted_at timestamptz, unique(offer_id,employee_reference),
 unique(tenant_id,id),
 foreign key(tenant_id,offer_id) references public.corporate_course_offers(tenant_id,id)
);
alter table public.corporate_seat_allocations enable row level security;
revoke all on public.corporate_seat_allocations from public,anon,authenticated,service_role;
grant select on public.corporate_seat_allocations to authenticated;
create policy director_review on public.corporate_seat_allocations for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929003000_unified_education_product_engine.sql
create table public.course_cohorts (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), course_id uuid not null,
 cohort_reference text not null, city text, delivery_mode text not null, starts_on date, ends_on date, capacity integer,
 payment_model text not null default 'student_paid' check(payment_model in ('student_paid','employer_paid','government_funded','donor_funded','unipathway_scholarship','mixed')),
 student_fee_pkr numeric not null default 0, sponsor_fee_pkr numeric not null default 0, status text not null default 'planned',
 unique(tenant_id,cohort_reference),
 unique(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.course_cohorts enable row level security;
revoke all on public.course_cohorts from public,anon,authenticated,service_role;
grant select on public.course_cohorts to authenticated;
create policy director_review on public.course_cohorts for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929090000_unified_education_phase3.sql
create table public.course_factory_reviews (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), course_id uuid not null,
 review_stage text not null check(review_stage in ('curriculum','regulatory','academic','assessment','resources','safeguarding','commercial','final_publish')),
 status text not null default 'pending' check(status in ('pending','in_review','changes_required','approved','rejected')), reviewer_id uuid,
 checklist jsonb not null default '[]'::jsonb, comments text, reviewed_at timestamptz, unique(course_id,review_stage),
 unique(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.course_factory_reviews enable row level security;
revoke all on public.course_factory_reviews from public,anon,authenticated,service_role;
grant select on public.course_factory_reviews to authenticated;
create policy director_review on public.course_factory_reviews for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260924070000_academic_ops_production.sql
create table public.curriculum_outcomes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  module_id uuid not null references public.modules(id),
  awarding_body text not null,
  specification_version text,
  learning_outcome_code text not null,
  learning_outcome text not null,
  assessment_criteria jsonb not null default '[]'::jsonb,
  glh numeric,
  tqt numeric,
  created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.curriculum_outcomes enable row level security;
revoke all on public.curriculum_outcomes from public,anon,authenticated,service_role;
grant select on public.curriculum_outcomes to authenticated;
create policy director_review on public.curriculum_outcomes for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927150000_funding_tenders_claims.sql
create table public.funding_organisations (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), name text not null, funder_type text not null check(funder_type in ('federal','provincial','donor','ngo','employer','foundation','other')),
 country text not null default 'Pakistan', website text, active boolean not null default true, created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.funding_organisations enable row level security;
revoke all on public.funding_organisations from public,anon,authenticated,service_role;
grant select on public.funding_organisations to authenticated;
create policy director_review on public.funding_organisations for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927150000_funding_tenders_claims.sql
create table public.funding_opportunities (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), funder_id uuid not null,
 title text not null, reference text, funding_model text not null check(funding_model in ('grant','tender','outcome_based','cost_share','voucher','scholarship','employer_paid','other')),
 province text, districts text[], eligible_trades text[], target_groups jsonb not null default '{}'::jsonb, opens_at timestamptz, closes_at timestamptz,
 source_url text, status text not null default 'watching' check(status in ('watching','qualifying','bid_preparation','submitted','awarded','unsuccessful','closed')),
 estimated_value_pkr numeric, owner_id uuid, notes text, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,funder_id) references public.funding_organisations(tenant_id,id)
);
alter table public.funding_opportunities enable row level security;
revoke all on public.funding_opportunities from public,anon,authenticated,service_role;
grant select on public.funding_opportunities to authenticated;
create policy director_review on public.funding_opportunities for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927153000_scholarships_partner_ecosystem.sql
create table public.scholarship_funds (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), name text not null,
 sponsor_type text not null check(sponsor_type in ('unipathway','employer','donor','ngo','government','alumni','mixed')),
 annual_budget_pkr numeric not null default 0, committed_pkr numeric not null default 0, criteria jsonb not null default '{}'::jsonb,
 starts_on date, ends_on date, active boolean not null default true, created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.scholarship_funds enable row level security;
revoke all on public.scholarship_funds from public,anon,authenticated,service_role;
grant select on public.scholarship_funds to authenticated;
create policy director_review on public.scholarship_funds for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927153000_scholarships_partner_ecosystem.sql
create table public.student_funding_applications (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), student_id uuid not null, funding_opportunity_id uuid,
 scholarship_fund_id uuid, course_id uuid,
 status text not null default 'draft' check(status in ('draft','submitted','eligibility_review','documents_required','verified','approved','waitlisted','rejected','withdrawn')),
 requested_amount_pkr numeric, approved_amount_pkr numeric, eligibility_answers jsonb not null default '{}'::jsonb, required_documents jsonb not null default '[]'::jsonb,
 declaration_accepted boolean not null default false, reviewed_by uuid, reviewed_at timestamptz, decision_reason text, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,funding_opportunity_id) references public.funding_opportunities(tenant_id,id),
 foreign key(tenant_id,scholarship_fund_id) references public.scholarship_funds(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.student_funding_applications enable row level security;
revoke all on public.student_funding_applications from public,anon,authenticated,service_role;
grant select on public.student_funding_applications to authenticated;
create policy director_review on public.student_funding_applications for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929080000_unified_education_phase2.sql
create table public.course_enrolment_requests (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), student_id uuid not null, course_id uuid not null,
 cohort_id uuid, funding_application_id uuid,
 status text not null default 'draft' check(status in ('draft','submitted','eligibility_review','payment_pending','funding_pending','approved','enrolled','rejected','withdrawn')),
 eligibility_snapshot jsonb not null default '{}'::jsonb, fee_snapshot jsonb not null default '{}'::jsonb, submitted_at timestamptz, decided_by uuid, decided_at timestamptz, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id),
 foreign key(tenant_id,cohort_id) references public.course_cohorts(tenant_id,id),
 foreign key(tenant_id,funding_application_id) references public.student_funding_applications(tenant_id,id)
);
alter table public.course_enrolment_requests enable row level security;
revoke all on public.course_enrolment_requests from public,anon,authenticated,service_role;
grant select on public.course_enrolment_requests to authenticated;
create policy director_review on public.course_enrolment_requests for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929090000_unified_education_phase3.sql
create table public.education_orders (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), purchaser_user_id uuid, purchaser_type text not null check(purchaser_type in ('student','guardian','employer','government','donor','ngo','bank_finance','sponsor','mixed')),
 course_id uuid, cohort_id uuid, enrolment_request_id uuid,
 subtotal_pkr numeric not null default 0, discount_pkr numeric not null default 0, sponsor_credit_pkr numeric not null default 0, total_pkr numeric not null default 0,
 status text not null default 'draft' check(status in ('draft','pending_payment','paid','part_paid','funded','cancelled','refunded')), provider text, provider_reference text, created_at timestamptz not null default now(), paid_at timestamptz,
 unique(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id),
 foreign key(tenant_id,cohort_id) references public.course_cohorts(tenant_id,id),
 foreign key(tenant_id,enrolment_request_id) references public.course_enrolment_requests(tenant_id,id)
);
alter table public.education_orders enable row level security;
revoke all on public.education_orders from public,anon,authenticated,service_role;
grant select on public.education_orders to authenticated;
create policy director_review on public.education_orders for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929093000_multi_payer_payment_rails.sql
create table public.education_payment_allocations (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), order_id uuid not null,
 payer_type text not null check(payer_type in ('student','guardian','employer','government','donor','ngo','bank_finance','sponsor','mixed')),
 payer_user_id uuid, payer_organisation_id uuid, amount_pkr numeric not null check(amount_pkr>=0),
 status text not null default 'due' check(status in ('due','pending','authorised','paid','failed','refunded','waived')), due_at timestamptz, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,order_id) references public.education_orders(tenant_id,id)
);
alter table public.education_payment_allocations enable row level security;
revoke all on public.education_payment_allocations from public,anon,authenticated,service_role;
grant select on public.education_payment_allocations to authenticated;
create policy director_review on public.education_payment_allocations for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929093000_multi_payer_payment_rails.sql
create table public.education_payment_transactions (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), order_id uuid not null,
 allocation_id uuid, payment_rail text not null check(payment_rail in ('bank_transfer','bank_counter','card','mobile_wallet','payment_gateway','government_claim','employer_invoice','cash_deposit','other')),
 provider text, provider_reference text, bank_reference text, amount_pkr numeric not null, currency text not null default 'PKR',
 status text not null default 'initiated' check(status in ('initiated','pending','authorised','settled','failed','reversed','refunded')),
 initiated_at timestamptz not null default now(), settled_at timestamptz, metadata jsonb not null default '{}'::jsonb,
 unique(tenant_id,id),
 foreign key(tenant_id,order_id) references public.education_orders(tenant_id,id),
 foreign key(tenant_id,allocation_id) references public.education_payment_allocations(tenant_id,id)
);
alter table public.education_payment_transactions enable row level security;
revoke all on public.education_payment_transactions from public,anon,authenticated,service_role;
grant select on public.education_payment_transactions to authenticated;
create policy director_review on public.education_payment_transactions for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927150000_funding_tenders_claims.sql
create table public.funding_bids (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), opportunity_id uuid not null,
 bid_status text not null default 'draft', submission_reference text, submitted_at timestamptz, requested_value_pkr numeric, awarded_value_pkr numeric,
 evidence_checklist jsonb not null default '[]'::jsonb, risks jsonb not null default '[]'::jsonb, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,opportunity_id) references public.funding_opportunities(tenant_id,id)
);
alter table public.funding_bids enable row level security;
revoke all on public.funding_bids from public,anon,authenticated,service_role;
grant select on public.funding_bids to authenticated;
create policy director_review on public.funding_bids for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927150000_funding_tenders_claims.sql
create table public.funded_cohorts (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), bid_id uuid, course_id uuid not null,
 cohort_reference text not null, funding_type text not null check(funding_type in ('fully_funded','part_funded','employer_funded','student_paid','mixed')),
 sponsor_contribution_pkr numeric not null default 0, student_contribution_pkr numeric not null default 0, target_students integer, city text, starts_on date, ends_on date,
 outcome_rules jsonb not null default '{}'::jsonb, status text not null default 'planned',
 unique(tenant_id,id),
 foreign key(tenant_id,bid_id) references public.funding_bids(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.funded_cohorts enable row level security;
revoke all on public.funded_cohorts from public,anon,authenticated,service_role;
grant select on public.funded_cohorts to authenticated;
create policy director_review on public.funded_cohorts for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927150000_funding_tenders_claims.sql
create table public.funding_claims (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), funded_cohort_id uuid not null, claim_type text not null,
 amount_pkr numeric not null, qualifying_event text, evidence_pack_reference text, status text not null default 'draft' check(status in ('draft','submitted','queried','approved','paid','rejected')),
 submitted_at timestamptz, paid_at timestamptz, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,funded_cohort_id) references public.funded_cohorts(tenant_id,id)
);
alter table public.funding_claims enable row level security;
revoke all on public.funding_claims from public,anon,authenticated,service_role;
grant select on public.funding_claims to authenticated;
create policy director_review on public.funding_claims for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927110000_academic_integrity_engine.sql
create table public.integrity_cases (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), submission_attempt_id uuid not null,
 status text not null default 'review' check(status in ('review','no_concern','student_discussion','formal_investigation','resolved','appealed')),
 risk_level text not null default 'review' check(risk_level in ('low','review','high')), summary text, assigned_to uuid,
 human_decision text, decision_reason text, decided_by uuid, decided_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,submission_attempt_id) references public.submission_attempts(tenant_id,id)
);
alter table public.integrity_cases enable row level security;
revoke all on public.integrity_cases from public,anon,authenticated,service_role;
grant select on public.integrity_cases to authenticated;
create policy director_review on public.integrity_cases for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927110000_academic_integrity_engine.sql
create table public.integrity_evidence (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), submission_attempt_id uuid not null,
 evidence_type text not null check(evidence_type in ('similarity','ai_writing_indicator','citation_check','source_check','style_change','document_metadata','submission_history','authenticity_viva','manual_note')),
 provider text, score numeric, severity text not null default 'info' check(severity in ('info','review','high')), summary text,
 report_reference text, evidence jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,submission_attempt_id) references public.submission_attempts(tenant_id,id)
);
alter table public.integrity_evidence enable row level security;
revoke all on public.integrity_evidence from public,anon,authenticated,service_role;
grant select on public.integrity_evidence to authenticated;
create policy director_review on public.integrity_evidence for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927100000_staff_talent_safeguarding_scheduler.sql
create table public.module_staff_eligibility (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), module_id uuid not null references public.modules(id), user_id uuid not null,
 eligibility_score numeric, reasons jsonb not null default '[]'::jsonb, approved_by uuid, approved_at timestamptz, active boolean not null default true, unique(tenant_id,module_id,user_id),
 unique(tenant_id,id)
);
alter table public.module_staff_eligibility enable row level security;
revoke all on public.module_staff_eligibility from public,anon,authenticated,service_role;
grant select on public.module_staff_eligibility to authenticated;
create policy director_review on public.module_staff_eligibility for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20261004123000_omniqora_event_wiring.sql
create table public.omniqora_cohort_intelligence (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), course_id uuid, cohort_reference text not null,
 learner_count integer not null default 0, attendance_rate numeric, engagement_score numeric, completion_rate numeric,
 resubmission_rate numeric, lab_completion_rate numeric, placement_completion_rate numeric, high_attention_count integer not null default 0,
 weak_criteria jsonb not null default '[]'::jsonb, recommended_interventions jsonb not null default '[]'::jsonb,
 calculated_at timestamptz not null default now(), unique(tenant_id,course_id,cohort_reference),
 unique(tenant_id,id)
);
alter table public.omniqora_cohort_intelligence enable row level security;
revoke all on public.omniqora_cohort_intelligence from public,anon,authenticated,service_role;
grant select on public.omniqora_cohort_intelligence to authenticated;
create policy director_review on public.omniqora_cohort_intelligence for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20261004130000_omniqora_education_phase4.sql
create table public.omniqora_course_criteria_intelligence (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), course_id uuid not null, module_id uuid,
 criterion_reference text not null, attempts integer not null default 0, met_count integer not null default 0,
 resubmission_count integer not null default 0, iqa_flags integer not null default 0, ai_human_disagreement_count integer not null default 0,
 signals jsonb not null default '{}'::jsonb, calculated_at timestamptz not null default now(),
 unique(tenant_id,course_id,module_id,criterion_reference),
 unique(tenant_id,id)
);
alter table public.omniqora_course_criteria_intelligence enable row level security;
revoke all on public.omniqora_course_criteria_intelligence from public,anon,authenticated,service_role;
grant select on public.omniqora_course_criteria_intelligence to authenticated;
create policy director_review on public.omniqora_course_criteria_intelligence for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20261004140000_omniqora_education_phase5.sql
create table public.omniqora_executive_snapshots (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), snapshot_date date not null default current_date,
 learners integer not null default 0, active_courses integer not null default 0, attendance_rate numeric, engagement_score numeric,
 completion_rate numeric, high_attention integer not null default 0, open_interventions integer not null default 0,
 placements_completed integer not null default 0, labs_completed integer not null default 0,
 quality_signals jsonb not null default '{}'::jsonb, financial_signals jsonb not null default '{}'::jsonb,
 progression_signals jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), unique(tenant_id,snapshot_date),
 unique(tenant_id,id)
);
alter table public.omniqora_executive_snapshots enable row level security;
revoke all on public.omniqora_executive_snapshots from public,anon,authenticated,service_role;
grant select on public.omniqora_executive_snapshots to authenticated;
create policy director_review on public.omniqora_executive_snapshots for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20261004080000_omniqora_education_factory.sql
create table public.omniqora_student_intelligence (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), student_id uuid not null,
 risk_score numeric not null default 0, engagement_score numeric, attendance_score numeric, assessment_score numeric, lab_score numeric,
 tuition_score numeric, career_readiness_score numeric, factors jsonb not null default '[]'::jsonb, recommendations jsonb not null default '[]'::jsonb,
 model_version text, calculated_at timestamptz not null default now(), human_review_status text not null default 'not_required',
 unique(tenant_id,student_id),
 unique(tenant_id,id)
);
alter table public.omniqora_student_intelligence enable row level security;
revoke all on public.omniqora_student_intelligence from public,anon,authenticated,service_role;
grant select on public.omniqora_student_intelligence to authenticated;
create policy director_review on public.omniqora_student_intelligence for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20261004113000_omniqora_education_phase2.sql
create table public.omniqora_interventions (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), student_id uuid not null, intelligence_id uuid,
 intervention_type text not null, priority text not null default 'normal', title text not null, rationale text,
 recommended_actions jsonb not null default '[]'::jsonb, assigned_to uuid, status text not null default 'open',
 human_decision text, human_notes text, due_at timestamptz, resolved_at timestamptz, created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,intelligence_id) references public.omniqora_student_intelligence(tenant_id,id)
);
alter table public.omniqora_interventions enable row level security;
revoke all on public.omniqora_interventions from public,anon,authenticated,service_role;
grant select on public.omniqora_interventions to authenticated;
create policy director_review on public.omniqora_interventions for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20261004130000_omniqora_education_phase4.sql
create table public.omniqora_organisation_intelligence (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), scope_type text not null check(scope_type in ('school','department','institution')),
 scope_id uuid, scope_reference text, learner_count integer not null default 0, active_courses integer not null default 0,
 attendance_rate numeric, engagement_score numeric, completion_rate numeric, high_attention_count integer not null default 0,
 assessment_quality jsonb not null default '{}'::jsonb, capacity_signals jsonb not null default '{}'::jsonb,
 interventions jsonb not null default '[]'::jsonb, calculated_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.omniqora_organisation_intelligence enable row level security;
revoke all on public.omniqora_organisation_intelligence from public,anon,authenticated,service_role;
grant select on public.omniqora_organisation_intelligence to authenticated;
create policy director_review on public.omniqora_organisation_intelligence for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927153000_scholarships_partner_ecosystem.sql
create table public.partner_directory (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), name text not null,
 partner_size text not null default 'sme' check(partner_size in ('micro','small','medium','large','enterprise')),
 partner_type text not null check(partner_type in ('employer','training_partner','practical_site','sponsor','recruiter','university','ngo','government','industry_body')),
 sector text, country text not null default 'Pakistan', province text, city text, website text, contact_reference text,
 capabilities jsonb not null default '{}'::jsonb, verification_status text not null default 'prospect' check(verification_status in ('prospect','due_diligence','verified','suspended','rejected')),
 agreement_status text not null default 'none', active boolean not null default true, created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.partner_directory enable row level security;
revoke all on public.partner_directory from public,anon,authenticated,service_role;
grant select on public.partner_directory to authenticated;
create policy director_review on public.partner_directory for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929003000_unified_education_product_engine.sql
create table public.practical_logbook_entries (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), student_id uuid not null, course_id uuid not null,
 cohort_id uuid, partner_id uuid, competency_code text,
 activity_date date not null, hours numeric not null default 0, evidence_reference text, supervisor_name text, supervisor_signoff boolean not null default false,
 assessor_status text not null default 'pending', created_at timestamptz not null default now(),
 unique(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id),
 foreign key(tenant_id,cohort_id) references public.course_cohorts(tenant_id,id),
 foreign key(tenant_id,partner_id) references public.partner_directory(tenant_id,id)
);
alter table public.practical_logbook_entries enable row level security;
revoke all on public.practical_logbook_entries from public,anon,authenticated,service_role;
grant select on public.practical_logbook_entries to authenticated;
create policy director_review on public.practical_logbook_entries for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927160000_regulatory_psdf_readiness.sql
create table public.psdf_opportunity_matrix (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), funding_opportunity_id uuid not null,
 trade_course_id uuid, district text, provider_registration text, location_approval_required boolean,
 capacity_required integer, trainer_rules jsonb not null default '{}'::jsonb, equipment_rules jsonb not null default '{}'::jsonb,
 trainee_rules jsonb not null default '{}'::jsonb, employment_commitment_pct numeric, stipend_rules jsonb not null default '{}'::jsonb,
 claim_rules jsonb not null default '{}'::jsonb, readiness_score numeric not null default 0, blockers jsonb not null default '[]'::jsonb,
 source_url text, source_version text, last_reviewed_at timestamptz,
 unique(tenant_id,id),
 foreign key(tenant_id,funding_opportunity_id) references public.funding_opportunities(tenant_id,id),
 foreign key(tenant_id,trade_course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.psdf_opportunity_matrix enable row level security;
revoke all on public.psdf_opportunity_matrix from public,anon,authenticated,service_role;
grant select on public.psdf_opportunity_matrix to authenticated;
create policy director_review on public.psdf_opportunity_matrix for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927160000_regulatory_psdf_readiness.sql
create table public.qab_course_matrix (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), course_id uuid not null, qualification_code text,
 nvqf_level text, qab_name text, qab_region text, affiliation_status text not null default 'research', trainer_requirement text, practical_requirement text,
 assessment_centre text, assessor_requirement text, source_url text, verified_at timestamptz, unique(tenant_id,course_id,qab_name),
 unique(tenant_id,id),
 foreign key(tenant_id,course_id) references public.course_catalogue(tenant_id,id)
);
alter table public.qab_course_matrix enable row level security;
revoke all on public.qab_course_matrix from public,anon,authenticated,service_role;
grant select on public.qab_course_matrix to authenticated;
create policy director_review on public.qab_course_matrix for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929223000_residential_excursions.sql
create table public.residential_excursions (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), residential_week_id uuid not null references public.residential_weeks(id),
 title text not null, excursion_type text not null check(excursion_type in ('sightseeing','cultural','social','meal','museum','outdoor','optional_trip')),
 destination text not null, starts_at timestamptz not null, ends_at timestamptz not null, capacity integer,
 included_in_week boolean not null default true, optional_fee numeric, transport_plan text, staff_lead_id uuid,
 risk_assessment_reference text, emergency_notes text, status text not null default 'planned',
 unique(tenant_id,id)
);
alter table public.residential_excursions enable row level security;
revoke all on public.residential_excursions from public,anon,authenticated,service_role;
grant select on public.residential_excursions to authenticated;
create policy director_review on public.residential_excursions for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260929220000_residential_semester_weeks.sql
create table public.residential_week_activities (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), residential_week_id uuid not null references public.residential_weeks(id),
 activity_type text not null check(activity_type in ('tuition','workshop','lab','tutorial','exam','revision','work_experience','university_expo','careers_fair','guidance','counselling','social','meal','trip','induction','checkout')),
 title text not null, starts_at timestamptz, ends_at timestamptz, room_or_location text, partner_id uuid,
 attendance_required boolean not null default true, capacity integer, metadata jsonb not null default '{}'::jsonb,
 unique(tenant_id,id)
);
alter table public.residential_week_activities enable row level security;
revoke all on public.residential_week_activities from public,anon,authenticated,service_role;
grant select on public.residential_week_activities to authenticated;
create policy director_review on public.residential_week_activities for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927110000_academic_integrity_engine.sql
create table public.student_ai_declarations (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), submission_attempt_id uuid not null,
 used_ai boolean not null, tools text[], purpose text, prompts_or_notes text, declaration_text text, declared_at timestamptz not null default now(),
 unique(submission_attempt_id),
 unique(tenant_id,id),
 foreign key(tenant_id,submission_attempt_id) references public.submission_attempts(tenant_id,id)
);
alter table public.student_ai_declarations enable row level security;
revoke all on public.student_ai_declarations from public,anon,authenticated,service_role;
grant select on public.student_ai_declarations to authenticated;
create policy director_review on public.student_ai_declarations for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
-- Adapted from 20260927100000_staff_talent_safeguarding_scheduler.sql
create table public.teaching_assignments (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), module_id uuid not null references public.modules(id), lecturer_id uuid not null,
 cohort_reference text, starts_at timestamptz not null, ends_at timestamptz not null, delivery_mode text not null default 'online', room_or_link text,
 assignment_source text not null default 'manual' check(assignment_source in ('manual','ai_suggested','ai_approved')), approved_by uuid, status text not null default 'draft' check(status in ('draft','proposed','confirmed','cancelled','completed')), created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.teaching_assignments enable row level security;
revoke all on public.teaching_assignments from public,anon,authenticated,service_role;
grant select on public.teaching_assignments to authenticated;
create policy director_review on public.teaching_assignments for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
);
