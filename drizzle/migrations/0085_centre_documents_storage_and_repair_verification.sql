-- Private centre document storage rules, adapted from 20261024092731 (bucket row managed outside SQL),
-- with restrictive boundaries so no other storage rule can reach this bucket. No files are added.
do $guard$
begin
 if not exists(select 1 from storage.buckets where id='unipathway-centre-documents' and not public and file_size_limit=10485760)
 or exists(select 1 from storage.objects where bucket_id='unipathway-centre-documents')
 or to_regclass('public.unipathway_centre_onboarding') is null
 then raise exception 'Private empty centre document storage and centre setup record required'; end if;
end $guard$;
create policy "Landlord centre documents insert" on storage.objects for insert to authenticated
 with check(bucket_id='unipathway-centre-documents' and (select public.has_role((select auth.uid()),'superadmin'::public.app_role)));
create policy "Landlord centre documents read" on storage.objects for select to authenticated
 using(bucket_id='unipathway-centre-documents' and (select public.has_role((select auth.uid()),'superadmin'::public.app_role)));
create policy "Landlord centre documents delete" on storage.objects for delete to authenticated
 using(bucket_id='unipathway-centre-documents' and (select public.has_role((select auth.uid()),'superadmin'::public.app_role)));
create policy centre_documents_boundary on storage.objects as restrictive for all to authenticated
 using(bucket_id<>'unipathway-centre-documents' or (select public.has_role((select auth.uid()),'superadmin'::public.app_role)))
 with check(bucket_id<>'unipathway-centre-documents' or (select public.has_role((select auth.uid()),'superadmin'::public.app_role)));
create policy centre_documents_no_overwrite on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'unipathway-centre-documents') with check(bucket_id<>'unipathway-centre-documents');
create policy centre_documents_no_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'unipathway-centre-documents') with check(bucket_id<>'unipathway-centre-documents');

-- Keep private school drafts unassignable through the new staff-assignment records.
create trigger aa_school_draft_guard before insert or update of module_id on public.teaching_assignments
 for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.module_staff_eligibility
 for each row execute function unipathway_school_drafts.block_module_reference();

-- Verification of migrations 0078 to 0085. Any failure rolls this migration back.
do $verify$
declare rels text[]:=array['microsoft_brand_profiles','teams_class_templates','student_life_activities','competitions','activity_hubs','uni_factory_delivery_gate',
 'submission_attempts','ai_assessment_drafts','regulatory_requirements','approval_readiness','assessor_decisions','centre_it_assets','corporate_learning_accounts','schools','school_departments','course_catalogue','corporate_course_offers','corporate_learners','corporate_seat_allocations','course_cohorts','course_factory_reviews','curriculum_outcomes','funding_organisations','funding_opportunities','scholarship_funds','student_funding_applications','course_enrolment_requests','education_orders','education_payment_allocations','education_payment_transactions','funding_bids','funded_cohorts','funding_claims','integrity_cases','integrity_evidence','module_staff_eligibility','omniqora_cohort_intelligence','omniqora_course_criteria_intelligence','omniqora_executive_snapshots','omniqora_student_intelligence','omniqora_interventions','omniqora_organisation_intelligence','partner_directory','practical_logbook_entries','psdf_opportunity_matrix','qab_course_matrix','residential_excursions','residential_week_activities','student_ai_declarations','teaching_assignments',
 'uni_franchise_documents','uni_franchise_document_submissions','uni_franchise_document_scans','uni_franchise_document_reviews','uni_franchise_document_withdrawals','uni_campaign_drafts','uni_campaign_reviews','uni_aws_lab_worker_health'];
 r text; n bigint; f regprocedure;
begin
 foreach r in array rels loop
  if to_regclass('public.'||r) is null then raise exception 'Missing %',r; end if;
  if not (select relrowsecurity from pg_class where oid=to_regclass('public.'||r)) then raise exception 'RLS off on %',r; end if;
  if has_table_privilege('anon','public.'||r,'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') then raise exception 'Anonymous access on %',r; end if;
  if has_table_privilege('authenticated','public.'||r,'UPDATE, DELETE, TRUNCATE') then raise exception 'General write on %',r; end if;
  execute format('select count(*) from public.%I',r) into n;
  if n<>0 then raise exception 'Unexpected rows in %',r; end if;
 end loop;
 if has_table_privilege('authenticated','unipathway_franchise_private.document_gates','SELECT, INSERT, UPDATE, DELETE')
 or (select count(*) from unipathway_franchise_private.document_gates)<>0
 or (select count(*) from public.uni_factory_delivery_gate)<>0 then raise exception 'Gate exposure'; end if;
 foreach f in array array[
  'public.search_education_knowledge(text,uuid,uuid)','public.claim_factory_events(uuid,integer)','public.finish_factory_event(uuid,uuid,text,text)',
  'public.get_uni_franchise_document_gate(uuid)','public.get_uni_franchise_receipt_review(uuid,date)',
  'public.report_uni_aws_worker_health(uuid,text,text,text,boolean)','public.uni_aws_worker_ready(uuid,text,text,text)',
  'public.prepare_uni_aws_lab_broker(uuid,uuid,uuid,text,text,text)','public.claim_uni_aws_lab_cleanup(uuid,text,text,text)',
  'unipathway_acl.aws_attempt_authorised(uuid)','unipathway_franchise_private.receipt_review(uuid,date)']::regprocedure[] loop
  if has_function_privilege('anon',f,'EXECUTE') then raise exception 'Anonymous execute on %',f; end if;
 end loop;
 foreach f in array array[
  'public.claim_factory_events(uuid,integer)','public.finish_factory_event(uuid,uuid,text,text)',
  'public.report_uni_aws_worker_health(uuid,text,text,text,boolean)','public.uni_aws_worker_ready(uuid,text,text,text)',
  'public.prepare_uni_aws_lab_broker(uuid,uuid,uuid,text,text,text)','public.claim_uni_aws_lab_cleanup(uuid,text,text,text)',
  'unipathway_acl.aws_attempt_authorised(uuid)']::regprocedure[] loop
  if has_function_privilege('authenticated',f,'EXECUTE') then raise exception 'Signed-in execute on service routine %',f; end if;
 end loop;
 if exists(select 1 from storage.buckets where id in ('uni-franchise-evidence','unipathway-centre-documents') and public)
 or exists(select 1 from storage.objects where bucket_id in ('uni-franchise-evidence','unipathway-centre-documents')) then raise exception 'Storage not private and empty'; end if;
 if (select count(*) from public.programmes where awarding_body='UNIPATHWAY_DRAFT')<>41
 or (select count(*) from public.modules m join public.programmes p on p.id=m.programme_id where p.awarding_body='UNIPATHWAY_DRAFT')<>221
 or (select count(*) from pg_trigger where tgname='aa_school_draft_guard' and tgenabled='O')<>17 then raise exception 'Private school draft protections changed'; end if;
 if exists(select 1 from pg_constraint c join pg_class t on t.oid=c.conrelid where c.contype='f' and c.confrelid='auth.users'::regclass and t.relname=any(rels)) then raise exception 'Unexpected auth.users reference'; end if;
end $verify$;