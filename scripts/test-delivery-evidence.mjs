import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const db = new PGlite();
const user = randomUUID(),
  a = randomUUID(),
  b = randomUUID();
const schools = [
  'finance',
  'aviation',
  'hospitality',
  'travel',
  'beauty',
  'health',
  'business',
  'technology',
  'languages',
  'tuition',
  'construction',
  'creative',
];
const migration = readFileSync('scripts/review/delivery-evidence.sql', 'utf8');
await db.exec(`
create role anon;create role service_role;create role authenticated;
create schema auth;create schema unipathway_identity;
create schema tutor_intake;create schema unipathway_messages;create schema uni_archive;create schema oq_inbox;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
create function unipathway_identity.session_approved() returns boolean language sql as $$ select current_setting('test.verified')='yes' $$;
create function public.get_user_tenant_id(uuid) returns uuid language sql as $$ select current_setting('test.tenant')::uuid $$;
create table tenants(id uuid primary key,slug text,status text);
create table user_roles(tenant_id uuid,user_id uuid,role text);
insert into tenants values ('${a}','unipathway','active'),('${b}','jhelum','onboarding');
insert into user_roles values ('${a}','${user}','centre_director');
set test.actor='${user}';set test.tenant='${a}';set test.verified='yes';
create table tutor_intake.applications(tenant uuid,state text);
create table uni_archive.mail(centre uuid,mailbox text);
create table unipathway_messages.intake(tenant_id uuid,channel text,payload jsonb,receipt_email_id text,team_email_id text);
create table oq_inbox.copies(target uuid,draft_id uuid);
create table programmes(id uuid primary key,tenant_id uuid,course_number text);
create table modules(id uuid primary key,tenant_id uuid,programme_id uuid,lecturer_id uuid,status text);
create table uni_course_drafts(id uuid,centre uuid,module_id uuid);
create table uni_course_creators(centre uuid,enabled boolean);
create table education_staff_credentials(tenant_id uuid,status text,verified_by uuid,verified_at timestamptz,expires_on date,evidence_reference text);
create table uni_mailboxes(tenant_id uuid,address text,enabled boolean);
create table schools(tenant_id uuid,id uuid,active boolean);
create table course_catalogue(tenant_id uuid,school_id uuid,active boolean);
create table unipathway_course_specifications(tenant_id uuid,module_id uuid,reviewed_at timestamptz);
create table unipathway_material_rights(tenant_id uuid,module_id uuid,reviewed_at timestamptz,expires_at timestamptz);
create table uni_aws_lab_worker_health(tenant_id uuid,healthy boolean,checked_at timestamptz);
create table unipathway_exam_syllabuses(tenant_id uuid,module_id uuid,authorisation_status text,authorised_at timestamptz,official_exam_registration_enabled boolean);
create table unipathway_employer_organisations(tenant_id uuid,status text,verified_at timestamptz);
create table scheduled_lectures(tenant_id uuid,module_id uuid,is_active boolean);
create table uni_teaching_review_queue(tenant_id uuid,module_id uuid,programme_id uuid);
create table unipathway_lessons(tenant_id uuid,module_id uuid,status text);
create table production_readiness_checks(tenant_id uuid,status text);
create table teams_class_templates(tenant_id uuid,active boolean);
`);
for (const table of [
  'unipathway_accreditation_cases',
  'microsoft_education_accounts',
  'uni_teams_attendance_imports',
  'unipathway_assessment_human_marks',
  'unipathway_assessment_quality_decisions',
  'unipathway_guardian_result_consents',
  'tuition_progress_snapshots',
  'unipathway_employer_opportunities',
  'corporate_course_offers',
  'corporate_seat_allocations',
  'unipathway_foundation_scholarship_cases',
  'uni_franchise_document_reviews',
])
  await db.exec(
    'create table ' +
      table +
      '(tenant_id uuid);insert into ' +
      table +
      " values ('" +
      b +
      "')",
  );
for (const table of ['unipathway_curriculum_reviews', 'unipathway_placements'])
  await db.exec('create table ' + table + '(tenant_id uuid,programme_id uuid)');
for (const table of ['unipathway_assessment_briefs', 'attendance_records'])
  await db.exec('create table ' + table + '(tenant_id uuid,module_id uuid)');
for (const t of [a, b])
  for (const school of schools) {
    const p = randomUUID(),
      m = randomUUID(),
      d = randomUUID();
    await db.exec(`insert into programmes values ('${p}','${t}','UP-SCH-${school.toUpperCase()}');
 insert into modules values ('${m}','${t}','${p}',null,'active');
 insert into unipathway_lessons values ('${b}','${m}','published'),('${t}','${m}','draft');
 insert into uni_teaching_review_queue values ('${t}','${m}','${p}');
 insert into uni_course_drafts values ('${d}','${t}','${m}');
 insert into oq_inbox.copies values ('${m}','${d}');
 insert into attendance_records values ('${t}','${m}');
 insert into unipathway_assessment_briefs values ('${t}','${m}');
 insert into unipathway_material_rights values ('${t}','${m}',now(),now()-interval '1 day');`);
  }
await db.exec(`insert into tutor_intake.applications values ('${b}','New');
 insert into unipathway_messages.intake values ('${a}','admissions','{"study_profile":{"name":"never return this"}}','mail',null);
 insert into education_staff_credentials values ('${a}','reviewed','${user}',now(),current_date-1,'x');
 insert into uni_aws_lab_worker_health values ('${a}',true,now()-interval '1 hour');
`);
await db.exec(migration);
const read = async (role = 'authenticated') => {
  await db.exec('set role ' + role);
  try {
    return (await db.query('select public.uni_delivery_evidence() as result'))
      .rows[0].result;
  } finally {
    await db.exec('reset role');
  }
};
for (const role of ['anon', 'service_role'])
  await assert.rejects(() => read(role), /permission denied/);
const report = await read();
assert.equal(report.tenant, a);
assert.equal(report.programmes.length, 12);
assert.equal(report.totals.enquiries, 1);
for (const k of [
  'credentials',
  'applicants',
  'receipts',
  'lab_health',
  'marks',
  'seats',
  'fund',
  'franchise',
  'moderation',
  'guardian',
  'imports',
  'opportunities',
])
  assert.equal(report.totals[k], 0);
assert.ok(!JSON.stringify(report).includes('never return'));
for (const row of report.programmes) {
  for (const k of [
    'active',
    'modules',
    'briefs',
    'registers',
    'drafts',
    'copies',
    'proposals',
  ])
    assert.equal(row[k], 1);
  for (const k of ['rights', 'published', 'staffed', 'timetabled'])
    assert.equal(row[k], 0);
}
await db.exec("set test.verified='no'");
await assert.rejects(read, /Verified session/);
await db.exec("set test.verified='yes';set test.tenant='" + b + "'");
await assert.rejects(read, /Director access/);
await db.exec("update user_roles set tenant_id='" + b + "',role='lecturer'");
await assert.rejects(read, /Director access/);
await db.exec("update user_roles set role='centre_director'");
const other = await read();
assert.equal(other.totals.applicants, 1);
assert.equal(other.totals.enquiries, 0);
assert.ok(other.programmes.every((p) => p.published === 1));
await db.exec("update tenants set status='suspended'");
await assert.rejects(read, /Director access/);
await db.close();
console.log(
  'Verified 12 schools across two centres, role and session changes, receipts, evidence expiry and isolation.',
);
