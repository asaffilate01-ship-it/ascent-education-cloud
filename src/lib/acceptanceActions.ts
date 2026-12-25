import {
  nonWaivableLaunchChecks,
  readinessCheckCurrent,
  type ReadinessCheck,
} from './readiness';

// Instructions only. No evidence reference, decision or review date is generated.
export const evidencePlans: Record<string, [string, string]> = {
  assessment_annotation_and_history: [
    'Teaching',
    'Trace a submission from original file through annotation, independent moderation, released feedback and revision history.',
  ],
  awarding_body_claims_verified: [
    'Qualifications',
    'Match the award title, code, units and current specification to the issuer record. Check centre permission for the proposed site.',
  ],
  backup_restore_drill: [
    'Recovery',
    'Restore an authorised backup in isolation. Compare row counts, private files, permissions and recovery times before recording the drill.',
  ],
  cctv_security_playback: [
    'Facilities',
    'Check authorised playback, retention and restricted access at the site. Reference the test record without attaching footage.',
  ],
  centre_and_qualification_approvals: [
    'Qualifications',
    'Obtain dated centre and programme approvals for this site, delivery mode and intake. Check the approved scope and expiry.',
  ],
  ci_main_green: [
    'Release',
    'Match the exact main commit to completed build, browser, database and native runs. Retain run links and outcomes.',
  ],
  cloud_lab_lifecycle_e2e: [
    'External services',
    'Verify approved entitlement, start, isolation, timeout, cost limits and teardown. Confirm no sessions or resources remain.',
  ],
  course_materials_approved: [
    'Teaching',
    'Match the Omniqora edition and destination module. Check slide, recording and assessment rights plus independent academic approval.',
  ],
  critical_e2e_personas: [
    'Access',
    'Rehearse admission, learner, tutor, assessor, IQA and director journeys with separate accounts. Include denied actions and centre switching.',
  ],
  desktop_mobile_task_flows: [
    'Devices',
    'Complete learner submission, tutor review and staff recovery on desktop and mobile. Record device, browser, result and any lost input.',
  ],
  edge_function_authz_review: [
    'Access',
    'Review the deployed function inventory. Verify session, role and centre checks with authorised synthetic fixtures.',
  ],
  exam_controls_verified: [
    'Partnerships',
    'Match approved exam scope to the venue, invigilation plan, candidate checks, incident process and results handover.',
  ],
  full_migration_replay: [
    'Recovery',
    'Replay the complete migration chain in an isolated database. Record the starting version, final schema and verification results.',
  ],
  generated_types_current: [
    'Release',
    'Compare generated database types with the deployed schema. Record the schema version, differences and typecheck result.',
  ],
  guardian_child_isolation: [
    'Access',
    'Verify linked learner access, unrelated learner denial and revocation with synthetic guardian accounts.',
  ],
  institutional_email_e2e: [
    'External services',
    'Check authorised inbox ownership, delivery, reply matching, duplicate handling and private archive access with a controlled reference.',
  ],
  language_room_audio_e2e: [
    'Devices',
    'Check microphone consent, classroom sound, captions and recording playback. Test permission denial and fallback.',
  ],
  launch_course_packs_approved: [
    'Teaching',
    'Check lesson objectives, accessible slides, activities, quiz answers, assessment brief, rubric and independent reviewer for each planned module.',
  ],
  live_class_300_workflow: [
    'External services',
    'Obtain approved capacity evidence for 300 attendees, including join controls, attendance reconciliation, recording permissions and recovery.',
  ],
  live_payment_reconciliation: [
    'Finance',
    'Match a provider-approved payment to the invoice, ledger and receipt. Verify duplicate handling, refund and exception reconciliation.',
  ],
  load_test_3000_learners: [
    'Release',
    'Retain an authorised isolated load report for 3,000 learners with latency, errors, queue depth and recovery results.',
  ],
  marker_iqa_capacity: [
    'Staff',
    'Check verified marker qualifications, independent IQA coverage, workloads, deadlines and absence cover against the timetable.',
  ],
  migration_replay_clean: [
    'Recovery',
    'Compare a clean replay with the expected schema, grants, policies and function signatures. Resolve drift before acceptance.',
  ],
  mobile_responsive_smoke: [
    'Devices',
    'Check navigation, keyboard, touch targets and scrolling on phone and tablet. Include installed app and offline recovery.',
  ],
  monitoring_alerts_verified: [
    'Recovery',
    'Trace a controlled test alert to the correct duty owner. Record acknowledgement, escalation and resolution times.',
  ],
  nadra_approved_connection: [
    'External services',
    'Confirm contractual authority, approved data scope, consent and controlled verification results. Keep identity numbers out of tasks.',
  ],
  offline_restart_and_sync: [
    'Devices',
    'Save work offline, restart the app and reconnect. Check account separation, conflict recovery and exactly one final submission.',
  ],
  omniqora_ai_e2e: [
    'Teaching',
    'Check authorised creator access, source edition, private preview and module destination. Verify retry deduplication and reviewer restrictions.',
  ],
  partner_agreement_verification: [
    'Partnerships',
    'Check signed scope, dates, legal entity, data-sharing conditions, responsible contacts and withdrawal terms for each partner.',
  ],
  pilot_cohort_complete: [
    'Teaching',
    'Trace an authorised cohort through attendance, learning, assessment, feedback, exceptions and completion. Record unresolved issues.',
  ],
  placement_partners_verified: [
    'Partnerships',
    'Check employer KYC, agreement, safeguarding, site risk assessment, learner consent, supervision and placement log.',
  ],
  private_storage_policy_tests: [
    'Access',
    'Verify private document upload and retrieval, wrong-centre denial, revocation and signed-link expiry using synthetic files.',
  ],
  public_contact_and_course_information: [
    'Admissions',
    'Check each school enquiry route, programme claims, receipt and restricted profile access. Compare public details with approved offers.',
  ],
  publication_release_verified: [
    'Release',
    'Compare the approved main commit with deployed assets. Check the public site, protected redirects, signed-in journeys and rollback route.',
  ],
  residential_sop_verified: [
    'Facilities',
    'Check the signed site procedure, responsible staff, emergency contacts, access records and incident escalation rehearsal.',
  ],
  rls_cross_tenant_negative_tests: [
    'Access',
    'Use two isolated synthetic centres to check row and file separation for reads and writes. Retain the role matrix and results.',
  ],
  safeguarding_policies_approved: [
    'Staff',
    'Check the current signed policy, safeguarding leads, references, training dates, reporting route and escalation cover.',
  ],
  scorm_lti_content_e2e: [
    'Teaching',
    'Use an authorised test package to verify launch, resume, score return and revocation. Check learner and centre separation.',
  ],
  sponsor_liability_reconciliation: [
    'Finance',
    'Compare the approved funding split to learner and sponsor balances, receipts, refunds and remaining liability.',
  ],
  student_lifecycle_e2e: [
    'Teaching',
    'Trace enquiry, admission, enrolment, class access, submission, marking, progress and completion. Check withdrawal and access removal.',
  ],
  teams_classroom_smoke_test: [
    'External services',
    'Confirm the authorised tenant and organiser. Verify join restrictions, attendance, recording consent, playback access and expiry.',
  ],
  tenant_role_isolation: [
    'Access',
    'Confirm centre membership, MFA, role switching and removal. Check that the previous centre’s records disappear after switching.',
  ],
};
export function acceptanceQueue(checks: ReadinessCheck[], now: number) {
  return checks
    .map((c) => {
      const plan = Object.hasOwn(evidencePlans, c.check_key)
        ? evidencePlans[c.check_key]
        : undefined;
      const [area, instruction] = plan ?? [
        'Other',
        'Review the registered requirement with the responsible centre lead.',
      ];
      const title = plan
        ? c.check_key.replaceAll('_', ' ')
        : 'Other registered check';
      return {
        id: c.id,
        area,
        title,
        instruction,
        mandatory: nonWaivableLaunchChecks.includes(c.check_key),
        current: readinessCheckCurrent(c, now),
        draft: plan
          ? {
              title: 'Evidence · ' + title,
              detail:
                instruction +
                ' Record a dated reference in the restricted launch review. Keep personal data out of this task. Task completion does not approve the check.',
            }
          : null,
      };
    })
    .sort(
      (a, b) =>
        Number(a.current) - Number(b.current) ||
        Number(b.mandatory) - Number(a.mandatory) ||
        a.title.localeCompare(b.title),
    );
}
