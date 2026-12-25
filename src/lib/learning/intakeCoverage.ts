import {savedTeachingPlanForPakistanDate,teachingHours} from '@/lib/teachingPlan';
import type {Proposal,Unit} from './intakeReview';

export type PlanningProposal = Pick<Proposal, 'tenant_id' | 'programme_id' | 'module_id' |
 'programme_code' | 'room' | 'proposed_on' | 'start_time' | 'end_time'>;
type Identity={id:string;tenant_id:string};
export type Assignment=Pick<Unit,'id'|'tenant_id'|'programme_id'> & {lecturer_id:string|null};
export type Lesson=Identity & {module_id:string;status:string};
export type Slot=Identity & Pick<Proposal,'module_id'|'start_time'|'end_time'> & {
 lecturer_id:string|null;room:string|null;day_of_week:number;effective_from:string;
 effective_until:string|null;is_active:boolean;
};
export type Coverage={published:number;assigned:boolean;privateOutline:boolean;
 conflicts:number;roomConflicts:number;tutorConflicts:number;moduleConflicts:number};
export type CoverageFilter='all'|'content'|'staff'|'overlap'|'room'|'tutor'|'module'|'private';
export function needsReview(row:Coverage,filter:CoverageFilter) {
 return filter==='all'||(filter==='content'&&!row.published)||(filter==='staff'&&!row.assigned)
  ||(filter==='overlap'&&row.conflicts>0)||(filter==='room'&&row.roomConflicts>0)
  ||(filter==='tutor'&&row.tutorConflicts>0)||(filter==='module'&&row.moduleConflicts>0)
  ||(filter==='private'&&row.privateOutline);
}

function ensure(valid:unknown):asserts valid {
 if(!valid)throw Error('Cannot verify planning records');
}
function unique(rows:Identity[],tenant:string){
 ensure(new Set(rows.map(r=>r.id)).size===rows.length&&rows.every(r=>r.id&&r.tenant_id===tenant));
}
const clock=(time:string)=>time.slice(0,5);
const overlaps=(a:PlanningProposal,b:Pick<Slot,'start_time'|'end_time'>)=>
 clock(a.start_time)<clock(b.end_time)&&clock(b.start_time)<clock(a.end_time);
const date=(v:string)=>/^\d{4}-\d\d-\d\d$/.test(v)&&new Date(v).toISOString().slice(0,10)===v;

// Check the entire visible centre queue before narrowing by school or date.
export function intakeCoverage(tenant:string,proposals:PlanningProposal[],units:Assignment[],lessons:Lesson[],slots:Slot[]){
 ensure(tenant&&units.length===proposals.length);
 unique(units,tenant);unique(lessons,tenant);unique(slots,tenant);
 const tutors=new Map<string,string|null>();
 for(const p of proposals){
  const unit=units.find(m=>m.id===p.module_id);
  ensure(p.tenant_id===tenant&&unit&&unit.programme_id===p.programme_id&&!tutors.has(p.module_id));
  ensure(unit.lecturer_id===null||typeof unit.lecturer_id==='string'&&unit.lecturer_id.trim());
  tutors.set(unit.id,unit.lecturer_id);
 }
 for(const lesson of lessons)ensure(tutors.has(lesson.module_id)&&lesson.status==='published');
 for(const s of slots)ensure(s.is_active===true&&s.module_id&&Number.isInteger(s.day_of_week)&&s.day_of_week>=1&&s.day_of_week<=7
  &&date(s.effective_from)&&(s.effective_until===null||date(s.effective_until)&&s.effective_until>=s.effective_from)
  &&teachingHours([s])>0&&(s.room===null||typeof s.room==='string')&&(s.lecturer_id===null||typeof s.lecturer_id==='string'));
 const results=new Map<string,Coverage>();
 for(const row of proposals){
  const tutor=tutors.get(row.module_id);
  const room=row.room.trim().toUpperCase();
  const counts={conflicts:0,roomConflicts:0,tutorConflicts:0,moduleConflicts:0};
  function check(other:Pick<Slot,'module_id'|'room'|'start_time'|'end_time'>,otherTutor:string|null|undefined){
   if(!overlaps(row,other))return;
   const sameRoom=room!==''&&room===other.room?.trim().toUpperCase();
   const sameTutor=!!tutor&&tutor===otherTutor;
   const sameModule=row.module_id===other.module_id;
   // One session may explain several warnings, but contributes only once to the total.
   if(sameRoom||sameTutor||sameModule)counts.conflicts++;
   if(sameRoom)counts.roomConflicts++;
   if(sameTutor)counts.tutorConflicts++;
   if(sameModule)counts.moduleConflicts++;
  }
  for(const p of proposals){
   if(p.module_id!==row.module_id&&p.proposed_on===row.proposed_on)check(p,tutors.get(p.module_id));
  }
  const active=savedTeachingPlanForPakistanDate(slots,new Date(row.proposed_on+'T12:00:00+05:00'));
  for(const slot of active)check(slot,slot.lecturer_id);
  results.set(row.module_id,{published:lessons.filter(l=>l.module_id===row.module_id).length,assigned:!!tutor,
   privateOutline:row.programme_code.startsWith('UP-SCH-'),...counts});
 }
 return results;
}
