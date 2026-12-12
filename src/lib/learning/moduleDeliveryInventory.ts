import type {ModuleRow,ProgrammeRow} from '@/lib/learning/courseContentCatalog';
type Actor={id:string;tenantId:string;role:string};
export type DeliveryRecord={id:string;tenant_id:string;module_id:string;status:string};
export type SyllabusRecord={id:string;tenant_id:string;module_id:string;course_delivery_status:string;authorisation_status:string};
export type ObjectiveRecord={id:string;tenant_id:string;syllabus_id:string;objective_code:string};
export type DeliveryRow={module:ModuleRow;programme:ProgrammeRow;lessons:{draft:number;published:number};materials:{draft:number;published:number};briefs:{draft:number;published:number};syllabuses:number;reviewedSyllabuses:number;objectives:number;gaps:string[]};
const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=128;
function unique<T extends {id:string;tenant_id:string}>(rows:readonly T[],tenant:string){
 if(!Array.isArray(rows)||rows.length>10000)throw Error('Delivery inventory limit reached');
 const ids=new Set<string>();
 for(const row of rows){
  if(!row||row.tenant_id!==tenant||!validId(row.id)||ids.has(row.id))throw Error('Delivery inventory scope or identity mismatch');
  ids.add(row.id);
 }
 return ids;
}
export function verifyDeliveryCatalogue(programmes:readonly ProgrammeRow[],modules:readonly ModuleRow[],actor:Actor){
 const parents=unique(programmes,actor.tenantId);unique(modules,actor.tenantId);
 if(programmes.some(p=>typeof p.title!=='string'||!p.title.trim()||typeof p.awarding_body!=='string'||typeof p.status!=='string')||
 modules.some(m=>typeof m.title!=='string'||!m.title.trim()||!parents.has(m.programme_id)||(actor.role==='lecturer'&&m.lecturer_id!==actor.id)))throw Error('Delivery catalogue relationship mismatch');
}
export function moduleDeliveryRows(programmes:readonly ProgrammeRow[],modules:readonly ModuleRow[],actor:Actor,lessons:readonly DeliveryRecord[],materials:readonly DeliveryRecord[],briefs:readonly DeliveryRecord[],syllabuses:readonly SyllabusRecord[],objectives:readonly ObjectiveRecord[]):DeliveryRow[]{
 verifyDeliveryCatalogue(programmes,modules,actor);
 const byProgramme=new Map(programmes.map(p=>[p.id,p]));
 const rows=new Map<string,DeliveryRow>();
 for(const module of modules)rows.set(module.id,{module,programme:byProgramme.get(module.programme_id)!,lessons:{draft:0,published:0},materials:{draft:0,published:0},briefs:{draft:0,published:0},syllabuses:0,reviewedSyllabuses:0,objectives:0,gaps:[]});
 for(const [kind,items] of [['lessons',lessons],['materials',materials],['briefs',briefs]] as const){
  unique(items,actor.tenantId);
  for(const item of items){
   const row=rows.get(item.module_id);
   if(!row||!(kind==='materials'?['draft','published','withdrawn']:['draft','published','archived']).includes(item.status))throw Error('Unverified module content record');
   if(item.status==='draft'||item.status==='published')row[kind][item.status]++;
  }
 }
 const syllabusIds=unique(syllabuses,actor.tenantId);unique(objectives,actor.tenantId);
 const bySyllabus=new Map(syllabuses.map(s=>[s.id,s]));
 for(const s of syllabuses){
  const row=rows.get(s.module_id);
  if(!row||!['planned','readiness_review','approved_for_tuition','suspended','retired'].includes(s.course_delivery_status)||!['unverified','in_process','verified','expired'].includes(s.authorisation_status))throw Error('Unverified syllabus record');
  row.syllabuses++;
  if(s.course_delivery_status==='approved_for_tuition')row.reviewedSyllabuses++;
 }
 const codes=new Set<string>();
 for(const o of objectives){
  const key=JSON.stringify([o.syllabus_id,o.objective_code]);
  if(!syllabusIds.has(o.syllabus_id)||!validId(o.objective_code)||codes.has(key))throw Error('Unverified syllabus objective');
  codes.add(key);
  rows.get(bySyllabus.get(o.syllabus_id)!.module_id)!.objectives++;
 }
 for(const row of rows.values()){
  if(!row.module.lecturer_id)row.gaps.push('Lecturer not assigned');
  if(!row.reviewedSyllabuses)row.gaps.push('No approved-for-tuition syllabus visible');
  if(!row.objectives)row.gaps.push('No syllabus objectives visible');
  if(!row.lessons.published)row.gaps.push('No published lessons visible');
  if(!row.materials.published)row.gaps.push('No published materials visible');
  if(!row.briefs.published)row.gaps.push('No published assessment brief visible');
 }
 return [...rows.values()].sort((a,b)=>a.programme.title.localeCompare(b.programme.title)||a.module.title.localeCompare(b.module.title)||a.module.id.localeCompare(b.module.id));
}

