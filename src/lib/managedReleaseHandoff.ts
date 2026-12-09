import manifest from '@/data/unipathway-managed-release.json';
import preflightSql from '../../scripts/activation/unipathway-managed-release-preflight.sql?raw';
export const managedRelease=manifest;
export const managedPreflightSql=preflightSql;
type ProbeState='missing'|'present_metadata_only'|'review_required';
type Probe={step:string;object_name:string;status:ProbeState};
export type ManagedReport={version:string;checked_at:string;tenant_slug_count:1;checks:Probe[]};
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const expected=new Set(manifest.steps.flatMap(s=>s.probes.map(([,name])=>s.id+'\n'+name)));
export function readManagedReport(text:string):ManagedReport|null{
 if(!text||text.length>128*1024)return null;
 try{
  let raw:unknown=JSON.parse(text);
  if(exact(raw,['rows'])&&Array.isArray(raw.rows)&&raw.rows.length===1&&exact(raw.rows[0],['report']))raw=raw.rows[0].report;
  if(exact(raw,['report']))raw=raw.report;
  if(!exact(raw,['version','checked_at','tenant_slug_count','checks'])||raw.version!==manifest.version||raw.tenant_slug_count!==1||typeof raw.checked_at!=='string'||raw.checked_at.length>64||!Number.isFinite(Date.parse(raw.checked_at))||!/(Z|[+-]\d\d:\d\d)$/.test(raw.checked_at)||!Array.isArray(raw.checks)||raw.checks.length!==expected.size)return null;
  const seen=new Set<string>();
  for(const row of raw.checks){
   if(!exact(row,['step','object_name','status'])||typeof row.step!=='string'||typeof row.object_name!=='string'||typeof row.status!=='string'||!['missing','present_metadata_only','review_required'].includes(row.status))return null;
   const key=row.step+'\n'+row.object_name;if(!expected.has(key)||seen.has(key))return null;seen.add(key);
  }
  return raw as unknown as ManagedReport;
 }catch{return null;}
}
export function managedReleaseSummary(report:ManagedReport|null){
 return manifest.steps.map(step=>{
  const checks=report?.checks.filter(c=>c.step===step.id)||[];
  const missing=checks.filter(c=>c.status==='missing').length,review=checks.filter(c=>c.status==='review_required').length;
  return {...step,checks,missing,review,state:!report?'Not inspected':missing?'Objects missing':review?'Metadata requires review':'Present · acceptance required'};
 });
}
/** Selected metadata is a planning signal, never approval to install or activate. */
export function managedDependencyReview(report:ManagedReport|null){
 const rows=managedReleaseSummary(report);
 const byId=new Map(rows.map(row=>[row.id,row]));
 return rows.map(row=>{
  const upstream=new Set<string>();
  const inspect=(id:string)=>{
   if(upstream.has(id))return;
   upstream.add(id);
   const dependency=byId.get(id);
   if(dependency)for(const parent of dependency.requires)inspect(parent);
  };
  for(const id of row.requires)inspect(id);
  const blockers=rows.filter(candidate=>upstream.has(candidate.id)&&(!report||candidate.missing>0||candidate.review>0)).map(({id,title,state})=>({id,title,state}));
  const next= !report?'Inspect metadata first': blockers.length?'Upstream metadata outstanding':row.missing||row.review?(row.referenceOnly?'Prepare reviewed managed equivalent':'Review managed source candidate'):'Independent acceptance required';
  return {...row,blockers,next,upstreamCount:upstream.size};
 });
}
export function compareManagedReports(earlier:ManagedReport,later:ManagedReport){
 if(Date.parse(later.checked_at)<=Date.parse(earlier.checked_at))return null;
 const before=new Map(earlier.checks.map(c=>[c.step+'\n'+c.object_name,c.status]));
 const after=new Map(later.checks.map(c=>[c.step+'\n'+c.object_name,c.status]));
 if(before.size!==expected.size||after.size!==expected.size||[...expected].some(key=>!before.has(key)||!after.has(key)))return null;
 const changes=later.checks.flatMap(c=>{
  const previous=before.get(c.step+'\n'+c.object_name)!;
  return previous===c.status?[]:[{...c,previous}];
 });
 return {earlier:earlier.checked_at,later:later.checked_at,unchanged:expected.size-changes.length,changes};
}
export function managedHandoffText(report:ManagedReport|null){
 const lines=['UNIPATHWAY — managed release handoff','Lovable project: '+manifest.projectId,'Use the approved project-managed migration mechanism only. Confirm project identity, backup/restore and review the exact current source. Never replay historical migrations or execute raw hosted DDL. Keep gates disabled.','Report: '+(report?'User-supplied metadata snapshot '+report.checked_at:'No metadata snapshot imported')+'. This is not live authentication, complete security review or production acceptance.',''];
 for(const [i,step] of managedDependencyReview(report).entries()){
  lines.push((i+1)+'. '+step.priority+' · '+step.title+' — '+step.state);
  if(step.requires.length)lines.push('Dependencies: '+step.requires.join(', '));
  lines.push('Planning action: '+step.next+'.');
  if(step.blockers.length)lines.push('Upstream metadata outstanding or uninspected: '+step.blockers.map(b=>b.title).join('; '));
  lines.push(step.referenceOnly?'Reference only: prepare managed additive equivalent.':'Review source candidate before managed installation.');
  lines.push(...step.sources.map(p=>'Source: '+p),step.acceptance,'');
 }
 lines.push('P2: independently verify signed-in role/centre isolation, native and browser flows, published main, provider receipts, security review and rollback/disable procedures. No provider, live gate, course offer or payout may be enabled by this handoff.');
 return lines.join('\n');
}
