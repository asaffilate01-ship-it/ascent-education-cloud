import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const db = new PGlite();
const [a, b, actor, tutor, m, foreign, p] = Array.from({ length: 7 }, () => randomUUID());
try {
  await db.exec(`
create role authenticated; create role anon; create role service_role;
create schema auth; create schema unipathway_school_drafts; create schema unipathway_module_allocation;
create function auth.uid() returns uuid language sql as $$select '${actor}'::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('aal',current_setting('test.aal'))$$;
create function get_user_tenant_id(uuid) returns uuid language sql as $$select '${a}'::uuid$$;
create function unipathway_institutional_access() returns boolean language sql as $$select current_setting('test.access')='yes'$$;
create function unipathway_school_drafts.can_read(uuid) returns boolean language sql as $$select true$$;
create function unipathway_school_drafts.review_queue_matches(uuid,uuid,uuid,text,text,text) returns boolean language sql as $$select true$$;
create function unipathway_module_allocation.current_review(uuid,uuid,uuid) returns jsonb language sql as $$select '{}'::jsonb$$;
create table tenants(id uuid,slug text,status text);
create table user_roles(tenant_id uuid,user_id uuid,role text);
create table profiles(tenant_id uuid,user_id uuid,full_name text);
create table modules(tenant_id uuid,id uuid,programme_id uuid,lecturer_id uuid,status text,updated_at timestamptz);
create table uni_teaching_review_queue(tenant_id uuid,module_id uuid,programme_id uuid,programme_code text,module_code text,module_title text,batch text,proposed_on date,start_time time,end_time time,room text,capacity integer);
create table education_staff_credentials(tenant_id uuid,staff_id uuid,status text,verified_by uuid,verified_at timestamptz,evidence_reference text,issued_on date,expires_on date);
create table unipathway_material_rights(tenant_id uuid,module_id uuid,reviewed_at timestamptz,expires_at timestamptz,review_status text,reviewed_by uuid,specification_id uuid,evidence_reference text);
create table unipathway_course_specifications(id uuid,tenant_id uuid,module_id uuid,review_status text,reviewed_by uuid,reviewed_at timestamptz);
create table unipathway_curriculum_reviews(tenant_id uuid,programme_id uuid,id uuid,updated_at timestamptz,review_status text,approved_at timestamptz,approved_by uuid);
create table module_staff_eligibility(tenant_id uuid,module_id uuid,user_id uuid,approved_at timestamptz,approved_by uuid,active boolean,id uuid default gen_random_uuid());
create table onboarding_teaching_reviews(tenant_id uuid,lecturer_id uuid,id uuid);
create table teaching_assignments(tenant_id uuid,id uuid,module_id uuid,lecturer_id uuid,room_or_link text,starts_at timestamptz,ends_at timestamptz,status text);
insert into tenants values ('${a}','jhelum','onboarding'),('${b}','unipathway','active');
insert into user_roles values('${a}','${actor}','centre_director'),('${a}','${tutor}','lecturer'),('${b}','${foreign}','lecturer');
insert into profiles values ('${a}','${tutor}','Synthetic lecturer'),('${b}','${foreign}','Other centre');
insert into modules values ('${a}','${m}','${p}',null,'active',now()),('${b}','${foreign}','${p}',null,'active',now());
insert into uni_teaching_review_queue select tenant_id,id,programme_id,'UP-L3-ACC','ACC301','Synthetic','jan-2027-v1','2027-01-04','09:00','10:30','MAIN20',20 from modules;
insert into module_staff_eligibility values ('${a}','${m}','${tutor}',now(),'${actor}',true);
insert into education_staff_credentials values ('${a}','${tutor}','reviewed','${actor}',now(),'review',current_date,'2027-01-28');
insert into onboarding_teaching_reviews values ('${a}','${tutor}',gen_random_uuid());
insert into teaching_assignments values ('${a}',gen_random_uuid(),'${m}','${tutor}','private-link','2027-01-04 09:00+05','2027-01-04 10:30+05','proposed');
set test.aal='aal2'; set test.access='yes';
`);
  await db.exec(readFileSync('scripts/review/january-planning.sql', 'utf8'));
  const state = async (event = null, scope = a) =>
    (
      await db.query('select public.uni_january_plan($1,$2) as v', [
        scope,
        event ? JSON.stringify(event) : null,
      ])
    ).rows[0].v;
  const operational = async () =>
    JSON.stringify(
      (
        await db.query(
          'select * from modules cross join uni_teaching_review_queue cross join teaching_assignments',
        )
      ).rows,
    );
  const before = await operational();
  await db.exec('set role authenticated');
  await assert.rejects(state(null, b), /director required/);
  await assert.rejects(db.query('select * from uni_january_planning.entries'), /permission denied/);
  await db.exec("set test.aal='aal1'");
  await assert.rejects(state(), /director required/);
  await db.exec("set test.aal='aal2';set test.access='no'");
  await assert.rejects(state(), /director required/);
  await db.exec("set test.access='yes'");
  const s = await state();
  assert.equal(s.decisions[0].type, 'Tutor eligibility');
  assert.equal(s.version, 0);
  assert.equal(s.modules.length, 1);
  assert.deepEqual(s.modules[0].eligible, [tutor]);
  assert.equal(s.staff.length, 1);
  assert.equal(s.commitments[0].room, null);
  assert.equal(s.commitments[0].start_time, '09:00');
  assert(!JSON.stringify(s).includes(foreign));
  assert.equal(s.modules[0].rights, false);
  await db.exec(`reset role;
    insert into unipathway_course_specifications values ('${p}','${a}','${m}','reviewed','${actor}',now());
    insert into unipathway_material_rights values ('${a}','${m}',now(),null,'withdrawn','${actor}','${p}','fixture');
    set role authenticated`);
  assert.equal((await state()).modules[0].rights, false);
  await db.exec(
    "reset role; update unipathway_material_rights set review_status='approved',expires_at='2027-01-10'; set role authenticated",
  );
  assert.equal((await state()).modules[0].rights, false);
  await db.exec(
    'reset role; update unipathway_material_rights set expires_at=null; set role authenticated',
  );
  assert.equal((await state()).modules[0].rights, true);
  await db.exec(
    "reset role; update unipathway_course_specifications set review_status='withdrawn'; set role authenticated",
  );
  assert.equal((await state()).modules[0].rights, false);
  const move = {
    version: 0,
    source: s.source,
    kind: 'move',
    module: m,
    date: '2027-01-05',
    start: '11:00',
    room: 'MAIN20',
    request: randomUUID(),
    reason: 'Room review',
  };
  for (const patch of [
    { room: null },
    { room: undefined },
    { reason: { nested: 'text' } },
    { tutor },
    { room: 'ROOM10A' },
    { date: '2027-01-10' },
    { start: '20:00' },
    { kind: 'approve' },
    { module: foreign },
    { source: 'old' },
    { kind: 'availability', tutor: foreign, end: '14:00', limit: 10 },
  ]) {
    await assert.rejects(state({ ...move, ...patch }));
  }
  assert.equal((await state(move)).version, 1);
  assert.equal((await state(move)).version, 1);
  await assert.rejects(state({ ...move, reason: 'Changed request' }), /already used/);
  await assert.rejects(state({ ...move, request: randomUUID() }), /Refresh/);
  const common = { module: m, source: s.source, reason: 'Evidence reference' };
  const availability = {
    ...common,
    version: 1,
    tutor,
    kind: 'availability',
    date: '2027-01-05',
    start: '10:00',
    end: '17:00',
    limit: 20,
    request: randomUUID(),
  };
  assert.equal((await state(availability)).windows.length, 1);
  assert.equal(
    (
      await state({
        ...common,
        tutor,
        date: availability.date,
        version: 2,
        kind: 'withdraw',
        request: randomUUID(),
      })
    ).windows.length,
    0,
  );
  await assert.rejects(
    state({ ...common, kind: 'academic', version: 3, request: randomUUID(), result: 'Approved' }),
  );
  await state({
    ...common,
    kind: 'academic',
    version: 3,
    request: randomUUID(),
    result: 'Changes requested',
  });
  assert.equal(
    (await state({ ...common, kind: 'rehearsal', version: 4, request: randomUUID(), result: 'Hybrid' }))
      .history.length,
    5,
  );
  await db.exec('reset role');
  assert.equal(await operational(), before);
  await db.exec(
    "update user_roles set role='programme_leader' where role='centre_director';set role authenticated",
  );
  await assert.rejects(state(), /director required/);
  await db.exec('reset role;set role anon');
  await assert.rejects(state(), /permission denied/);
  console.log(
    'PASS director MFA, tenant isolation, eligibility, redaction, timetable guardrails, history, retries, stale changes, withdrawals and no operational writes',
  );
} finally {
  await db.close();
}
