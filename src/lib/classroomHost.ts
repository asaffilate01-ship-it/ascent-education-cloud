import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
export const hostRoles=['lecturer','office_admin','secretary','programme_leader','centre_director'] as const;
export const checkLabels={room:'Room and seating prepared',display:'Display and touch controls checked',audio:'Microphone, speakers and headphones checked',handoff:'Tutor handoff confirmed'} as const;
export type Check=keyof typeof checkLabels;
export type Checks=Record<Check,boolean>;
export type HostState='assigned'|'ready'|'blocked'|'completed'|'withdrawn';
export const blankChecks:Checks={room:false,display:false,audio:false,handoff:false};
export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
export function validChecks(v:unknown):v is Checks{
 return !!v&&typeof v==='object'&&Object.keys(v).length===4&&Object.keys(checkLabels).every(k=>typeof (v as Record<string,unknown>)[k]==='boolean');
}
export type HostAssignment={host_id:string;revision:number;state:HostState;checks:Checks;note:string;current:boolean};
export type HostPlan={applicable:boolean;editable?:boolean;assignment:HostAssignment|null;candidates:{id:string;name:string}[]};
const states=['assigned','ready','blocked','completed','withdrawn'];
function validAssignment(v:HostAssignment){
 return v&&uuid(v.host_id)&&Number.isSafeInteger(v.revision)&&v.revision>0&&states.includes(v.state)&&validChecks(v.checks)&&typeof v.note==='string'&&typeof v.current==='boolean';
}
export function readHostPlan(value:unknown):HostPlan{
 const p=value as HostPlan;
 if(!p||typeof p.applicable!=='boolean'||p.applicable&&typeof p.editable!=='boolean'||!Array.isArray(p.candidates)||p.candidates.some(c=>!c||!uuid(c.id)||typeof c.name!=='string')||new Set(p.candidates.map(c=>c.id)).size!==p.candidates.length||p.assignment!==null&&!validAssignment(p.assignment))throw Error('Invalid host plan');
 return p;
}
export type HostTask={lesson_id:string;tenant_id:string;title:string;starts_at:string;ends_at:string;room_name:string;delivery_mode:'hybrid'|'in_class';revision:number;state:HostState;checks:Checks;note:string;current:boolean;editable:boolean};
export function readHostTasks(value:unknown,tenant:string):HostTask[]{
 if(!Array.isArray(value)||value.length>100||new Set(value.map(v=>v?.lesson_id)).size!==value.length||value.some(v=>!v||!uuid(v.lesson_id)||v.tenant_id!==tenant||typeof v.title!=='string'||typeof v.room_name!=='string'||!['hybrid','in_class'].includes(v.delivery_mode)||!Number.isSafeInteger(v.revision)||v.revision<1||!states.includes(v.state)||v.state==='withdrawn'||!validChecks(v.checks)||typeof v.note!=='string'||typeof v.current!=='boolean'||typeof v.editable!=='boolean'||parseZonedAcademicTimestamp(v.starts_at)===null||parseZonedAcademicTimestamp(v.ends_at)===null||Date.parse(v.ends_at)<=Date.parse(v.starts_at)))throw Error('Invalid host assignments');
 return value;
}
