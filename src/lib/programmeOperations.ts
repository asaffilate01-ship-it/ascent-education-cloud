import { intakeCoverage, type Assignment, type PlanningProposal, type Slot } from './learning/intakeCoverage';
import { scheduleConflicts, type ScheduleSlot } from './scheduleConflicts';
import type { Preparation } from './programmePreparation';
import type { Evidence } from './deliveryEvidence';
import { teachingHours } from './teachingPlan';

export type PlanUnit = Assignment & { title: string; status: string | null };
export type Booking = ScheduleSlot & Slot;

function requireMatch(ok: unknown): asserts ok {
  if (!ok) throw Error('Recheck the programme and timetable');
}

// Compare the full centre before returning only the requested programme.
export function reviewPlan(report: Evidence, course: Preparation, units: PlanUnit[],
  proposed: PlanningProposal[], bookings: Booking[]) {
  const byId = new Map(units.map(m => [m.id, m]));
  const total = (field: 'modules'|'proposals'|'timetabled'|'staffed') =>
    report.programmes.reduce((sum, p) => sum + p[field], 0);
  requireMatch(report.tenant && byId.size === units.length && units.length === total('modules'));
  requireMatch(units.every(m => m.id && m.tenant_id === report.tenant && m.programme_id && m.title.trim()
    && (m.lecturer_id === null || m.lecturer_id?.trim())));
  requireMatch(proposed.length === total('proposals') && proposed.every(p =>
    byId.get(p.module_id)?.programme_id === p.programme_id &&
    (p.programme_id !== course.id || p.programme_code === course.code) &&
    /^\d{4}-\d\d-\d\d$/.test(p.proposed_on) &&
    new Date(p.proposed_on).toISOString().slice(0,10) === p.proposed_on &&
    teachingHours([p]) > 0 && p.room.trim()));
  requireMatch(bookings.every(b => byId.has(b.module_id) && b.lecturer_id?.trim()));
  const scheduled = new Set(bookings.map(b => b.module_id));
  requireMatch(scheduled.size === total('timetabled') && units.filter(m=>m.lecturer_id).length === total('staffed'));
  const selected = units.filter(m => m.programme_id === course.id);
  requireMatch(selected.length === course.modules &&
    selected.filter(m=>m.lecturer_id).length === course.staffed &&
    selected.filter(m=>scheduled.has(m.id)).length === course.timetabled &&
    proposed.filter(p=>p.programme_id === course.id).length === course.proposals);
  const coverage = intakeCoverage(report.tenant, proposed, proposed.map(p=>byId.get(p.module_id)!), [], bookings);
  const clashes = scheduleConflicts(bookings);
  return selected.map(unit => {
    const proposal = proposed.find(p=>p.module_id===unit.id);
    const times = bookings.filter(b=>b.module_id===unit.id).map(b => ({
      day: b.day_of_week, start: b.start_time, end: b.end_time, room: b.room,
      from: b.effective_from, until: b.effective_until,
      mismatch: b.lecturer_id !== unit.lecturer_id,
      reasons: [...new Set(clashes.filter(c=>c.a===b.id||c.b===b.id).flatMap(c=>c.reasons))],
    }));
    return {id:unit.id,title:unit.title,linked:!!unit.lecturer_id,status:unit.status,
      proposal, overlaps:coverage.get(unit.id)?.conflicts ?? 0, times};
  });
}

export function operationalActions(p: Preparation, t: Evidence['totals']) {
  const creator = '/director/course-content?programme='+encodeURIComponent(p.id);
  return [
    ['P0','Teaching team',t.applicants+' new applications at this centre, '+t.credentials+' reviewed credentials in date. '+(p.modules-p.staffed)+' modules without a tutor link. Check availability and credentials independently.','/office/recruitment-evidence'],
    ['P0','Academic review', (p.modules-p.specs)+' specification gaps, '+(p.modules-p.rights)+' rights gaps and '+p.curriculum+' curriculum reviews. Check decisions and expiry.','/director/specifications'],
    ['P0','Omniqora and lessons',t.creators+' enabled centre creators, '+p.copies+' private copies, '+(p.active-p.published)+' active modules without a published lesson. Verify creator access before copying.',creator],
    ['P0','Assessments',(p.modules-p.briefs)+' modules without a brief. Check marking guidance and moderation.','/director/assessment-management'],
    ['P0','Centre access',t.roles+' teaching, admissions and leadership role records at this centre. Verify named staff, MFA and authorisation.','/director/staff-access'],
    ['P1','Teams and recordings',t.accounts+' centre accounts and '+t.templates+' templates. Rehearse joining, consent, playback and attendance.','/director/microsoft-education'],
    ['P1','Classroom equipment','Test display, pen, microphone, camera and network recovery in each proposed room.','/director/classroom-devices'],
    ['P1','Admissions archive',t.mailboxes+' enabled centre mailboxes. Reconcile receipt references and check reply visibility.','/communications'],
    ['P2','Employer placements',p.placements+' placements. Check employer verification, agreements and supervision before matching students.','/director/placements'],
    ['P2','Exam registration',p.exams+' verified syllabuses with registration enabled. Verify venue and awarding body permissions.','/director/exam-plans'],
    ['P2','Cloud laboratories',t.lab_health+' recent healthy worker reports. Confirm isolation, budget and automatic shutdown.','/director/cloud-lab-operations'],
  ].map(([priority,label,detail,path])=>({priority,label,detail,path}));
}
