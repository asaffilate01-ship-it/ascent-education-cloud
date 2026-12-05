/** Read-only prioritisation of loaded centre application records.
 * Age is measured from creation for new leads and last recorded update otherwise.
 * This is not a promised response SLA or evidence of contact.
 */
export type FollowUpRecord={id:string;tenant_id:string|null;stage:string;created_at:string;updated_at:string;counsellor:string|null};
export type FollowUpBucket='all'|'new'|'aging'|'unassigned'|'unknown';
export const FOLLOW_UP_HOURS=48;
const openStages=new Set(['lead','contacted','qualified']);
export function followUpQueue<T extends FollowUpRecord>(rows:readonly T[],tenant:string,now:number){
 if(!tenant||!Number.isFinite(now))return [];
 return rows.flatMap(application=>{
  if(application.tenant_id!==tenant||!openStages.has(application.stage))return [];
  const raw=application.stage==='lead'?application.created_at:application.updated_at;
  const stamp=typeof raw==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(raw)?Date.parse(raw):NaN;
  const hours=Number.isFinite(stamp)&&stamp<=now?Math.floor((now-stamp)/3600000):null;
  return [{application,hours,aging:hours!==null&&hours>=FOLLOW_UP_HOURS,unassigned:!application.counsellor?.trim(),basis:application.stage==='lead'?'created' as const:'updated' as const}];
 }).sort((a,b)=>Number(b.aging)-Number(a.aging)||(b.hours??-1)-(a.hours??-1)||a.application.id.localeCompare(b.application.id));
}
export function matchesFollowUp(row:ReturnType<typeof followUpQueue>[number],filter:FollowUpBucket){
 return filter==='all'||filter==='new'&&row.application.stage==='lead'||filter==='aging'&&row.aging||filter==='unassigned'&&row.unassigned||filter==='unknown'&&row.hours===null;
}