type PageQuery={order:(key:string)=>{range:(from:number,to:number)=>PromiseLike<{data:unknown;error:unknown}>}};
export async function readDeliveryRows<T>(query:()=>PageQuery,current:()=>boolean):Promise<T[]>{
 const rows:T[]=[];
 for(let offset=0;offset<=10000;offset+=250){
  if(!current())throw Error('Delivery read superseded');
  const result=await query().order('id').range(offset,offset+249);
  if(!current()||result.error||!Array.isArray(result.data)||result.data.length>250||rows.length+result.data.length>10000)throw Error('Delivery records could not be fully verified');
  rows.push(...result.data as T[]);
  if(result.data.length<250)return rows;
 }
 throw Error('Delivery record limit reached');
}
export async function readDeliveryBatches<T>(ids:readonly string[],query:(ids:string[])=>PageQuery,current:()=>boolean):Promise<T[]>{
 const unique=[...new Set(ids)];
 if(unique.length>10000||unique.some(id=>!validId(id)))throw Error('Invalid delivery references');
 const rows:T[]=[];
 for(let offset=0;offset<unique.length;offset+=50){
  rows.push(...await readDeliveryRows<T>(()=>query(unique.slice(offset,offset+50)),current));
  if(rows.length>10000)throw Error('Delivery record limit reached');
 }
 return rows;
}

/** Labels describe visible records; zero is not a finding of missing approval. */
export function deliveryTotals(rows:readonly DeliveryRow[]){
 return rows.reduce((total,row)=>({
  modules:total.modules+1,
  lessons:total.lessons+row.lessons.published,
  materials:total.materials+row.materials.published,
  briefs:total.briefs+row.briefs.published,
  review:total.review+Number(row.reviewedSyllabuses>0),
  gaps:total.gaps+Number(row.gaps.length>0),
 }),{modules:0,lessons:0,materials:0,briefs:0,review:0,gaps:0});
}

/** Counts visible modules, not teaching hours, complete curricula or accreditation.
 * Keep configured programmes with no visible modules distinct from completed ones.
 * Input rows must come from the verified moduleDeliveryRows projection.
 */
export function programmeDeliveryCoverage(programmes:readonly ProgrammeRow[],rows:readonly DeliveryRow[]){
 const byProgramme=new Map(programmes.map(programme=>[programme.id,{programme,modules:0,allocated:0,lessons:0,materials:0,briefs:0,syllabuses:0,objectives:0,withGaps:0}]));
 const seen=new Set<string>();
 for(const row of rows){
  const summary=byProgramme.get(row.module.programme_id);
  if(!summary||seen.has(row.module.id)||row.programme.id!==summary.programme.id||row.module.tenant_id!==summary.programme.tenant_id)throw Error('Programme delivery coverage mismatch');
  seen.add(row.module.id);summary.modules++;
  summary.allocated+=Number(!!row.module.lecturer_id);
  summary.lessons+=Number(row.lessons.published>0);summary.materials+=Number(row.materials.published>0);summary.briefs+=Number(row.briefs.published>0);
  summary.syllabuses+=Number(row.reviewedSyllabuses>0);summary.objectives+=Number(row.objectives>0);summary.withGaps+=Number(row.gaps.length>0);
 }
 return [...byProgramme.values()].sort((a,b)=>a.programme.title.localeCompare(b.programme.title)||a.programme.id.localeCompare(b.programme.id));
}
