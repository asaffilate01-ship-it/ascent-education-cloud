import { expect, it } from 'vitest';
import {
  lessonChecks,
  alternatives,
  changeOf,
  createPlan,
  days,
  weeks,
  preview,
  occupancy,
  candidatesFor,
  tutorLoad,
  verifyEvidence,
  type Evidence,
} from '@/lib/learning/januaryPlanner';
import { batch } from '@/lib/learning/intakeReview';
const row = {
  module_id: 'm',
  programme_id: 'p',
  tenant_id: 'c',
  module_code: 'ACC301',
  module_title: 'Accounting',
  programme_code: 'UP-L3-ACC',
  room: 'ROOM10A',
  capacity: 10,
  proposed_on: '2027-01-04',
  start_time: '09:00',
  end_time: '10:30',
  lesson_sections: [],
  batch,
};
const unit = { tenant_id: 'c', programme_id: 'p', id: 'm', lecturer_id: null };
const other = {
  ...row,
  module_id: 'n',
  programme_id: 'q',
  room: 'ROOM10B',
  programme_code: 'UP-L4-BUS',
};
const plan = createPlan(
  'c',
  [row, other],
  [unit, { ...unit, id: 'n', programme_id: 'q', lecturer_id: 't' }],
  [],
);
const e: Evidence = {
  tenant: 'c',
  batch,
  source: 's',
  version: 0,
  history: [],
  decisions: [],
  commitments: [],
  staff: [{ id: 't', name: 'Synthetic', validUntil: '2027-01-04' }],
  windows: [{ tutor: 't', date: '2027-01-04', start: '08:00', end: '17:00', limit: 12 }],
  modules: plan.units.map((u) => ({
    module: u.id,
    programme: u.programme_id,
    linked: u.lecturer_id,
    spec: false,
    rights: false,
    curriculum: false,
    decision: false,
    eventAt: null,
    eligible: ['t'],
  })),
};
const next = { ...row, start_time: '10:30', end_time: '12:00' };
it('has four local weeks without Sunday and preserves duration and room capacity', () => {
  expect(weeks.flat()).toEqual(days);
  expect(days.length).toBe(24);
  expect(preview(plan, row, { ...changeOf(row), start: '19:30' }).proposal?.end_time).toBe('21:00');
  for (const edit of [
    { date: '2027-01-10' },
    { date: '2027-01-31' },
    { date: '2027-02-01' },
    { start: '07:59' },
    { start: '19:31' },
    { start: 'bad' },
    { room: 'HALL' },
  ])
    expect(preview(plan, row, { ...changeOf(row), ...edit }).proposal).toBeNull();
  expect(preview(plan, { ...row, capacity: 20 }, changeOf(row)).proposal).toBeNull();
});
it('detects hidden-school collisions and proposes only suitable rooms and times', () => {
  const edit = { ...changeOf(row), room: 'ROOM10B' };
  expect(preview(plan, row, edit).reasons).toEqual(['Room']);
  const options = alternatives(plan, row, edit);
  expect(options.length).toBe(3);
  for (const c of options) expect(preview(plan, row, c).reasons).toEqual([]);
  expect(occupancy(plan, { ...row, programme_id: other.programme_id })).toContain('Programme');
  expect(row.room).toBe('ROOM10A');
});
it('counts recurring slots and dated teaching commitments without treating adjacent hours as clashes', () => {
  const s = {
    id: 's',
    tenant_id: 'c',
    module_id: 'z',
    is_active: true,
    day_of_week: 1,
    effective_from: '2027-01-04',
    effective_until: '2027-01-04',
    lecturer_id: 't',
    room: ' ROOM10a ',
    start_time: '12:00',
    end_time: '14:00',
  };
  const active = {
    ...plan,
    slots: [s],
    evidence: {
      ...e,
      commitments: [{ ...s, id: 'one', date: '2027-01-05', start_time: '09:00', end_time: '10:00' }],
    },
  };
  expect(tutorLoad(active, next, 't')).toEqual({ hours: 6, available: true, limit: 12 });
  expect(occupancy(active, next)).toEqual([]);
  expect(occupancy(active, { ...next, start_time: '11:59', end_time: '13:29' })).toContain('Room');
  expect(occupancy(active, { ...row, proposed_on: '2027-01-05' })).toContain('Room');
  expect(occupancy(active, { ...row, proposed_on: '2027-01-11' })).toEqual([]);
});
it('filters unverified, expired, busy, unavailable, private and over-limit candidates', () => {
  const p = { ...plan, evidence: verifyEvidence(e, plan) };
  expect(candidatesFor(p, next).map((t) => t.id)).toEqual(['t']);
  expect(candidatesFor(p, row)).toEqual([]);
  expect(candidatesFor(p, { ...next, programme_code: 'UP-SCH-TECH' })).toEqual([]);
  for (const patch of [
    { windows: [] },
    { windows: [{ ...e.windows[0], end: '11:59' }] },
    { staff: [{ ...e.staff[0], validUntil: null }] },
    { staff: [{ ...e.staff[0], validUntil: '2027-01-03' }] },
    { windows: [{ ...e.windows[0], limit: 2 }] },
    { modules: e.modules.map((m) => ({ ...m, eligible: [] })) },
  ])
    expect(candidatesFor({ ...p, evidence: { ...e, ...patch } }, next)).toEqual([]);
});
it('withholds evidence on foreign, stale, duplicate or incomplete responses', () => {
  for (const patch of [
    { tenant: 'x' },
    { batch: 'old' },
    { modules: [] },
    { staff: [] },
    { modules: [e.modules[0], e.modules[0]] },
    { windows: [e.windows[0], e.windows[0]] },
    { modules: e.modules.map((m) => ({ ...m, linked: 'unknown' })) },
    {
      commitments: [
        {
          id: 'a',
          module_id: 'b',
          tenant_id: 'other',
          lecturer_id: null,
          room: 'MAIN20',
          date: '2027-01-04',
          start_time: '09:00',
          end_time: '10:30',
        },
      ],
    },
  ])
    expect(() => verifyEvidence({ ...e, ...patch }, plan)).toThrow();
  expect(() => createPlan('foreign', [row], [unit], [])).toThrow();
});

it('distinguishes a structurally complete lesson from academic sign-off', () => {
  const lesson_sections = [
    'Start · 10 min',
    'Explain · 20 min',
    'Applied workshop · 35 min',
    'Tutor solution · 15 min',
    'Exit ticket · 10 min',
  ].map((label) => ({ label, text: 'Synthetic activity' }));
  expect(lessonChecks({ ...row, lesson_sections })).toEqual({ minutes: 90, missing: [] });
  expect(lessonChecks({ ...row, lesson_sections: lesson_sections.slice(0, 3) }).missing).toContain(
    'tutor guidance',
  );
});
