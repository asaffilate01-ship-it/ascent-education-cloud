import { z } from 'zod';
import { JHELUM_CENTRE } from '@/lib/jhelumCentreOperations';
import { savedTeachingPlanForPakistanDate } from '@/lib/teachingPlan';
import { intakeCoverage, type Assignment, type Slot } from './intakeCoverage';
import { batch, type Proposal } from './intakeReview';

export const rooms = JHELUM_CENTRE.rooms;
export const days = Array.from(
  { length: 27 },
  (_, i) => '2027-01-' + String(i + 4).padStart(2, '0'),
).filter((d) => new Date(d).getUTCDay() !== 0);
export const weeks = [0, 6, 12, 18].map((i) => days.slice(i, i + 6));
const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const time = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const endTime = (start: string) => time(minute(start) + 90);
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const day = z.string().refine((d) => days.includes(d));
const id = z.string().trim().min(1);
const windowSchema = z
  .object({ tutor: id, date: day, start: clock, end: clock, limit: z.number().int().min(2).max(78) })
  .refine((w) => w.start >= '08:00' && w.end <= '21:00' && w.end > w.start);
const evidenceSchema = z.object({
  tenant: id,
  batch: z.literal(batch),
  version: z.number().int().nonnegative(),
  source: id,
  modules: z.array(
    z.object({
      module: id,
      programme: id,
      linked: id.nullable(),
      spec: z.boolean(),
      rights: z.boolean(),
      curriculum: z.boolean(),
      decision: z.boolean(),
      eventAt: id.nullable(),
      eligible: z.array(id),
    }),
  ),
  staff: z.array(
    z.object({
      id,
      name: id,
      validUntil: z
        .string()
        .regex(/^\d{4}-\d\d-\d\d$/)
        .nullable(),
    }),
  ),
  windows: z.array(windowSchema),
  commitments: z.array(
    z.object({
      tenant_id: id,
      id,
      module_id: id,
      lecturer_id: id.nullable(),
      room: z.string().nullable(),
      date: z.string().regex(/^2027-01-(0[4-9]|[12]\d|3[01])$/),
      start_time: clock,
      end_time: z.union([clock, z.literal('24:00')]),
    }),
  ),
  decisions: z.array(
    z.object({
      module: id,
      type: z.enum(['Programme', 'Specification', 'Tutor eligibility']),
      reference: id,
      actor: id,
      at: id,
      status: id,
    }),
  ),
  history: z.array(
    z.object({
      module: id,
      kind: z.enum(['move', 'availability', 'withdraw', 'academic', 'rehearsal']),
      at: id,
      actor: id,
      reason: id,
      detail: id,
      revision: z.number().int().positive(),
      request: id,
      current: z.boolean(),
    }),
  ),
});
export type Evidence = z.infer<typeof evidenceSchema>;
export type Plan = {
  tenant: string;
  rows: Proposal[];
  units: Assignment[];
  slots: Slot[];
  evidence?: Evidence;
};
export function verifyEvidence(raw: unknown, plan: Plan) {
  const e = evidenceSchema.parse(raw);
  const unique = (ids: string[]) => new Set(ids).size === ids.length;
  if (
    e.tenant !== plan.tenant ||
    !unique(e.modules.map((m) => m.module)) ||
    !unique(e.staff.map((s) => s.id)) ||
    e.modules.length !== plan.rows.length ||
    !e.modules.every(
      (m) =>
        plan.rows.some(
          (p) => p.tenant_id === e.tenant && p.module_id === m.module && p.programme_id === m.programme,
        ) &&
        plan.units.some(
          (u) => u.tenant_id === e.tenant && u.id === m.module && u.lecturer_id === m.linked,
        ) &&
        m.eligible.every((x) => e.staff.some((t) => t.id === x)),
    ) ||
    !e.windows.every((w) => e.staff.some((t) => t.id === w.tutor)) ||
    !unique(e.windows.map((w) => w.tutor + '|' + w.date)) ||
    !e.commitments.every((s) => s.tenant_id === e.tenant && s.start_time < s.end_time) ||
    !unique(e.commitments.map((s) => s.id)) ||
    !e.decisions.every(
      (d) => e.modules.some((m) => m.module === d.module) && Number.isFinite(Date.parse(d.at)),
    ) ||
    !e.history.every(
      (h) =>
        e.modules.some((m) => m.module === h.module) &&
        h.revision <= e.version &&
        Number.isFinite(Date.parse(h.at)),
    )
  )
    throw Error('Unverified centre evidence');
  return e;
}
export type Change = { date: string; start: string; room: string };
export function changeOf(p: Proposal): Change {
  return { date: p.proposed_on, start: p.start_time.slice(0, 5), room: p.room };
}
export function describe(c: Change) {
  return c.date + ' · ' + c.start + '–' + endTime(c.start) + ' · ' + c.room;
}
export function slotFor(row: Proposal, c: Change) {
  const room = rooms.find((r) => r.code === c.room);
  if (
    !day.safeParse(c.date).success ||
    !clock.safeParse(c.start).success ||
    c.start < '08:00' ||
    c.start > '19:30' ||
    !room ||
    room.capacity < row.capacity
  )
    return null;
  return {
    ...row,
    room: room.code,
    capacity: room.capacity,
    proposed_on: c.date,
    start_time: c.start,
    end_time: endTime(c.start),
  };
}
function onDay(plan: Plan, d: string) {
  const weekly = savedTeachingPlanForPakistanDate(plan.slots, new Date(d + 'T12:00:00+05:00'));
  return [...weekly, ...(plan.evidence?.commitments.filter((s) => s.date === d) ?? [])];
}
export function occupancy(
  plan: Plan,
  p: Proposal,
  tutor = plan.units.find((u) => u.id === p.module_id)?.lecturer_id,
) {
  const others = plan.rows
    .filter((r) => r.module_id !== p.module_id && r.proposed_on === p.proposed_on)
    .map((r) => ({
      ...r,
      lecturer_id: plan.units.find((u) => u.id === r.module_id)?.lecturer_id,
      programme: r.programme_id,
    }));
  const reasons = new Set<string>();
  for (const o of [...others, ...onDay(plan, p.proposed_on)]) {
    if (minute(o.start_time) >= minute(p.end_time) || minute(p.start_time) >= minute(o.end_time))
      continue;
    if (o.room?.trim().toUpperCase() === p.room) reasons.add('Room');
    if (tutor && o.lecturer_id === tutor) reasons.add('Tutor');
    if (o.module_id === p.module_id) reasons.add('Module');
    if ('programme' in o && o.programme === p.programme_id) reasons.add('Programme');
  }
  return [...reasons];
}
export function preview(plan: Plan, original: Proposal, c: Change) {
  const p = slotFor(original, c);
  if (!p)
    return {
      proposal: null,
      reasons: [
        'Choose a valid January teaching day, 90 minutes between 08:00 and 21:00 and enough seats.',
      ],
    };
  const reasons = occupancy(plan, p);
  return { proposal: p, reasons };
}
export function alternatives(plan: Plan, original: Proposal, c: Change) {
  const result: Change[] = [];
  const options = rooms
    .filter((r) => r.capacity >= original.capacity)
    .sort((a, b) => a.capacity - b.capacity);
  if (!days.includes(c.date) || !clock.safeParse(c.start).success) return result;
  const starts = [
    ...new Set([c.start, ...Array.from({ length: 24 }, (_, i) => time(480 + i * 30))]),
  ].sort((a, b) => Math.abs(minute(a) - minute(c.start)) - Math.abs(minute(b) - minute(c.start)));
  for (const start of starts)
    for (const room of options) {
      const option = { ...c, start, room: room.code };
      if (start === c.start && room.code === c.room) continue;
      const { proposal, reasons } = preview(plan, original, option);
      if (proposal && !reasons.length) result.push(option);
      if (result.length === 3) return result;
    }
  return result;
}
export function tutorLoad(plan: Plan, p: Proposal, tutor: string) {
  const week = weeks.find((w) => w.includes(p.proposed_on))!;
  const sunday = '2027-01-' + String(Number(week[5].slice(-2)) + 1).padStart(2, '0');
  const booked = [...week, sunday].flatMap((d) => onDay(plan, d)).filter((s) => s.lecturer_id === tutor);
  const others = plan.rows.filter(
    (r) =>
      r.module_id !== p.module_id &&
      week.includes(r.proposed_on) &&
      plan.units.some((u) => u.id === r.module_id && u.lecturer_id === tutor),
  );
  const minutes =
    [...others, ...booked].reduce((total, s) => total + minute(s.end_time) - minute(s.start_time), 0) +
    90;
  const windows = plan.evidence?.windows.filter((w) => w.tutor === tutor && week.includes(w.date)) ?? [];
  const available = windows.some(
    (w) =>
      w.date === p.proposed_on && w.start <= p.start_time.slice(0, 5) && w.end >= p.end_time.slice(0, 5),
  );
  const limit = windows.length ? Math.min(...windows.map((w) => w.limit)) : null;
  return { hours: minutes / 60, limit, available };
}
export function candidatesFor(plan: Plan, p: Proposal) {
  const e = plan.evidence,
    m = e?.modules.find((r) => r.module === p.module_id);
  if (!e || !m || p.programme_code.startsWith('UP-SCH-')) return [];
  return e.staff
    .filter((t) => m.eligible.includes(t.id) && t.validUntil && t.validUntil >= p.proposed_on)
    .map((t) => ({ ...t, ...tutorLoad(plan, p, t.id) }))
    .filter(
      (t) => t.available && t.limit !== null && t.hours <= t.limit && !occupancy(plan, p, t.id).length,
    )
    .sort((a, b) => a.hours - b.hours || a.name.localeCompare(b.name));
}
export function lessonChecks(row: Proposal) {
  const labels = row.lesson_sections.map((s) => s.label);
  const minutes = labels.reduce((sum, label) => sum + Number(label.match(/(\d+)\s*min/i)?.[1] ?? 0), 0);
  const missing = [];
  if (minutes !== 90) missing.push('90-minute breakdown');
  if (!labels.some((l) => /applied workshop|independent case|practice|exercise/i.test(l)))
    missing.push('practice');
  if (!labels.some((l) => /tutor key|tutor solution|marking guide/i.test(l)))
    missing.push('tutor guidance');
  if (!labels.some((l) => /exit ticket|exit check/i.test(l))) missing.push('exit check');
  return { minutes, missing };
}
export function createPlan(tenant: string, rows: Proposal[], units: Assignment[], slots: Slot[]): Plan {
  intakeCoverage(tenant, rows, units, [], slots);
  if (
    rows.some(
      (r) =>
        r.batch !== batch ||
        !slotFor(r, changeOf(r)) ||
        endTime(r.start_time) !== r.end_time.slice(0, 5),
    )
  )
    throw Error('Invalid January plan');
  return { tenant, rows, units, slots };
}
