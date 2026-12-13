type CentreRef={id:string;students_count?:number|null};
type ActiveEnrolmentRef={id:string;tenant_id:string;student_id:string;status:string};
type OwnerCentreCoverage={centreId:string;activeLearners:number;activeEnrolments:number;recordedCounter:number|null};
/** RLS-visible active learner membership per centre. No new permission grant,
 * payment evidence or inference that one learner across two centres is two people.
 * Fail closed on foreign/duplicate/malformed records; never substitute cached counts.
 */
export function ownerEnrolmentCoverage(centres:readonly CentreRef[],rows:readonly ActiveEnrolmentRef[]){
 const entries=new Map<string,{centre:CentreRef;learners:Set<string>;records:number}>();
 for(const centre of centres){
  if(!centre||typeof centre.id!=='string'||!centre.id.trim()||entries.has(centre.id))return null;
  entries.set(centre.id,{centre,learners:new Set(),records:0});
 }
 const ids=new Set<string>();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id.trim()||ids.has(row.id)||row.status!=='active'||typeof row.student_id!=='string'||!row.student_id.trim())return null;
  const entry=entries.get(row.tenant_id);if(!entry)return null;
  ids.add(row.id);entry.learners.add(row.student_id);entry.records++;
 }
 const coverage:OwnerCentreCoverage[]=[...entries].map(([centreId,x])=>({centreId,activeLearners:x.learners.size,activeEnrolments:x.records,recordedCounter:Number.isSafeInteger(x.centre.students_count)&&Number(x.centre.students_count)>=0?Number(x.centre.students_count):null}));
 return {byCentre:new Map(coverage.map(x=>[x.centreId,x])),activeCentreLearners:coverage.reduce((n,x)=>n+x.activeLearners,0),activeEnrolments:ids.size,differentCounters:coverage.filter(x=>x.recordedCounter!==null&&x.recordedCounter!==x.activeLearners).length,unknownCounters:coverage.filter(x=>x.recordedCounter===null).length};
}
