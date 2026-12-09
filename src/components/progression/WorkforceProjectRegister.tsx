import {useEffect,useRef,useState} from 'react';
import WorkforceEvidencePanel from '@/components/progression/WorkforceEvidencePanel';
import {db} from '@/lib/db';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {workforceProjectSectors,workforceProjectFunding,workforceProjectStages,stageLabel,validProjectBrief,nextProjectStages,readProjectSnapshot,readProjectTransition,projectTargets,summariseWorkforcePlanning,discoverWorkforceProjects,workforceProjectSorts,type WorkforceProjectSort,type ProjectScope,type ProjectSnapshot,type ProjectBrief,type ProjectStage,type WorkforceProject} from '@/lib/workforceProjectRegister';

const empty={title:'',organisation_label:'',sector:'technology',funding_route:'unconfirmed',learner_target:'25',teaching_weeks:'8',weekly_hours:'3',completion_target:'80'};
type Draft=typeof empty;
function parseDraft(d:Draft):ProjectBrief|null{
 const values=[d.learner_target,d.teaching_weeks,d.weekly_hours,d.completion_target];
 if(values.some(v=>!/^\d{1,5}$/.test(v)))return null;
 const brief={...d,title:d.title.trim(),organisation_label:d.organisation_label.trim(),learner_target:Number(d.learner_target),teaching_weeks:Number(d.teaching_weeks),weekly_hours:Number(d.weekly_hours),completion_target:Number(d.completion_target)};
 return validProjectBrief(brief)?brief:null;
}
export default function WorkforceProjectRegister({scope}:{scope:ProjectScope}){
 const [snapshot,setSnapshot]=useState<ProjectSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [draft,setDraft]=useState<Draft>(empty),[stageFilter,setStageFilter]=useState('all'),[sectorFilter,setSectorFilter]=useState('all'),[fundingFilter,setFundingFilter]=useState('all'),[search,setSearch]=useState(''),[sort,setSort]=useState<WorkforceProjectSort>('loaded');
 const [pending,setPending]=useState<{id:string;brief:ProjectBrief}|null>(null);
 const [evidenceProject,setEvidenceProject]=useState('');
 const [decision,setDecision]=useState<{project:WorkforceProject;stage:ProjectStage}|null>(null),[reference,setReference]=useState('');
 const mounted=useRef(false),locked=useRef(false),generation=useRef(0);
 const canManage=scope.role==='centre_director';
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 const current=(token:number)=>mounted.current&&generation.current===token;
 async function refresh(token:number){
  try{
   const r=await db.rpc('get_uni_workforce_projects',{p_tenant:scope.tenant,p_role:scope.role});
   if(!current(token))return;
   const parsed=r.error?null:readProjectSnapshot(r.data,scope);
   if(!parsed)throw Error('unverified');
   setSnapshot(parsed);
  }catch{if(current(token)){setSnapshot(null);setError('The protected project register is unavailable or not authorised. No project status has been inferred.');}}
 }
 async function load(){
  if(locked.current)return;locked.current=true;setBusy(true);setError('');setNotice('');setSnapshot(null);setEvidenceProject('');setDecision(null);setReference('');
  const token=++generation.current;
  try{await refresh(token);}finally{locked.current=false;if(current(token))setBusy(false);}
 }
 async function create(){
  if(!canManage||!snapshot?.enabled||locked.current)return;
  const brief=pending?.brief||parseDraft(draft);
  if(!brief){setError('Enter a valid bounded project brief.');return;}
  const request=pending||{id:crypto.randomUUID(),brief};
  setPending(request);setEvidenceProject('');locked.current=true;setBusy(true);setError('');setNotice('');setDecision(null);setReference('');
  const token=++generation.current;
  try{
   const r=await db.rpc('create_uni_workforce_project',{p_tenant:scope.tenant,p_request:request.id,p_payload:request.brief});
   if(!current(token))return;
   if(r.error||r.data!==request.id)throw Error('unconfirmed');
   setPending(null);setDraft(empty);setNotice('Project prospect recorded. This does not confirm a contract, funding or delivery.');
   setSnapshot(null);await refresh(token);
  }catch{if(current(token)){setSnapshot(null);setError('The project receipt could not be confirmed. Refresh the register, then retry the same saved request. Do not create another prospect for the same attempt.');}}
  finally{locked.current=false;if(current(token))setBusy(false);}
 }
 async function advance(){
  if(!canManage||!snapshot?.enabled||!decision||locked.current||pending)return;
  const {project,stage}=decision;
  const proof=reference.trim();
  if(proof.length<8||proof.length>240||!nextProjectStages(project.stage).includes(stage))return;
  setEvidenceProject('');locked.current=true;setBusy(true);setError('');setNotice('');
  const token=++generation.current;
  try{
   const r=await db.rpc('advance_uni_workforce_project',{p_tenant:scope.tenant,p_project:project.id,p_revision:project.revision,p_stage:stage,p_reference:proof});
   if(!current(token))return;
   if(r.error||!readProjectTransition(r.data,project,stage))throw Error('unconfirmed');
   setDecision(null);setReference('');setNotice('Reviewed project stage recorded. Funding and outcomes still require independent evidence.');setSnapshot(null);await refresh(token);
  }catch{if(current(token)){setSnapshot(null);setDecision(null);setReference('');setError('The stage-change receipt could not be confirmed. Refresh before recording any further decision.');}}
  finally{locked.current=false;if(current(token))setBusy(false);}
 }
 const shown=discoverWorkforceProjects(snapshot?.items||[],{stage:stageFilter,sector:sectorFilter,funding:fundingFilter,search,sort});
 const clearSelection=()=>{setEvidenceProject('');setDecision(null);setReference('');};
 const clearFilters=()=>{clearSelection();setSearch('');setStageFilter('all');setSectorFilter('all');setFundingFilter('all');setSort('loaded');};
 const summary=summariseWorkforcePlanning(shown);
 const brief=parseDraft(draft),targets=brief?projectTargets(brief):null;
 const change=(key:keyof Draft,value:string)=>setDraft(old=>({...old,[key]:value}));
 return <section className="space-y-4" aria-labelledby="workforce-project-heading">
 <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="workforce-project-heading" className="text-xl font-bold">Institutional workforce projects</h2><p className="mt-2 text-sm text-muted-foreground">Scope training projects, evidence review and delivery planning separately from university agreements. All learner-hours and completions are targets, never recorded outcomes.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>void load()}>{busy?'Checking register…':'Refresh project register'}</Button></div>
 {error&&<p role="alert" className="rounded-lg border p-3 text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
 {!snapshot&&!error&&!busy&&<p className="rounded-lg border p-3 text-sm">Load the protected register to check whether the centre has been authorised. No provider or funding request is sent.</p>}
 {pending&&<p className="rounded-lg border p-3 text-sm">An unconfirmed creation request is held in this view. Refresh and retry the same request; its fields stay locked. If you leave, ask the centre to reconcile the request before submitting another.</p>}
 {snapshot&&!snapshot.enabled&&<p className="rounded-lg border p-3 text-sm">The institutional project register is disabled for this centre. No project data or write controls are available.</p>}
 {snapshot?.enabled&&<>
 {canManage&&<details className="rounded-xl border bg-card p-4" open={pending?true:undefined}><summary className="min-h-11 cursor-pointer font-semibold">Record a project prospect</summary><div className="mt-3 space-y-3"><p className="text-sm text-muted-foreground">Record organisation-level information only. No personal contacts, identity documents, contract contents or funding account details.</p><div className="grid gap-3 md:grid-cols-2">
 {([{k:'title',l:'Project title',max:160},{k:'organisation_label',l:'Organisation display name',max:160}] as const).map(({k,l,max})=><label key={k} className="block text-sm font-medium">{l}<Input className="mt-1 min-h-11" value={draft[k]} maxLength={max} disabled={busy||!!pending} onChange={e=>change(k,e.target.value)}/></label>)}
 <label className="block text-sm font-medium">Priority sector<select value={draft.sector} disabled={busy||!!pending} onChange={e=>change('sector',e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3">{workforceProjectSectors.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <label className="block text-sm font-medium">Potential funding route<select value={draft.funding_route} disabled={busy||!!pending} onChange={e=>change('funding_route',e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3">{workforceProjectFunding.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 {([{k:'learner_target',l:'Learner target',min:1,max:10000},{k:'teaching_weeks',l:'Teaching weeks',min:1,max:52},{k:'weekly_hours',l:'Weekly contact hours',min:1,max:40},{k:'completion_target',l:'Completion target (%)',min:0,max:100}] as const).map(({k,l,min,max})=><label key={k} className="block text-sm font-medium">{l}<Input className="mt-1 min-h-11" type="number" step={1} min={min} max={max} disabled={busy||!!pending} value={draft[k]} onChange={e=>change(k,e.target.value)}/></label>)}</div>
 {targets&&<p className="text-sm">Indicative plan: {targets.learnerHours.toLocaleString('en-PK')} learner-hours and {targets.completions} target completions.</p>}
 <Button disabled={busy||(!brief&&!pending)} onClick={()=>void create()}>{pending?'Retry same project request':'Record prospect'}</Button>
 </div></details>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"><label className="block text-sm font-medium">Search loaded projects<Input className="mt-1 min-h-11" value={search} maxLength={120} type="search" disabled={busy} placeholder="Project, employer, sector…" onChange={e=>{clearSelection();setSearch(e.target.value);}}/></label><label className="block text-sm font-medium">Project stage<select aria-label="Project stage" value={stageFilter} disabled={busy} onChange={e=>{clearSelection();setStageFilter(e.target.value);}} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All stages</option>{workforceProjectStages.map(s=><option key={s} value={s}>{stageLabel(s)}</option>)}</select></label><label className="block text-sm font-medium">Project sector<select aria-label="Project sector" value={sectorFilter} disabled={busy} onChange={e=>{clearSelection();setSectorFilter(e.target.value);}} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All sectors</option>{workforceProjectSectors.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label className="block text-sm font-medium">Funding route<select aria-label="Funding route" value={fundingFilter} disabled={busy} onChange={e=>{clearSelection();setFundingFilter(e.target.value);}} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All routes</option>{workforceProjectFunding.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label className="block text-sm font-medium">Sort projects<select value={sort} disabled={busy} onChange={e=>{const next=workforceProjectSorts.find(([key])=>key===e.target.value);if(next){clearSelection();setSort(next[0]);}}} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3">{workforceProjectSorts.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>
 <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground" role="status">{shown.length} matching loaded projects.{snapshot.items.length===51?' Showing the latest 50; older projects need separate review.':''}</p><Button variant="ghost" disabled={busy} onClick={clearFilters}>Clear project filters</Button></div>
 <section className="rounded-xl border bg-card p-4 space-y-3" aria-label="Filtered workforce planning targets"><h3 className="font-semibold">Planning summary · filtered loaded sample</h3><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{[['Open project records',summary.open],['Planned learner places',summary.learnerPlaces],['Target learner-hours',summary.learnerHours],['Target completions',summary.completionTarget]].map(([label,value])=><div key={label} className="min-w-0 rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold tabular-nums [overflow-wrap:anywhere]">{Number(value).toLocaleString('en-PK')}</p></div>)}</div><p className="text-xs text-muted-foreground">{summary.closed} closed and {summary.withdrawn} withdrawn records excluded from totals. Places may refer to the same learners across projects; these are not verified participants, delivered hours, funding or outcomes.</p></section>
 {!shown.length&&<p className="rounded-lg border p-4 text-sm">No matching project records in the current verified response.</p>}
 <div className="grid gap-3 lg:grid-cols-2">{shown.map(p=>{const target=projectTargets(p);return <article key={p.id} className="min-w-0 rounded-xl border p-4 space-y-2 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{p.title}</h3><span className="rounded-full border px-2 py-1 text-xs">{stageLabel(p.stage)}</span></div><p className="text-sm text-muted-foreground">{p.organisation_label} · {workforceProjectSectors.find(([k])=>k===p.sector)?.[1]}</p><p className="text-sm">{p.learner_target} planned learners · {target.learnerHours.toLocaleString('en-PK')} target learner-hours</p><p className="text-xs text-muted-foreground">{workforceProjectFunding.find(([k])=>k===p.funding_route)?.[1]} · Not a funding approval</p><p className="text-xs text-muted-foreground">Revision {p.revision}</p>
 <Button variant="outline" disabled={busy||!!pending} aria-expanded={evidenceProject===p.id} onClick={()=>{setEvidenceProject(v=>v===p.id?'':p.id);setDecision(null);setReference('');}}>{evidenceProject===p.id?'Close project evidence':'Review project evidence'}</Button>
 {evidenceProject===p.id&&<WorkforceEvidencePanel key={p.id+':'+p.revision} scope={scope} project={p}/>}
 {canManage&&nextProjectStages(p.stage).length>0&&<div className="flex flex-wrap gap-2">{nextProjectStages(p.stage).map(s=><Button key={s} variant="outline" disabled={busy||!!pending} onClick={()=>{setEvidenceProject('');setDecision({project:p,stage:s});setReference('');}}>{s==='withdrawn'?'Review withdrawal':'Review '+stageLabel(s)}</Button>)}</div>}
 {decision?.project.id===p.id&&<div className="rounded-lg border p-3 space-y-3"><p className="text-sm">Record the reviewed move to {stageLabel(decision.stage)}. This does not sign a contract or authorise spending.</p><label className="block text-sm font-medium">Private evidence reference<Input className="mt-1" maxLength={240} disabled={busy} value={reference} onChange={e=>setReference(e.target.value)}/></label><div className="flex flex-wrap gap-2"><Button disabled={busy||reference.trim().length<8} onClick={()=>void advance()}>Confirm reviewed stage</Button><Button variant="outline" disabled={busy} onClick={()=>{setDecision(null);setReference('');}}>Cancel</Button></div></div>}
 </article>})}</div></>}
 </section>;
}
