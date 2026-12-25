import {programmeSchool} from '@/lib/schoolRoutes';
import {JHELUM_CENTRE} from '@/lib/jhelumCentreOperations';

export const batch='jan-2027-v1';
export type Programme={id:string;tenant_id:string;course_number:string|null;status:string;awarding_body:string;title:string};
export type Unit={id:string;programme_id:string;tenant_id:string;code:string|null;status:string;title:string};
export type Proposal={
 tenant_id:string;programme_id:string;module_id:string;programme_code:string;module_code:string;module_title:string;
 proposed_on:string;start_time:string;end_time:string;room:string;capacity:number;batch:string;
 lesson_sections:{label:string;text:string}[];
};

export const candidates:Record<string,{issuer:string;award:string;reference:string;gap:string;url:string}>={
 'UP-L3-ACC':{issuer:'IAB',award:'Level 3 Certificate in Bookkeeping and Accounting',reference:'601/9058/9',
  gap:'The award type and subject differ. Map accounting adjustments and incomplete records. Check VAT and payroll separately.',
  url:'https://www.iab.org.uk/bookkeeping-qualifications/'},
 'UP-L4-COM':{issuer:'QUALIFI',award:'Level 4 Diploma in Information Technology',reference:'603/4781/8',
  gap:'Check the Computing title against the intended IT award. Map ethics, mathematics, PC maintenance and graphics before selecting electives.',
  url:'https://qualifi.net/qualifi-level-4-diploma-in-information-technology/'},
 'UP-L5-COM':{issuer:'QUALIFI',award:'Level 5 Diploma in Information Technology',reference:'603/4791/0',
  gap:'Confirm the intended IT award and map entrepreneurship, C# programming, systems administration and network security.',
  url:'https://qualifi.net/qualifi-level-5-diploma-in-information-technology/'},
};

function minutes(time:string){
 if(!/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(time))return NaN;
 return Number(time.slice(0,2))*60+Number(time.slice(3,5));
}
export function checkedProposals(data:unknown,tenant:string,programmes:Programme[],modules:Unit[]){
 const fail=()=>{throw Error('Could not verify the complete teaching queue.')};
 if(!Array.isArray(data)||!tenant||data.length>69)return fail();
 const seen=new Set<string>();
 const rows:Proposal[]=[];
 for(const row of data as Proposal[]){
  if(!row||row.batch!==batch||row.tenant_id!==tenant||!row.module_id||seen.has(row.module_id))return fail();
  const p=programmes.find(p=>p.tenant_id===tenant&&p.id===row.programme_id);
  const m=modules.find(m=>m.tenant_id===tenant&&m.id===row.module_id);
  const local=/^UP-SCH-[A-Z]+$/.test(row.programme_code);
  if(!p||!m||m.programme_id!==p.id||p.course_number!==row.programme_code||!programmeSchool(p.course_number)||
     !m.code||m.code!==row.module_code||m.title!==row.module_title||m.code==='BUS407'||
     (local?p.awarding_body!=='UNIPATHWAY_DRAFT'||p.status!=='draft'||m.status!=='draft':
        p.status!=='active'||m.status!=='active'||p.awarding_body==='UNIPATHWAY_DRAFT'))return fail();
  const start=minutes(row.start_time),end=minutes(row.end_time);
  if(!/^2027-01-\d\d$/.test(row.proposed_on)||row.proposed_on<'2027-01-04'||row.proposed_on>'2027-01-30'||
     new Date(row.proposed_on).getUTCDay()===0||start<480||end>1260||end-start!==90||
     !JHELUM_CENTRE.rooms.some(r=>r.code===row.room&&r.capacity===row.capacity)||
     // Review shared rooms across programmes, but keep one session per programme at a time.
     rows.some(r=>r.proposed_on===row.proposed_on&&r.programme_id===p.id&&minutes(r.start_time)<end&&minutes(r.end_time)>start))return fail();
  if(!Array.isArray(row.lesson_sections)||row.lesson_sections.length<4||row.lesson_sections.length>12||
     !row.lesson_sections.every(s=>s&&typeof s.label==='string'&&s.label.trim()&&typeof s.text==='string'&&s.text.trim()))return fail();
  seen.add(row.module_id);
  rows.push(row);
 }
 return rows.sort((a,b)=>(a.proposed_on+a.start_time).localeCompare(b.proposed_on+b.start_time));
}
