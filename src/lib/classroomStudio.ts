import type {UserRole} from '@/types/platform';
import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {classJoinState} from '@/lib/classroomExperience';
export type StudioRole='student'|'lecturer'|'programme_leader'|'centre_director'|'superadmin';
export type DeliveryMode='online'|'hybrid'|'in_class';
export type StudioAction={label:string;to:string;description:string;icon:'video'|'calendar'|'monitor'|'pen'|'headphones'|'code'|'archive'|'book'|'check'|'shield'|'users'};
export const studioRoles:readonly StudioRole[]=['student','lecturer','programme_leader','centre_director','superadmin'];
export const deliveryLabels:Record<DeliveryMode,string>={online:'Online only',hybrid:'Hybrid',in_class:'In-class only'};
export function studioRole(user:{role:UserRole;roles:readonly UserRole[]}|null|undefined):StudioRole|null{
 return user&&Array.isArray(user.roles)&&user.roles.includes(user.role)&&studioRoles.includes(user.role as StudioRole)?user.role as StudioRole:null;
}
const studentActions:StudioAction[]=[
 {label:'My classes',to:'/student/classroom',description:'Invitations, Teams access and lesson resources.',icon:'video'},
 {label:'Technology lab',to:'/labs/tech',description:'Join a live lab or practise independently.',icon:'code'},
 {label:'Language lab',to:'/labs/language',description:'Listening, speaking and tutor-led practice.',icon:'headphones'},
 {label:'Lesson archive',to:'/student/lesson-archive',description:'Watch recordings released to you.',icon:'archive'},
 {label:'Source-backed study tools',to:'/student/study-tools',description:'Review verified learning records without a model call.',icon:'book'},
 {label:'Learning materials',to:'/student/materials',description:'Access authorised module resources.',icon:'book'},
 {label:'My attendance',to:'/student/attendance',description:'Review recorded attendance and raise concerns.',icon:'check'},
 {label:'Microsoft account',to:'/student/microsoft',description:'Check your institutional sign-in readiness.',icon:'shield'},
 {label:'Practical lab access',to:'/student/labs',description:'Assigned exercises and practical lab launches.',icon:'monitor'},
];
const staffActions:StudioAction[]=[
 {label:'Class scheduling',to:'/lecturer/class-scheduler',description:'Create online, hybrid or physical lessons.',icon:'calendar'},
 {label:'Teaching studio',to:'/lecturer/classroom',description:'Open a selected lesson, groups, questions and register.',icon:'video'},
 {label:'Whiteboards',to:'/lecturer/whiteboards',description:'Prepare or open a private teaching board.',icon:'pen'},
 {label:'Run a live lab',to:'/labs/teach',description:'Start technology or language activities.',icon:'code'},
 {label:'Classroom screen setup',to:'/classroom-screen',description:'Check touch, camera, audio and display.',icon:'monitor'},
 {label:'Lesson archive',to:'/lecturer/lesson-archive',description:'Review recordings and authorised resources.',icon:'archive'},
 {label:'Daily attendance',to:'/lecturer/attendance',description:'Existing module-day register; lesson marks remain separate.',icon:'check'},
 {label:'Course materials',to:'/lecturer/materials',description:'Prepare authorised teaching resources.',icon:'book'},
];
export function studioActions(role:StudioRole,hasCentre:boolean):readonly StudioAction[]{
 if(role==='superadmin'&&!hasCentre)return [
  {label:'Manage centres',to:'/landlord/centres',description:'Review centre setup and assignments.',icon:'users'},
  {label:'Platform readiness',to:'/landlord/readiness',description:'Review outstanding activation evidence.',icon:'shield'},
  {label:'Infrastructure',to:'/landlord/infrastructure',description:'Inspect institutional integration configuration.',icon:'monitor'},
 ];
 if(!hasCentre)return [];
 if(role==='student')return studentActions;
 const management:StudioAction[]=role==='lecturer'?[{label:'Delivery readiness',to:'/lecturer/delivery-readiness',description:'Check assigned teaching and service readiness.',icon:'shield'},{label:'Confirm lesson end',to:'/lecturer/class-release',description:'Confirm actual delivery and resource release.',icon:'check'}]:
 role==='programme_leader'?[{label:'Programme class release',to:'/programme/class-release',description:'Review release readiness and teaching oversight.',icon:'check'},{label:'Managed labs',to:'/programme/managed-labs',description:'Manage authorised cloud lab operations.',icon:'monitor'}]:
 [{label:'Microsoft education setup',to:'/director/microsoft-education',description:'Review Teams and Microsoft account configuration.',icon:'shield'},{label:'Class release approvals',to:'/director/class-release',description:'Review release requests and evidence.',icon:'check'},{label:'Technology lab access',to:'/director/tech-lab-access',description:'Approve module and learner-specific access.',icon:'monitor'}];
 return [...staffActions,...management,...(role==='centre_director'?[{label:'Cloud lab operations',to:'/director/cloud-lab-operations',description:'Review provider records and independent cleanup evidence.',icon:'monitor' as const},{label:'Classroom equipment',to:'/director/classroom-devices',description:'Manage classroom devices and maintenance observations.',icon:'monitor' as const}]:[]),...(role==='superadmin'?[]:[{label:'My classroom host assignments',to:'/classroom/host',description:'Prepare rooms and confirm the tutor handoff.',icon:'monitor' as const}])];
}
export type StudioSession={id:string;tenant_id:string;title:string;module_id:string|null;starts_at:string;ends_at:string;delivery_mode:DeliveryMode;room_name:string|null;status:string};
export function verifyStudioSessions(rows:unknown,tenant:string):StudioSession[]{
 if(!Array.isArray(rows)||rows.length>101)throw Error('Invalid class snapshot');
 const seen=new Set<string>();
 return rows.map(value=>{
  const s=value as StudioSession;
  if(!s||typeof s.id!=='string'||!s.id||seen.has(s.id)||s.tenant_id!==tenant||typeof s.title!=='string'||(s.module_id!==null&&typeof s.module_id!=='string')||!(s.delivery_mode==='online'||s.delivery_mode==='hybrid'||s.delivery_mode==='in_class')||(s.room_name!==null&&typeof s.room_name!=='string')||!['scheduled','live'].includes(s.status))throw Error('Unverified class record');
  const start=parseZonedAcademicTimestamp(s.starts_at),end=parseZonedAcademicTimestamp(s.ends_at);
  if(start===null||end===null||end<=start)throw Error('Invalid class times');
  seen.add(s.id);return s;
 }).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)||a.id.localeCompare(b.id));
}
export function studioClassPath(role:StudioRole,s:Pick<StudioSession,'id'|'module_id'>):string{
 const query=new URLSearchParams({session:s.id});
 if(s.module_id)query.set('module',s.module_id);
 return (role==='student'?'/student/classroom':'/lecturer/classroom')+'?'+query;
}
export function studioVisibleSessions(rows:readonly StudioSession[],mode:DeliveryMode|'all',now:number):StudioSession[]{
 return rows.filter(s=>classJoinState(s,now)!=='ended'&&(mode==='all'||s.delivery_mode===mode));
}
