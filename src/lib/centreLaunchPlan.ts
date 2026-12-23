type Task=[string,string,string,string]; // task, destination, checks, next step
export const phases:[string,Task[]][]=[
 ['Organisation and data',[
  ['Confirm the centre','/director/settings','tenant_role_isolation rls_cross_tenant_negative_tests','Confirm the operating centre before assigning access. Keep local records separate.'],
  ['Check the 12 schools','/director/programmes','full_migration_replay migration_replay_clean','Compare the school register with the local LMS. Resolve missing codes.'],
  ['Reconcile course information','/director/programmes','public_contact_and_course_information','Check entry requirements and availability against the public school pages.']]],
 ['Academic preparation',[
  ['Map programmes and modules','/director/programmes','launch_course_packs_approved','Compare module counts and identify missing learning outcomes.'],
  ['Review lesson packs','/director/course-content','course_materials_approved','Review draft plans, source rights and lesson coverage.'],
  ['Confirm qualification scope','/director/specifications','awarding_body_claims_verified centre_and_qualification_approvals','Match the centre and qualification to the current specification.']]],
 ['Identity and staff',[
  ['Check staff access','/director/staff-access','critical_e2e_personas edge_function_authz_review','Verify MFA, assigned roles and access removal with authorised accounts.'],
  ['Review tutor applications','/office/recruitment','safeguarding_policies_approved marker_iqa_capacity','Open New applications and record qualifications and interview evidence separately.']]],
 ['Admissions',[
  ['Follow up enquiries','/director/admissions','public_contact_and_course_information student_lifecycle_e2e','Trace an enquiry to the right school and course.'],
  ['Review trials and places','/admissions/trial-requests','pilot_cohort_complete','Check preferences, capacity and the cancellation path.'],
  ['Verify learners and guardians','/director/guardian-support','guardian_child_isolation safeguarding_policies_approved','Check consent and access to the correct child only.']]],
 ['Teaching operations',[
  ['Review tutor eligibility','/office/recruitment-evidence','centre_and_qualification_approvals marker_iqa_capacity','Require current credentials before allocation.'],
  ['Check timetable capacity','/director/schedule','live_class_300_workflow pilot_cohort_complete','Resolve staff, room and cohort clashes before confirming slots.']]],
 ['Learning and assessment',[
  ['Rehearse the learner journey','/director/class-release','student_lifecycle_e2e scorm_lti_content_e2e','Check lesson access, progress, submission and resume.'],
  ['Review assessment controls','/director/assessment-management','assessment_annotation_and_history exam_controls_verified marker_iqa_capacity','Verify feedback history, independent marking and results release.'],
  ['Resolve attendance exceptions','/director/attendance-corrections','student_lifecycle_e2e','Check absence follow-up and the reason for each correction.']]],
 ['Finance',[
  ['Reconcile invoices and receipts','/director/finance','live_payment_reconciliation','Check duplicate attempts, failed payments and refunds before taking fees.'],
  ['Review funding evidence','/director/opportunity-fund','sponsor_liability_reconciliation','Verify available funds and independent review before an award.']]],
 ['Digital learning',[
  ['Check Teams readiness','/director/microsoft-education','teams_classroom_smoke_test live_class_300_workflow','Confirm consent and session controls before enabling live classes.'],
  ['Review lab access','/director/cloud-lab-operations','cloud_lab_lifecycle_e2e language_room_audio_e2e','Check expiry, quotas and shutdown before provider activation.']]],
 ['Employment and progression',[
  ['Verify placements','/director/placements','placement_partners_verified','Review the agreement, supervisor and learner consent.'],
  ['Check employer seat limits','/director/employers','partner_agreement_verification','Verify the course, organisation and agreed capacity before reservation.'],
  ['Review university partners','/director/global-partners','partner_agreement_verification','Match each referral to signed terms and commission evidence.']]],
 ['Centre operations',[
  ['Review premises and franchise evidence','/director/franchise','residential_sop_verified nadra_approved_connection cctv_security_playback private_storage_policy_tests','Review facility evidence, document permissions and applicable local controls.'],
  ['Check communications','/communications','institutional_email_e2e omniqora_ai_e2e','Confirm delivery receipts and review automated drafts.']]],
 ['User experience',[
  ['Check public school journeys','/schools','mobile_responsive_smoke public_contact_and_course_information','Verify search, course information and enquiry routes on a phone.'],
  ['Check dashboards and offline recovery','/workspace','desktop_mobile_task_flows offline_restart_and_sync critical_e2e_personas','Verify each authorised workspace and retry after disconnection.']]],
 ['Production acceptance',[
  ['Review the release evidence','/director/reports','ci_main_green generated_types_current backup_restore_drill monitoring_alerts_verified load_test_3000_learners publication_release_verified','Check the build, restore rehearsal, monitoring and load evidence. Obtain independent sign-off.']]]
];

import {teachingSchools} from './schoolRoutes';

// Related services are diagnostic. Required gates remain in readinessGaps.
const services:Record<number,string[]>={
 7:['microsoft_entra_graph'],9:['partner_admissions'],11:['nadra_identity'],
 14:['stemcoach_sso','stemcoach_progress_sync'],15:['turnitin_similarity'],
 17:['institutional_payments','payment_gateway','bank_mobile_wallet'],
 19:['microsoft_education','microsoft_entra_graph'],20:['virtual_labs','virtual_lab_provider'],
 23:['partner_admissions'],24:['cctv_vms','physical_access_control','nadra_identity'],
 25:['institutional_email','sms_whatsapp','omniqora_factory','omniqora_central_factory'],
 27:['apple_app_store','google_play']
};
export function launchRows(slug:string|null){
 const school=teachingSchools.find(s=>s.slug===slug);
 return phases.flatMap(([name,tasks],i)=>tasks.map(([title,to,keys,next])=>({
   name,phase:String(i),title,to,keys,next
 }))).map((row,index)=>{
   const number=index+1;
   const code=String(number).padStart(2,'0');
   const to=school&&row.to==='/director/programmes'?row.to+'?school='+school.slug:
     school&&row.to==='/schools'?row.to+'/'+school.slug:row.to;
   return {...row,to,number,code,services:services[number]??[],
    draft:{title:'Launch '+code+' · '+(school?.title??'Centre-wide')+' · '+row.title,
      detail:row.next+' Record findings and evidence references. Keep approvals separate.'}};
 });
}
