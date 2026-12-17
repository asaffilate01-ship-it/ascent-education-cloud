import {integrationCurrent,readinessCheckCurrent,type ReadinessCheck,type ReadinessIntegration} from '@/lib/readiness';

// Portfolio roadmap requested 12 December 2026. Distinct from the legacy
// P0–P9 operational programme. Mapping covers the recorded 42/20 key inventory;
// future records remain visible as unmapped, never silently counted as passed.
export type PortfolioPhase={id:string;title:string;depends:readonly string[];checks:readonly string[];providers:readonly string[];acceptance:string};
export const portfolioPhases:readonly PortfolioPhase[]=[
  {
    "id": "P0",
    "title": "Production security and CI",
    "depends": [],
    "checks": [
      "ci_main_green",
      "full_migration_replay",
      "migration_replay_clean",
      "generated_types_current",
      "edge_function_authz_review",
      "tenant_role_isolation",
      "rls_cross_tenant_negative_tests",
      "private_storage_policy_tests",
      "backup_restore_drill",
      "monitoring_alerts_verified"
    ],
    "providers": [],
    "acceptance": "Exact-head production CI and protected merge, managed migration ledger, anonymous seed EXECUTE removed, two-centre negative tests, verified session revocation and backup restore. A source merge is not a hosted installation."
  },
  {
    "id": "P1",
    "title": "Design, accessibility and role navigation",
    "depends": [
      "P0"
    ],
    "checks": [
      "mobile_responsive_smoke",
      "desktop_mobile_task_flows",
      "critical_e2e_personas"
    ],
    "providers": [],
    "acceptance": "All 21 authorised role homes and service discovery; measured mobile bottom navigation, tablet and desktop layouts, keyboard focus, safe areas, responsive forms and actual-device acceptance. Preserve cookie choice and session boundaries."
  },
  {
    "id": "P2",
    "title": "Website, catalogue and admissions discovery",
    "depends": [
      "P0",
      "P1"
    ],
    "checks": [
      "public_contact_and_course_information",
      "launch_course_packs_approved",
      "course_materials_approved",
      "awarding_body_claims_verified",
      "centre_and_qualification_approvals"
    ],
    "providers": [],
    "acceptance": "Bilingual course discovery, published fees, accurate delivery and approval claims, secure enquiry routing and admission conversion. Do not publish unapproved qualifications or guaranteed progression."
  },
  {
    "id": "P3",
    "title": "Enrolment, student and guardian lifecycle",
    "depends": [
      "P0",
      "P2"
    ],
    "checks": [
      "student_lifecycle_e2e",
      "guardian_child_isolation",
      "safeguarding_policies_approved",
      "pilot_cohort_complete"
    ],
    "providers": [],
    "acceptance": "Authorised offer, acceptance, enrolment, account activation, cohort, timetable, attendance, support and verified guardian linkage with a pilot cohort; no invented receipt or grade."
  },
  {
    "id": "P4",
    "title": "LMS, classrooms and teaching",
    "depends": [
      "P3"
    ],
    "checks": [
      "teams_classroom_smoke_test",
      "live_class_300_workflow",
      "scorm_lti_content_e2e"
    ],
    "providers": [
      "microsoft_education",
      "microsoft_entra_graph"
    ],
    "acceptance": "Tenant-authorised Microsoft accounts and licences, calendars, classes, whiteboard, recordings and access revocation; approved content and actual SCORM/LTI launch and result boundaries."
  },
  {
    "id": "P5",
    "title": "Assessment, quality and certification",
    "depends": [
      "P4"
    ],
    "checks": [
      "assessment_annotation_and_history",
      "exam_controls_verified",
      "marker_iqa_capacity"
    ],
    "providers": [
      "turnitin_similarity"
    ],
    "acceptance": "Full assignment revisions, rubric marking, independent IQA/EQA, annotation, appeal and certificate verification. AI and similarity evidence remain advisory; only authorised humans release grades and awards."
  },
  {
    "id": "P6",
    "title": "Internal education SaaS and labs",
    "depends": [
      "P3",
      "P4"
    ],
    "checks": [
      "cloud_lab_lifecycle_e2e",
      "language_room_audio_e2e"
    ],
    "providers": [
      "stemcoach_sso",
      "stemcoach_progress_sync",
      "virtual_lab_provider",
      "virtual_labs"
    ],
    "acceptance": "Verify STEMCoach membership, scoped signed formative receipts and replay rejection. Define and separately approve Skillfinch, TrainDirekt, VMLab and Quantminster education connectors; no assumed SSO, grading transfer, cloud resources or real trading."
  },
  {
    "id": "P7",
    "title": "Agents, schools and college partnerships",
    "depends": [
      "P2",
      "P3"
    ],
    "checks": [
      "partner_agreement_verification",
      "institutional_email_e2e"
    ],
    "providers": [
      "institutional_email",
      "sms_whatsapp"
    ],
    "acceptance": "Agent and sub-agent verification, allocated referrals, permitted communications, versioned commission basis, refund adjustments, independent approval and actual reconciliation. No live campaigns or payout without separate authorisation."
  },
  {
    "id": "P8",
    "title": "Franchise, HR and centre operations",
    "depends": [
      "P0",
      "P7"
    ],
    "checks": [
      "cctv_security_playback",
      "nadra_approved_connection",
      "residential_sop_verified"
    ],
    "providers": [
      "cctv_vms",
      "nadra_identity",
      "physical_access_control"
    ],
    "acceptance": "Centre-specific contracts, KYC quarantine and clean-file review, lecturer/HR service evidence, commercial terms, payroll and facilities checks; verify leases, physical safety and independent review. Distinguish franchise ownership, royalty and referral agreements."
  },
  {
    "id": "P9",
    "title": "Finance, payments and accounting",
    "depends": [
      "P3",
      "P8"
    ],
    "checks": [
      "live_payment_reconciliation",
      "sponsor_liability_reconciliation"
    ],
    "providers": [
      "institutional_payments",
      "payment_gateway",
      "bank_mobile_wallet"
    ],
    "acceptance": "Approved merchant configuration, signed webhooks, duplicate prevention, exact currency and fee allocation, refunds, instalments, sponsor reconciliation, centre P&L and audited accounting exports. No real charge or settlement in synthetic testing."
  },
  {
    "id": "P10",
    "title": "Omniqora, AI agents and MCP",
    "depends": [
      "P0",
      "P4",
      "P5"
    ],
    "checks": [
      "omniqora_ai_e2e"
    ],
    "providers": [
      "omniqora_factory",
      "omniqora_central_factory"
    ],
    "acceptance": "Purpose-limited model routing, evidence grounding, tenant-scoped tools, approved credentials and budgets, tool-call auditing and human approval; prompt-injection and cross-tenant tests. No unrestricted AI database access."
  },
  {
    "id": "P11",
    "title": "Careers, university and employer progression",
    "depends": [
      "P3",
      "P6"
    ],
    "checks": [
      "placement_partners_verified"
    ],
    "providers": [
      "partner_admissions"
    ],
    "acceptance": "Consented learner profile and skills handoff, XpertJobs vacancy and application boundaries, reviewed employer and university partners, verified placement evidence. No guaranteed jobs or admissions."
  },
  {
    "id": "P12",
    "title": "Native, PWA and commercial SaaS release",
    "depends": [
      "P0",
      "P1",
      "P2",
      "P3",
      "P4",
      "P5",
      "P6",
      "P7",
      "P8",
      "P9",
      "P10",
      "P11"
    ],
    "checks": [
      "publication_release_verified",
      "load_test_3000_learners",
      "offline_restart_and_sync"
    ],
    "providers": [
      "apple_app_store",
      "google_play"
    ],
    "acceptance": "Exact release on primary site, signed Android/iOS physical-device tests and store approval, PWA offline/reconnect, real capacity measurements, tenant onboarding, module entitlements and subscription reconciliation. No automatic provider activation."
  }
];
export type PortfolioGate={key:string;kind:'check'|'provider';recordId?:string;state:'missing'|'outstanding'|'current'};
export function portfolioDeliveryEvidence(checks:readonly ReadinessCheck[],integrations:readonly ReadinessIntegration[],now:number){
 const byCheck=new Map(checks.map(c=>[c.check_key,c]));
 const byProvider=new Map(integrations.map(i=>[i.integration_key,i]));
 const mappedChecks=new Set(portfolioPhases.flatMap(p=>p.checks));
 const mappedProviders=new Set(portfolioPhases.flatMap(p=>p.providers));
 const phases=portfolioPhases.map(phase=>{
  const gates:PortfolioGate[]=[
   ...phase.checks.map(key=>{const record=byCheck.get(key);return {key,kind:'check' as const,recordId:record?.id,state:!record?'missing' as const:readinessCheckCurrent(record,now)?'current' as const:'outstanding' as const};}),
   ...phase.providers.map(key=>{const record=byProvider.get(key);return {key,kind:'provider' as const,recordId:record?.id,state:!record?'missing' as const:integrationCurrent(record,now)?'current' as const:'outstanding' as const};})
  ];
  return {...phase,gates,current:gates.filter(g=>g.state==='current').length,missing:gates.filter(g=>g.state==='missing').length,outstanding:gates.filter(g=>g.state!=='current').length};
 });
 return {phases,unmappedChecks:checks.filter(c=>!mappedChecks.has(c.check_key)),unmappedProviders:integrations.filter(i=>!mappedProviders.has(i.integration_key))};
}
