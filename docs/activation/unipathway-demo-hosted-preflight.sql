-- Metadata only; no student records, credentials, mutations or provider calls.
-- Run against an independently identified UniPathway database.
-- A matched prerequisite is NOT authenticated feature acceptance.
WITH expected(area,kind,name) AS (VALUES
 ('Role catalogue','role','superadmin'),('Role catalogue','role','centre_director'),
 ('Role catalogue','role','admissions_admin'),('Role catalogue','role','office_admin'),
 ('Role catalogue','role','hr_officer'),('Role catalogue','role','secretary'),
 ('Role catalogue','role','lecturer'),('Role catalogue','role','assessor'),
 ('Role catalogue','role','programme_leader'),('Role catalogue','role','iqa_officer'),
 ('Role catalogue','role','awarding_body_eqa'),('Role catalogue','role','welfare_officer'),
 ('Role catalogue','role','security_officer'),('Role catalogue','role','exams_officer'),
 ('Role catalogue','role','finance_officer'),('Role catalogue','role','marketing_officer'),
 ('Role catalogue','role','agent'),('Role catalogue','role','student'),
 ('Role catalogue','role','parent_guardian'),('Role catalogue','role','university_partner'),
 ('Role catalogue','role','employer_partner'),
 ('Identity','table','public.profiles'),('Identity','table','public.user_roles'),
 ('Centre','table','public.tenants'),('Identity','rpc','public.unipathway_institutional_access()'),
 ('Office','table','public.unipathway_staff_access_profiles'),
 ('Office','rpc','public.get_my_unipathway_office_workspace(text)'),
 ('Office','rpc','public.get_unipathway_staff_access(uuid,text)'),
 ('Office','rpc','public.set_unipathway_staff_access(uuid,text,integer,jsonb)'),
 ('Admissions','table','public.applications'),('Admissions','table','public.student_enrolments'),
 ('Admissions','rpc','public.get_unipathway_admission_options(uuid)'),
 ('Admissions','rpc','public.complete_unipathway_admission(uuid,uuid,uuid,text,text)'),
 ('Learning','table','public.programmes'),('Learning','table','public.modules'),
 ('Learning','table','public.unipathway_module_materials'),
 ('Learning','rpc','public.can_view_unipathway_module(uuid)'),
 ('Learning','table','public.unipathway_learning_plans'),
 ('Learning','rpc','public.create_unipathway_learning_plan(uuid,uuid,text)'),
 ('Learning','rpc','public.submit_unipathway_learning_attempt(uuid,uuid,text,boolean)'),
 ('Learning','rpc','public.review_unipathway_learning_attempt(uuid,text,text)'),
 ('Classroom','table','public.live_class_sessions'),('Classroom','table','public.live_class_invitations'),
 ('Classroom','rpc','public.can_join_unipathway_class(uuid)'),
 ('Classroom','table','public.live_class_artifacts'),
 ('Classroom','table','public.unipathway_recording_jobs'),
 ('Attendance','rpc','public.request_attendance_correction(uuid,uuid,public.attendance_status,text)'),
 ('Attendance','rpc','public.review_attendance_correction(uuid,text,text)'),
 ('Attendance','rpc','public.get_unipathway_daily_register(uuid,date)'),
 ('Attendance','rpc','public.save_unipathway_daily_mark(uuid,uuid,date,public.attendance_status)'),
 ('Assessment','table','public.unipathway_assessment_briefs'),
 ('Assessment','table','public.unipathway_assessment_attempts'),
 ('Assessment','table','public.unipathway_assessment_released_results'),
 ('Assessment','rpc','public.submit_unipathway_coursework(uuid,text,uuid[],uuid)'),
 ('Guardian','table','public.parent_student_links'),
 ('Guardian','rpc','public.get_unipathway_guardian_learning()'),
 ('Partners','table','public.international_education_partners'),
 ('Partners','table','public.unipathway_employer_organisations'),
 ('Partners','rpc','public.change_unipathway_placement(uuid,text,jsonb)'),
 ('Partners','rpc','public.get_unipathway_placement_options()'),
 ('Finance','table','public.invoices'),
 ('Finance','service_rpc','public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean)'),
 ('Native','table','public.unipathway_native_devices'),
 ('Storage','bucket','unipathway-coursework'),
 ('Storage','bucket','unipathway-module-materials'),
 ('Storage','bucket','unipathway-class-media'),
 ('Storage','bucket','unipathway-centre-documents')
), checked AS (
 SELECT e.area,e.kind,e.name,
 CASE e.kind
  WHEN 'role' THEN CASE WHEN EXISTS (
    SELECT 1 FROM pg_enum pe JOIN pg_type t ON pe.enumtypid=t.oid
     JOIN pg_namespace n ON n.oid=t.typnamespace
     WHERE n.nspname='public' AND t.typname='app_role' AND pe.enumlabel=e.name
   ) THEN 'PRESENT' ELSE 'MISSING' END
  WHEN 'table' THEN CASE WHEN to_regclass(e.name) IS NULL THEN 'MISSING'
    WHEN NOT (SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass(e.name)) THEN 'RLS_DISABLED'
    ELSE 'PRESENT_RLS_ENABLED' END
  WHEN 'rpc' THEN CASE WHEN to_regprocedure(e.name) IS NULL THEN 'MISSING'
    WHEN NOT has_function_privilege('authenticated',to_regprocedure(e.name),'EXECUTE') THEN 'AUTHENTICATED_EXECUTE_MISSING'
    WHEN has_function_privilege('anon',to_regprocedure(e.name),'EXECUTE') THEN 'UNEXPECTED_ANONYMOUS_EXECUTE'
    ELSE 'PRESENT_GRANTS_CHECKED' END
  WHEN 'service_rpc' THEN CASE WHEN to_regprocedure(e.name) IS NULL THEN 'MISSING'
    WHEN NOT has_function_privilege('service_role',to_regprocedure(e.name),'EXECUTE') THEN 'SERVICE_EXECUTE_MISSING'
    WHEN has_function_privilege('anon',to_regprocedure(e.name),'EXECUTE') OR has_function_privilege('authenticated',to_regprocedure(e.name),'EXECUTE') THEN 'UNEXPECTED_CLIENT_EXECUTE'
    ELSE 'PRESENT_SERVICE_GRANTS_CHECKED' END
  WHEN 'bucket' THEN CASE WHEN NOT EXISTS(SELECT 1 FROM storage.buckets b WHERE b.id=e.name) THEN 'MISSING'
    WHEN EXISTS(SELECT 1 FROM storage.buckets b WHERE b.id=e.name AND b.public) THEN 'UNEXPECTED_PUBLIC_BUCKET'
    ELSE 'PRIVATE' END
 END AS status FROM expected e
)
SELECT area,kind,name,status FROM checked ORDER BY area,kind,name;
