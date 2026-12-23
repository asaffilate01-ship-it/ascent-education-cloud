-- Read-only. Check the 23 December release contracts against a hosted snapshot.
-- Empty results mean the named dependencies exist and basic exposure checks pass.
-- Role, signature and behaviour tests are still required.
with expected(kind,object_name) as (values
  ('bucket','unipathway-centre-documents'),
  ('relation','action_items'),
  ('relation','activity_hubs'),
  ('relation','ai_assessment_drafts'),
  ('relation','approval_readiness'),
  ('relation','assessor_decisions'),
  ('relation','centre_it_assets'),
  ('relation','competitions'),
  ('relation','corporate_course_offers'),
  ('relation','corporate_learners'),
  ('relation','corporate_seat_allocations'),
  ('relation','course_catalogue'),
  ('relation','course_cohorts'),
  ('relation','course_factory_reviews'),
  ('relation','curriculum_outcomes'),
  ('relation','education_orders'),
  ('relation','education_payment_allocations'),
  ('relation','education_payment_transactions'),
  ('relation','funded_cohorts'),
  ('relation','funding_claims'),
  ('relation','funding_opportunities'),
  ('relation','integrity_cases'),
  ('relation','integrity_evidence'),
  ('relation','microsoft_brand_profiles'),
  ('relation','module_staff_eligibility'),
  ('relation','omniqora_cohort_intelligence'),
  ('relation','omniqora_course_criteria_intelligence'),
  ('relation','omniqora_executive_snapshots'),
  ('relation','omniqora_interventions'),
  ('relation','omniqora_organisation_intelligence'),
  ('relation','omniqora_student_intelligence'),
  ('relation','practical_logbook_entries'),
  ('relation','psdf_opportunity_matrix'),
  ('relation','qab_course_matrix'),
  ('relation','residential_excursions'),
  ('relation','residential_week_activities'),
  ('relation','student_ai_declarations'),
  ('relation','student_life_activities'),
  ('relation','submission_attempts'),
  ('relation','teaching_assignments'),
  ('relation','teams_class_templates'),
  ('relation','uni_campaign_drafts'),
  ('relation','uni_campaign_reviews'),
  ('relation','uni_franchise_document_reviews'),
  ('relation','uni_franchise_document_scans'),
  ('relation','uni_franchise_document_submissions'),
  ('relation','uni_franchise_document_withdrawals'),
  ('relation','uni_franchise_documents'),
  ('relation','unipathway_account_invitations'),
  ('relation','unipathway_accreditation_cases'),
  ('relation','unipathway_curriculum_reviews'),
  ('relation','unipathway_curriculum_units'),
  ('relation','unipathway_foundation_case_reviews'),
  ('relation','unipathway_foundation_programmes'),
  ('relation','unipathway_foundation_scholarship_cases'),
  ('relation','unipathway_foundation_sponsorships'),
  ('relation','unipathway_stripe_receipts'),
  ('relation','university_commission_claims'),
  ('rpc','bind_unipathway_invoice_checkout'),
  ('rpc','claim_factory_events'),
  ('rpc','complete_unipathway_account_invitation'),
  ('rpc','finish_factory_event'),
  ('rpc','get_uni_franchise_document_gate'),
  ('rpc','get_uni_franchise_receipt_review'),
  ('rpc','get_uni_payment_recovery'),
  ('rpc','january_planner'),
  ('rpc','january_tutor_notes'),
  ('rpc','january_tutor_search'),
  ('rpc','prepare_unipathway_account_invitation'),
  ('rpc','reconcile_unipathway_reserved_stripe_payment'),
  ('rpc','record_unipathway_stripe_payment'),
  ('rpc','reserve_unipathway_invoice_payment'),
  ('rpc','search_education_knowledge'),
  ('rpc','uni_aws_worker_ready')
), checks as (
 select e.*,
 case
 when kind='bucket' then case
   when not exists (select from storage.buckets b where b.id=e.object_name) then 'missing'
   when exists (select from storage.buckets b where b.id=e.object_name and b.public) then 'unexpected public bucket' end
 when kind='rpc' then case
   when not exists (select from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=e.object_name and p.prokind='f') then 'missing'
   when exists (select from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=e.object_name and
    (has_function_privilege('anon',p.oid,'EXECUTE') or
     (e.object_name in ('complete_unipathway_account_invitation','record_unipathway_stripe_payment','reconcile_unipathway_reserved_stripe_payment','reserve_unipathway_invoice_payment','bind_unipathway_invoice_checkout','claim_factory_events','finish_factory_event')
      and has_function_privilege('authenticated',p.oid,'EXECUTE')))) then 'review execute grants' end
 when c.oid is null then 'missing'
 when c.relkind in ('r','p') and not c.relrowsecurity then 'missing RLS'
 when c.relkind='v' and not coalesce('security_invoker=true'=any(c.reloptions),false) then 'review view privileges'
 when has_table_privilege('anon',c.oid,'INSERT, UPDATE, DELETE') then 'review anonymous writes'
 end as issue
 from expected e left join pg_class c on c.relnamespace='public'::regnamespace and c.relname=e.object_name and c.relkind in ('v','m','r','p')
)
select * from checks where issue is not null order by kind,object_name;
