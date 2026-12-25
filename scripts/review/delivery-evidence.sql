-- Aggregate counts only. The verified caller's centre is the sole scope.
create function public.uni_delivery_evidence()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 scope uuid;
 site text;
 totals jsonb;
 rows_by_course jsonb;
begin
 if actor is null or unipathway_identity.session_approved() is not true then
  raise exception 'Verified session required' using errcode='42501';
 end if;
 select t.id,t.slug into scope,site from public.tenants t
 where t.id=public.get_user_tenant_id(actor)
 and t.slug in ('unipathway','jhelum') and t.status::text in ('active','onboarding')
 and exists(select from public.user_roles r where r.tenant_id=t.id and r.user_id=actor and r.role::text='centre_director');
 if scope is null then raise exception 'Director access required' using errcode='42501'; end if;
 select jsonb_build_object(
  'mailboxes',(select count(*) from public.uni_mailboxes a where a.tenant_id=scope and a.enabled and lower(a.address)='admissions@unipathway.pk'),
  'archived',(select count(*) from uni_archive.mail a where a.centre=scope and lower(a.mailbox)='admissions@unipathway.pk'),
  'enquiries',(select count(*) from unipathway_messages.intake a where a.tenant_id=scope and a.channel='admissions' and a.payload ? 'study_profile'),
  'receipts',(select count(*) from unipathway_messages.intake a where a.tenant_id=scope and a.channel='admissions' and a.payload ? 'study_profile' and a.receipt_email_id is not null and a.team_email_id is not null),
  'applicants',(select count(*) from tutor_intake.applications a where a.tenant=scope and a.state='New'),
  'credentials',(select count(*) from public.education_staff_credentials s where s.tenant_id=scope and s.status='reviewed' and s.verified_by is not null and s.verified_at is not null and nullif(trim(s.evidence_reference),'') is not null and (s.expires_on is null or s.expires_on>=current_date)),
  'schools',(select count(*) from public.schools s where s.tenant_id=scope and s.active),
  'catalogue',(select count(*) from public.course_catalogue c join public.schools s on s.id=c.school_id and s.tenant_id=c.tenant_id where c.tenant_id=scope and c.active and s.active),
  'accreditation',(select count(*) from public.unipathway_accreditation_cases a where a.tenant_id=scope),
  'creators',(select count(*) from public.uni_course_creators c where c.centre=scope and c.enabled),
  'roles',(select count(*) from public.user_roles r where r.tenant_id=scope and r.role::text in ('centre_director','programme_leader','lecturer','admissions_admin')),
  'checks',(select count(*) from public.production_readiness_checks r where r.tenant_id=scope),
  'pending',(select count(*) from public.production_readiness_checks r where r.tenant_id=scope and r.status::text='pending'),
  'accounts',(select count(*) from public.microsoft_education_accounts a where a.tenant_id=scope),
  'templates',(select count(*) from public.teams_class_templates a where a.tenant_id=scope and a.active),
  'imports',(select count(*) from public.uni_teams_attendance_imports a where a.tenant_id=scope),
  'marks',(select count(*) from public.unipathway_assessment_human_marks a where a.tenant_id=scope),
  'moderation',(select count(*) from public.unipathway_assessment_quality_decisions a where a.tenant_id=scope),
  'guardian',(select count(*) from public.unipathway_guardian_result_consents a where a.tenant_id=scope),
  'reports',(select count(*) from public.tuition_progress_snapshots a where a.tenant_id=scope),
  'audio_api',case when to_regprocedure('public.uni_book_audio(text,text,text,uuid,text,text)') is null then 0 else 1 end,
  'employers',(select count(*) from public.unipathway_employer_organisations a where a.tenant_id=scope and a.status='verified' and a.verified_at is not null),
  'opportunities',(select count(*) from public.unipathway_employer_opportunities a where a.tenant_id=scope),
  'offers',(select count(*) from public.corporate_course_offers a where a.tenant_id=scope),
  'seats',(select count(*) from public.corporate_seat_allocations a where a.tenant_id=scope),
  'fund',(select count(*) from public.unipathway_foundation_scholarship_cases a where a.tenant_id=scope),
  'franchise',(select count(*) from public.uni_franchise_document_reviews a where a.tenant_id=scope),
  'lab_health',(select count(*) from public.uni_aws_lab_worker_health a where a.tenant_id=scope and a.healthy and a.checked_at between now()-interval '5 minutes' and now())
 ) into totals;

 with units as (
  select m.id,m.programme_id,m.lecturer_id is not null as staffed,m.status::text='active' as active,
    exists(select from public.unipathway_lessons a where a.tenant_id=scope and a.module_id=m.id and a.status::text='published') as published,
    exists(select from public.unipathway_course_specifications a where a.tenant_id=scope and a.module_id=m.id and a.reviewed_at is not null) as specs,
    exists(select from public.unipathway_material_rights a where a.tenant_id=scope and a.module_id=m.id and a.reviewed_at is not null and (a.expires_at is null or a.expires_at>now())) as rights,
    exists(select from public.unipathway_assessment_briefs a where a.tenant_id=scope and a.module_id=m.id) as briefs,
    exists(select from public.attendance_records a where a.tenant_id=scope and a.module_id=m.id) as registers,
    exists(select from public.scheduled_lectures a where a.tenant_id=scope and a.module_id=m.id and a.is_active) as timetabled,
    exists(select from public.uni_course_drafts a where a.centre=scope and a.module_id=m.id) as drafts,
    (select count(*) from oq_inbox.copies c join public.uni_course_drafts d on d.id=c.draft_id and d.module_id=c.target where c.target=m.id and d.centre=scope) as copies,
    (select count(*) from public.uni_teaching_review_queue q where q.tenant_id=scope and q.module_id=m.id and q.programme_id=m.programme_id) as proposals,
    (select count(*) from public.unipathway_exam_syllabuses a where a.tenant_id=scope and a.module_id=m.id and a.authorisation_status='verified' and a.authorised_at is not null and a.official_exam_registration_enabled) as exams
  from public.modules m where m.tenant_id=scope
 ), per_programme as (
  select p.id,p.course_number, jsonb_build_object(
   'code',coalesce(p.course_number,''),'modules',count(u.id),'active',count(*) filter(where u.active),
   'published',count(*) filter(where u.active and u.published),'staffed',count(*) filter(where u.staffed),
   'specs',count(*) filter(where u.specs),'rights',count(*) filter(where u.rights),
   'briefs',count(*) filter(where u.briefs),'registers',count(*) filter(where u.registers),
   'timetabled',count(*) filter(where u.timetabled),'drafts',count(*) filter(where u.drafts),
   'copies',coalesce(sum(u.copies),0),'proposals',coalesce(sum(u.proposals),0),'exams',coalesce(sum(u.exams),0),
   'curriculum',(select count(*) from public.unipathway_curriculum_reviews a where a.tenant_id=scope and a.programme_id=p.id),
   'placements',(select count(*) from public.unipathway_placements a where a.tenant_id=scope and a.programme_id=p.id)
  ) as summary
  from public.programmes p left join units u on u.programme_id=p.id where p.tenant_id=scope group by p.id,p.course_number
 )
 select coalesce(jsonb_agg(summary order by course_number,id),'[]'::jsonb) into rows_by_course from per_programme;
 return jsonb_build_object('tenant',scope,'site',site,'totals',totals,'programmes',rows_by_course);
end;
$$;
revoke all on function public.uni_delivery_evidence() from public,anon,authenticated,service_role;
grant execute on function public.uni_delivery_evidence() to authenticated;
