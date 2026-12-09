export const workforceProjectSectors=[
 ['technology','Technology and digital services'],['finance','Finance and professional services'],['manufacturing','Manufacturing and logistics'],['education','Education and teacher development'],['hospitality','Hospitality and service industries'],['energy','Energy and infrastructure'],['community','Community and vocational skills']
] as const;
export const workforceProjectFunding=[
 ['employer','Employer-funded training'],['csr','CSR / community investment'],['development','Development funding to explore'],['cofunded','Co-funded sponsorship'],['unconfirmed','Funding unconfirmed']
] as const;
export const workforceProjectStages=['prospect','scoping','due_diligence','contract_review','delivery_planning','closed','withdrawn'] as const;
export type ProjectStage=typeof workforceProjectStages[number];
export type ProjectScope={tenant:string;actor:string;role:'centre_director'|'admissions_admin'};
export type ProjectBrief={title:string;organisation_label:string;sector:string;funding_route:string;learner_target:number;teaching_weeks:number;weekly_hours:number;completion_target:number};
export type WorkforceProject=ProjectBrief&{id:string;stage:ProjectStage;revision:number;updated_at:string};
export type ProjectSnapshot={enabled:boolean;items:WorkforceProject[]};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>record(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const workforceProjectId=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const label=(v:unknown,min:number,max:number):v is string=>typeof v==='string'&&v.trim()===v&&v.length>=min&&v.length<=max&&!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const time=(v:unknown):v is string=>typeof v==='string'&&v.length<=64&&Number.isFinite(Date.parse(v))&&/(Z|[+-]\d\d:\d\d)$/.test(v);
const briefKeys=['title','organisation_label','sector','funding_route','learner_target','teaching_weeks','weekly_hours','completion_target'] as const;
export function validProjectBrief(v:unknown):v is ProjectBrief{
 if(!exact(v,briefKeys))return false;
 return label(v.title,5,160)&&label(v.organisation_label,2,160)&&workforceProjectSectors.some(([k])=>v.sector===k)&&workforceProjectFunding.some(([k])=>v.funding_route===k)&&integer(v.learner_target,1,10000)&&integer(v.teaching_weeks,1,52)&&integer(v.weekly_hours,1,40)&&integer(v.completion_target,0,100);
}
export function nextProjectStages(stage:ProjectStage):ProjectStage[]{
 if(stage==='closed'||stage==='withdrawn')return [];
 const i=workforceProjectStages.indexOf(stage);
 return [workforceProjectStages[i+1],'withdrawn'];
}
export function readProjectSnapshot(raw:unknown,scope:ProjectScope):ProjectSnapshot|null{
 if(!exact(raw,['version','tenant','actor','role','enabled','items'])||raw.version!=='unipathway-workforce-v1'||raw.tenant!==scope.tenant||raw.actor!==scope.actor||raw.role!==scope.role||typeof raw.enabled!=='boolean'||!Array.isArray(raw.items)||raw.items.length>51||(!raw.enabled&&raw.items.length))return null;
 const seen=new Set<string>();
 for(const item of raw.items){
  if(!exact(item,[...briefKeys,'id','stage','revision','updated_at'])||!workforceProjectId(item.id)||seen.has(item.id)||!workforceProjectStages.some(s=>item.stage===s)||!integer(item.revision,1,2147483647)||!time(item.updated_at))return null;
  if(!validProjectBrief(Object.fromEntries(briefKeys.map(k=>[k,item[k]]))))return null;
  seen.add(item.id);
 }
 return {enabled:raw.enabled,items:raw.items as WorkforceProject[]};
}
export function readProjectTransition(raw:unknown,project:WorkforceProject,stage:ProjectStage){
 return exact(raw,['id','revision','stage'])&&raw.id===project.id&&raw.revision===project.revision+1&&raw.stage===stage;
}
export function projectTargets(project:ProjectBrief){
 const contactHours=project.teaching_weeks*project.weekly_hours;
 return {contactHours,learnerHours:contactHours*project.learner_target,completions:Math.ceil(project.learner_target*project.completion_target/100)};
}
export const stageLabel=(stage:ProjectStage)=>({prospect:'Prospect',scoping:'Scoping',due_diligence:'Due diligence',contract_review:'Contract review',delivery_planning:'Delivery planning',closed:'Closed',withdrawn:'Withdrawn'})[stage];

/** Only summarise the already-validated, bounded visible sample.
 * These are prospective places and targets, not distinct participants or results.
 */
export function summariseWorkforcePlanning(items:readonly WorkforceProject[]){
 const sample=items.slice(0,50);
 const open=sample.filter(p=>p.stage!=='closed'&&p.stage!=='withdrawn');
 const totals=open.reduce((sum,p)=>{
  const target=projectTargets(p);
  return {learnerPlaces:sum.learnerPlaces+p.learner_target,learnerHours:sum.learnerHours+target.learnerHours,completionTarget:sum.completionTarget+target.completions};
 },{learnerPlaces:0,learnerHours:0,completionTarget:0});
 return {shown:sample.length,open:open.length,closed:sample.filter(p=>p.stage==='closed').length,withdrawn:sample.filter(p=>p.stage==='withdrawn').length,...totals};
}

export const workforceProjectSorts=[
 ['loaded','Latest loaded first'],['title','Project name'],['learner_places','Most planned places'],['learner_hours','Most target learner-hours']
] as const;
export type WorkforceProjectSort=typeof workforceProjectSorts[number][0];
export type WorkforceProjectFilters={stage:string;sector:string;funding:string;search:string;sort:WorkforceProjectSort};

/** Search and sort the verified loaded sample only; do not fetch or expose additional records. */
export function discoverWorkforceProjects(items:readonly WorkforceProject[],filters:WorkforceProjectFilters):WorkforceProject[]{
 const words=filters.search.slice(0,120).trim().toLowerCase().split(/\s+/).filter(Boolean);
 const matching=items.slice(0,50).filter(p=>{
  if(filters.stage!=='all'&&p.stage!==filters.stage)return false;
  if(filters.sector!=='all'&&p.sector!==filters.sector)return false;
  if(filters.funding!=='all'&&p.funding_route!==filters.funding)return false;
  const text=[p.title,p.organisation_label,p.sector,workforceProjectSectors.find(([k])=>k===p.sector)?.[1],workforceProjectFunding.find(([k])=>k===p.funding_route)?.[1],stageLabel(p.stage)].join(' ').toLowerCase();
  return words.every(word=>text.includes(word));
 });
 if(filters.sort==='title')return matching.sort((a,b)=>a.title.localeCompare(b.title,'en-PK')||a.id.localeCompare(b.id));
 if(filters.sort==='learner_places')return matching.sort((a,b)=>b.learner_target-a.learner_target||a.id.localeCompare(b.id));
 if(filters.sort==='learner_hours')return matching.sort((a,b)=>projectTargets(b).learnerHours-projectTargets(a).learnerHours||a.id.localeCompare(b.id));
 return matching;
}
