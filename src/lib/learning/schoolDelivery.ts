import {privateOutline, programmeSchool, teachingSchools} from '@/lib/schoolRoutes';

type Programme={id:string;tenant_id:string;status:string;course_number:string|null;awarding_body:string;modules_count?:number|null};
type Module={id:string;tenant_id:string;programme_id:string;lecturer_id:string|null};
type Evidence={tenant_id:string;module_id:string};
type Slot=Evidence & {lecturer_id:string;is_active:boolean;effective_from:string;effective_until:string|null};

export function schoolDelivery(tenant:string,programmes:Programme[],modules:Module[],
 lessons:(Evidence & {status:string})[]|null,slots:Slot[]|null,today:string){
 // ProgrammeManagement has already verified programme and module relationships.
 const published=lessons?.every(l=>l.tenant_id===tenant && l.status==='published')
   ?new Set(lessons.map(l=>l.module_id)):null;
 const scheduled=slots?.every(s=>s.tenant_id===tenant && s.is_active)
   ?new Set(slots.filter(s=>s.effective_from<=today && (!s.effective_until||s.effective_until>=today))
     .map(s=>s.module_id+'/'+s.lecturer_id)):null;
 return teachingSchools.map(school=>{
   const scoped=programmes.filter(p=>p.tenant_id===tenant&&programmeSchool(p.course_number)===school);
   const active=scoped.filter(p=>!privateOutline(p)&&p.status==='active');
   const ids=new Set(active.map(p=>p.id));
   const units=modules.filter(m=>m.tenant_id===tenant&&ids.has(m.programme_id));
   const mismatches=active.filter(p=>{
     const n=units.filter(m=>m.programme_id===p.id).length;
     return !n || (p.modules_count!=null&&n!==p.modules_count);
   }).length;
   return {school,drafts:scoped.filter(privateOutline).length,active:active.length,total:units.length,mismatches,
     unstaffed:units.filter(m=>!m.lecturer_id).length,
     noLesson:published?units.filter(m=>!published.has(m.id)).length:null,
     noSlot:scheduled?units.filter(m=>!m.lecturer_id||!scheduled.has(m.id+'/'+m.lecturer_id)).length:null};
 });
}
