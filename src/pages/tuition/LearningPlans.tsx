import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {useSearchParams,Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import DashboardLayout from '@/components/layout/DashboardLayout';
import ModuleJourney from '@/components/assessment/ModuleJourney';
import {Button} from '@/components/ui/button';
import TuitionReports from '@/components/tuition/TuitionReports';
import TuitionReportSharing from '@/components/tuition/TuitionReportSharing';
import {tuitionReportsEnabled} from '@/lib/tuitionReports';
import {learningLabels,latestLearningAttempts,type LearningPlan,type LearningTask,type LearningAttempt} from '@/lib/tuitionLearning';
import CohortLearningDesk from '@/components/tuition/CohortLearningDesk';
import CohortPracticeDesk from '@/components/tuition/CohortPracticeDesk';
import RevisionPriorityDesk from '@/components/tuition/RevisionPriorityDesk';
import {resolveLearningHandoff,type LearningHandoffRequest} from '@/lib/learning/learningHandoff';
import {buildRevisionPriorities} from '@/lib/learning/revisionPriorities';
import ReviewedObjectivePicker from '@/components/learning/ReviewedObjectivePicker';
import {confirmReviewedObjective} from '@/lib/learning/reviewedObjectiveQueries';
import {individualPracticeDraft,objectiveSource,practiceApproaches,reviewedPracticeInstruction,type TeachingObjective,type PracticeApproach} from '@/lib/learning/sharedTeachingObjectives';
import {labReceiptId} from '@/lib/practicalLabScope';
import {learningWorkspaceAllowed,verifyLearningModules,scopedTeachingRoster,verifyIndividualPlans,verifyLearningTasks,verifyLearningAttempts,individualLearningSummaries,cohortLearningRows,learnerModuleKey,type TeachingRosterRow as Roster,type LearningModule as Module} from '@/lib/learning/cohortLearning';
const field='mt-1 block w-full rounded-md border bg-background p-2';
// Learning-plan tables derive centre scope from their module and parent IDs.
async function allRows<T>(query:()=>ReturnType<typeof db.from>,current:()=>boolean):Promise<T[]>{
 const rows:T[]=[];
 for(let offset=0;offset<=10000;offset+=250){
  if(!current())throw Error('Learning read superseded');
  const r=await query().order('id').range(offset,offset+249);
  if(!current()||r.error||!Array.isArray(r.data)||r.data.length>250||rows.length+r.data.length>10000)throw Error('Incomplete learning records');
  rows.push(...r.data);if(r.data.length<250)return rows;
 }
 throw Error('Learning record limit reached');
}
async function byIds<T>(ids:string[],query:(group:string[])=>ReturnType<typeof db.from>,current:()=>boolean){
 const rows:T[]=[];for(let i=0;i<ids.length;i+=50){rows.push(...await allRows<T>(()=>query(ids.slice(i,i+50)),current));if(rows.length>10000)throw Error('Learning record limit reached');}return rows;
}
export default function LearningPlans({teacher=false}:{teacher?:boolean}){
 const {user,loading}=useAuth();const [params,setParams]=useSearchParams();
 const filter=params.get('module')||'',objective=params.get('objective')||'';
 const handoff=useMemo<LearningHandoffRequest>(()=>({moduleId:filter,planId:params.get('plan')||'',taskId:params.get('task')||'',studentId:params.get('student')||'',invalid:['module','plan','task','student'].some(key=>params.getAll(key).length>1)}),[filter,params]);
 const clearHandoff=()=>{const next=new URLSearchParams(params);['plan','task','student'].forEach(key=>next.delete(key));if(next.getAll('module').length>1)next.delete('module');setParams(next,{replace:true});};
 return <Workspace key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,loading,teacher,filter,objective,handoff])} teacher={teacher} moduleFilter={filter} initialObjective={objective} initialHandoff={handoff} clearHandoff={clearHandoff}/>;
}
function Workspace({teacher,moduleFilter,initialObjective,initialHandoff,clearHandoff}:{teacher:boolean;moduleFilter:string;initialObjective:string;initialHandoff:LearningHandoffRequest;clearHandoff:()=>void}){
 const {user,loading:authLoading}=useAuth(),reportsEnabled=tuitionReportsEnabled();
 const allowed=learningWorkspaceAllowed(user,teacher,Boolean(authLoading));
 const [plans,setPlans]=useState<LearningPlan[]>([]),[tasks,setTasks]=useState<LearningTask[]>([]),[attempts,setAttempts]=useState<LearningAttempt[]>([]),[roster,setRoster]=useState<Roster[]>([]),[modules,setModules]=useState<Module[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[selected,setSelected]=useState(''),[helpOnly,setHelpOnly]=useState(false),[reportShareRevision,setReportShareRevision]=useState(0);
 const [prepare,setPrepare]=useState(''),[writing,setWriting]=useState(false),[focusedTask,setFocusedTask]=useState('');
 const [handoffProblem,setHandoffProblem]=useState(''),[focusPlan,setFocusPlan]=useState(false),[focusPrepare,setFocusPrepare]=useState(false);
 const handoffApplied=useRef(false);
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer);},[]);const writeLock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const acquireWrite=useCallback(()=>{if(writeLock.current||!active.current)return false;writeLock.current=true;setWriting(true);return true;},[]);
 const releaseWrite=useCallback(()=>{writeLock.current=false;if(active.current)setWriting(false);},[]);
 const currentWorkspace=useCallback(()=>active.current,[]);
 const formDetails=useRef<HTMLDetailsElement>(null),planDetails=useRef<HTMLElement>(null);
 useEffect(()=>{
  let active=true;const current=()=>active;
  setLoading(true);setError('');setHandoffProblem('');
  setPlans([]);setModules([]);setRoster([]);setTasks([]);setAttempts([]);
  if(!allowed||!user){setLoading(false);return()=>{active=false;};}
  void(async()=>{try{
   const m=verifyLearningModules(await allRows<Module>(()=>{let q=db.from('modules').select('id,title,tenant_id,lecturer_id').eq('tenant_id',user.tenantId);if(teacher)q=q.eq('lecturer_id',user.id);if(moduleFilter)q=q.eq('id',moduleFilter);return q;},current),user,teacher,moduleFilter);
   if(!current())return;
   const raw=teacher&&m.length?await db.rpc('get_unipathway_tuition_roster'):null;
   if(teacher&&m.length&&(!raw||raw.error||!Array.isArray(raw.data)))throw Error('Teaching roster could not be verified');
   const r=teacher?scopedTeachingRoster(raw?.data??[],m,user.id):[];
   const p=verifyIndividualPlans(await byIds<LearningPlan>(m.map(row=>row.id),group=>{const q=db.from('unipathway_learning_plans').select('*').in('module_id',group);return teacher?q:q.eq('student_id',user.id);},current),m,r,user,teacher);
   const ts=verifyLearningTasks(await byIds<LearningTask>(p.map(row=>row.id),group=>db.from('unipathway_learning_tasks').select('*').in('plan_id',group),current),p);
   const ats=verifyLearningAttempts(await byIds<LearningAttempt>(ts.map(row=>row.id),group=>db.from('unipathway_learning_attempts').select('*').in('task_id',group),current),ts);
   if(current()){
    let destination:ReturnType<typeof resolveLearningHandoff>=null;
    const requested=!handoffApplied.current&&(initialHandoff.planId||initialHandoff.taskId||initialHandoff.studentId||initialHandoff.invalid);
    if(!handoffApplied.current){try{destination=resolveLearningHandoff(initialHandoff,p,ts,r,teacher);handoffApplied.current=true;}catch(cause){setHandoffProblem(cause instanceof Error?cause.message:'The requested learning record is unavailable.');}}
    setPlans(p);setModules(m);setRoster(r);setTasks(ts);setAttempts(ats);
    setSelected(old=>destination?destination.planId:requested?'':old?(p.some(x=>x.id===old)?old:''):p[0]?.id||'');
    if(destination){setPrepare(destination.prepareLearner);setFocusPrepare(!!destination.prepareLearner);setFocusedTask(destination.taskId);setFocusPlan(!!destination.planId&&!destination.taskId);}
   }
  }catch{if(current()){setPlans([]);setModules([]);setRoster([]);setTasks([]);setAttempts([]);setError('Learning records could not be verified. Retry or contact your centre.');}}
  finally{if(current())setLoading(false);}})();return()=>{active=false;};
 },[allowed,user?.id,user?.tenantId,teacher,moduleFilter,initialHandoff,refresh]);
 const revisionRows=useMemo(()=>buildRevisionPriorities(plans,tasks,attempts,now),[plans,tasks,attempts,now]);
 const revisionByTask=useMemo(()=>new Map(revisionRows.map(row=>[row.task.id,row])),[revisionRows]);
 const latestByTask=useMemo(()=>latestLearningAttempts(attempts),[attempts]);
 const attemptHistory=useMemo(()=>{const map=new Map<string,LearningAttempt[]>();for(const a of attempts){const list=map.get(a.task_id)||[];list.push(a);map.set(a.task_id,list);}for(const list of map.values())list.sort((a,b)=>Date.parse(b.submitted_at)-Date.parse(a.submitted_at)||b.id.localeCompare(a.id));return map;},[attempts]);
 const summaries=useMemo(()=>individualLearningSummaries(plans,tasks,attempts),[plans,tasks,attempts]);
 const cohort=useMemo(()=>cohortLearningRows(roster,plans,summaries),[roster,plans,summaries]);
 const reload=()=>{if(active.current){setNow(Date.now());setRefresh(v=>v+1);}},plan=plans.find(p=>p.id===selected),ownTasks=tasks.filter(t=>t.plan_id===selected).sort((a,b)=>a.position-b.position),summary=plan?summaries.get(plan.id):undefined,next=revisionRows.find(row=>row.plan.id===selected&&['reinforcement','guided_practice','retention_due','new_practice'].includes(row.kind))?.task;
 const scopedModule=plan&&modules.find(m=>m.id===plan.module_id&&m.tenant_id===user?.tenantId);
 const pending=attempts.filter(a=>!a.outcome),help=pending.filter(a=>a.help_requested);
 const name=(p:LearningPlan)=>`${modules.find(m=>m.id===p.module_id)?.title||'Module'}${teacher?' · '+(roster.find(r=>r.student_id===p.student_id&&r.module_id===p.module_id)?.student_name||p.student_id):''}`;
 const moduleNames=useMemo(()=>new Map(modules.map(row=>[row.id,row.title])),[modules]);
 const learnerNames=useMemo(()=>new Map(roster.map(row=>[learnerModuleKey(row.student_id,row.module_id),row.student_name])),[roster]);
 const openPractice=(planId:string,taskId:string)=>{
  if(writeLock.current||loading||error||!plans.some(row=>row.id===planId)||!tasks.some(row=>row.id===taskId&&row.plan_id===planId))return;
  if(selected&&selected!==planId&&!window.confirm('Open another individual plan? Unsaved entries in the current plan will not be transferred.'))return;
  setHelpOnly(false);setSelected(planId);setFocusedTask(taskId);
 };
 useEffect(()=>{
  if(!focusedTask||loading||!tasks.some(row=>row.id===focusedTask&&row.plan_id===selected))return;
  const frame=requestAnimationFrame(()=>{
   const target=document.getElementById('learning-activity-'+encodeURIComponent(focusedTask));
   if(target){target.focus({preventScroll:true});target.scrollIntoView?.({block:'start',behavior:'auto'});}
   setFocusedTask('');
  });
  return()=>cancelAnimationFrame(frame);
 },[focusedTask,selected,loading,tasks]);
 useEffect(()=>{
  if(loading||!focusPlan||!selected)return;
  const frame=requestAnimationFrame(()=>{planDetails.current?.focus({preventScroll:true});planDetails.current?.scrollIntoView?.({block:'start',behavior:'auto'});setFocusPlan(false);});
  return()=>cancelAnimationFrame(frame);
 },[loading,focusPlan,selected]);
 useEffect(()=>{
  if(loading||!focusPrepare||!formDetails.current)return;
  formDetails.current.open=true;
  const frame=requestAnimationFrame(()=>{formDetails.current?.querySelector('summary')?.focus({preventScroll:true});formDetails.current?.scrollIntoView?.({block:'start',behavior:'auto'});setFocusPrepare(false);});
  return()=>cancelAnimationFrame(frame);
 },[loading,focusPrepare]);
 if(!allowed)return <DashboardLayout title={teacher?'Tuition teaching desk':'My learning plan'}><p role={authLoading?'status':'alert'}>{authLoading?'Verifying learning access…':teacher?'An active lecturer role and assigned centre are required. Centre leaders use Tuition progress.':'An active student role and assigned centre are required.'}</p></DashboardLayout>;
 return <DashboardLayout title={teacher?'Tuition teaching desk':'My learning plan'} subtitle="Individual practice, tutor support and demonstrated skills"><ModuleJourney moduleId={moduleFilter} teacher={teacher}/>
 <p className="mb-4 text-sm text-muted-foreground">Practice feedback supports learning. It is separate from official coursework, IQA approval and released grades. Tutors record diagnostic evidence and review your work; completing an activity alone does not prove understanding.</p>
 <Button variant="outline" disabled={loading||writing} onClick={()=>{if(!writeLock.current)reload();}}>Refresh learning plans</Button>{loading&&<p role="status">Loading your learning workspace…</p>}{error&&<p role="alert" className="mt-3 text-destructive">{error}</p>}
 {!loading&&!error&&<LearningWriteContext.Provider value={{writing,acquire:acquireWrite,release:releaseWrite,current:currentWorkspace}}>
 {handoffProblem&&<section role="alert" className="my-4 space-y-3 rounded-xl border border-destructive p-4"><p>{handoffProblem} Choose from the verified learning records to continue.</p><Button variant="outline" disabled={writing} onClick={clearHandoff}>Show available learning plans</Button></section>}
 {teacher&&<><CohortLearningDesk rows={cohort} disabled={writing} onOpen={id=>{if(writeLock.current)return;setHelpOnly(false);setSelected(id);requestAnimationFrame(()=>planDetails.current?.scrollIntoView?.({block:'start',behavior:'auto'}));}} onPrepare={row=>{if(writeLock.current)return;setPrepare(learnerModuleKey(row.student_id,row.module_id));setFocusPrepare(true);}}/><CohortPracticeDesk modules={modules} roster={roster} plans={plans} initialModule={moduleFilter} initialObjective={initialObjective} disabled={writing} acquire={acquireWrite} release={releaseWrite} current={currentWorkspace} onComplete={reload}/><section className="my-4 rounded-xl border p-4"><h2 className="font-semibold">Tutor attention</h2><p>{help.length} help requests · {pending.length} attempts awaiting review</p><label className="flex gap-2 mt-2"><input type="checkbox" checked={helpOnly} disabled={writing} onChange={e=>{if(writeLock.current)return;setHelpOnly(e.target.checked);setSelected('');}}/>Show learners requesting help</label></section><details ref={formDetails} className="my-4 rounded-xl border p-4"><summary className="cursor-pointer font-semibold">Create or open an individual plan</summary><PlanForm key={prepare} preselected={prepare} roster={roster} saved={id=>{setSelected(id);setHelpOnly(false);reload();}}/></details></>}
 {!!plans.length&&<RevisionPriorityDesk rows={revisionRows} teacher={teacher} moduleTitle={id=>moduleNames.get(id)||'Module'} learnerName={(student,module)=>learnerNames.get(learnerModuleKey(student,module))||'Learner'} onOpen={openPractice} disabled={writing}/>}
 {!plans.length&&<p className="my-5">{teacher?'Create a plan for an actively enrolled learner.':'Your tutor has not created a learning plan yet.'}</p>}
 {!!plans.length&&<label className="my-4 block">Learning plan<select className={field} value={selected} disabled={writing} onChange={e=>{if(!writeLock.current)setSelected(e.target.value);}}><option value="">Choose a plan</option>{plans.filter(p=>!helpOnly||help.some(a=>tasks.some(t=>t.id===a.task_id&&t.plan_id===p.id))).map(p=><option key={p.id} value={p.id}>{name(p)}</option>)}</select></label>}
 {plan&&<><section ref={planDetails} tabIndex={-1} className="my-4 scroll-mt-24 rounded-xl border bg-primary/5 p-3 sm:p-5"><h2 className="text-lg font-bold">{name(plan)}</h2><p className="mt-2 whitespace-pre-wrap">{plan.goal}</p><p className="mt-3 text-sm">{summary?.independent??0} of {ownTasks.length} assigned activities demonstrated independently on the latest attempt.</p>{summary&&<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[['With hints',summary.withHints],['Needs support',summary.needsSupport],['Awaiting review',summary.awaitingReview],['Not attempted',summary.unattempted]].map(([label,count])=><div key={label} className="rounded-lg border bg-card p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="text-lg font-semibold">{count}</p></div>)}</div>}{!teacher&&<p className="mt-2 font-semibold">{next?`Suggested next activity: ${next.skill}`:ownTasks.length?'Your tutor will review pending work or set your next challenge.':'Your tutor is preparing your first activity.'}</p>}<Link className="mt-3 inline-block underline" to={`${teacher?'/lecturer':'/student'}/classroom?module=${encodeURIComponent(plan.module_id)}`}>Open module classes</Link></section>
 {reportsEnabled&&scopedModule&&(teacher?scopedModule.lecturer_id===user?.id:plan.student_id===user?.id)&&<TuitionReports plan={plan.id} view={teacher?'tutor':'learner'}/>}
 {!writing&&reportsEnabled&&!teacher&&scopedModule&&plan.student_id===user?.id&&<TuitionReportSharing plan={plan.id} key={`${plan.id}:${reportShareRevision}`}/>}
 {teacher?<details className="my-4 rounded-xl border p-4"><summary className="cursor-pointer font-semibold">Record a diagnostic and assign practice</summary><TaskForm key={plan.id} plan={plan.id} moduleId={plan.module_id} initialObjective={plan.module_id===moduleFilter?initialObjective:''} saved={reload}/></details>:<Sharing key={plan.id} plan={plan.id} onChanged={reportsEnabled?()=>setReportShareRevision(value=>value+1):undefined}/>}
 {ownTasks.map(t=>{const latest=latestByTask.get(t.id),priority=revisionByTask.get(t.id);return <article key={t.id} id={'learning-activity-'+encodeURIComponent(t.id)} tabIndex={-1} className="my-4 min-w-0 scroll-mt-24 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><h3 className="font-bold">{t.position}. {t.skill}</h3><p className="mt-2 text-sm">Starting point: {learningLabels[t.baseline]} · Latest: {latest?.outcome?learningLabels[latest.outcome]:latest?'Awaiting tutor review':'No practice reviewed yet'}</p><details className="mt-2"><summary>Diagnostic evidence</summary><p className="whitespace-pre-wrap text-sm">{t.diagnostic_evidence}</p></details><p className="my-4 whitespace-pre-wrap">{t.instruction}</p>
 {(attemptHistory.get(t.id)||[]).map(a=><section key={a.id} className="my-3 rounded-lg bg-secondary/40 p-3"><p className="text-xs">{new Date(a.submitted_at).toLocaleString()}{a.help_requested?' · Help requested':''}</p><p className="mt-2 whitespace-pre-wrap text-sm">{a.response||'Learner requested help before attempting this activity.'}</p>{a.outcome?<><p className="mt-2 font-semibold">{learningLabels[a.outcome]}</p><p className="whitespace-pre-wrap text-sm">{a.feedback}</p></>:teacher?<ReviewForm attempt={a.id} saved={reload}/>:<p className="mt-2 text-sm">Your tutor will review this attempt.</p>}</section>)}
 {!teacher&&priority?.kind==='verify_evidence'&&<p role="status" className="text-sm">Ask your tutor to verify this activity’s review record before sending further practice.</p>}
 {!teacher&&priority?.kind!=='verify_evidence'&&(!latest||latest.outcome)&&<AttemptForm key={`${t.id}:${latest?.id}`} task={t.id} saved={reload}/>}</article>;})}</>}
 </LearningWriteContext.Provider>}
 </DashboardLayout>;
}
type LearningWriteLease={writing:boolean;acquire:()=>boolean;release:()=>void;current:()=>boolean};
const LearningWriteContext=createContext<LearningWriteLease|null>(null);
class LearningInputIssue extends Error {}
function MutationForm({children,run,onSaved,label='Save'}:{children:React.ReactNode;run:(form:FormData)=>Promise<unknown>;onSaved:(receipt:unknown)=>void;label?:string}){
 const lease=useContext(LearningWriteContext);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false);
 const pending=useRef<FormData|null>(null),lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 return <form className="mt-4 space-y-3" onSubmit={async e=>{
  e.preventDefault();if(lock.current||!lease?.acquire())return;
  lock.current=true;const retry=!!pending.current;const data=pending.current||new FormData(e.currentTarget);pending.current=data;setBusy(true);setError('');
  try{const receipt=await run(data);if(mounted.current&&lease.current()){pending.current=null;onSaved(receipt);}}
  catch(cause){if(mounted.current&&lease.current()){if(!retry&&cause instanceof LearningInputIssue){pending.current=null;setUncertain(false);setError(cause.message);}else{setUncertain(true);setError('Save could not be confirmed. Your original entries and request are retained. Retry the same request, or refresh to check the recorded state.');}}}
  finally{lock.current=false;lease.release();if(mounted.current)setBusy(false);}
 }}>
 <fieldset disabled={busy||uncertain||!!lease?.writing} className="space-y-3">{children}</fieldset>
 <Button type="submit" disabled={busy||!!lease?.writing}>{busy?'Saving…':label}</Button>
 {error&&<p role="alert" className="text-destructive">{error}</p>}
 </form>;
}
async function verifiedLearningReceipt(table:string,receipt:unknown,expected:Record<string,unknown>){
 if(!labReceiptId(receipt))throw Error('Unconfirmed learning receipt');
 const result=await db.from(table).select(['id',...Object.keys(expected)].join(',')).eq('id',receipt).limit(2);
 if(result.error||!Array.isArray(result.data)||result.data.length!==1||result.data[0]?.id!==receipt||Object.entries(expected).some(([key,value])=>result.data[0]?.[key]!==value))throw Error('Learning receipt does not match the requested record');
 return receipt;
}
async function rpc(name:string,args:Record<string,unknown>){const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data;}
function TextField({name,label,min=15,max=4000}:{name:string;label:string;min?:number;max?:number}){return <label className="block text-sm">{label}<textarea name={name} className={field} required minLength={min} maxLength={max} rows={3}/></label>;}
function PlanForm({roster,saved,preselected}:{roster:Roster[];saved:(id:string)=>void;preselected:string}){return <MutationForm onSaved={receipt=>{if(typeof receipt==='string')saved(receipt);}} label="Create or open plan" run={async f=>{const r=roster.find(row=>learnerModuleKey(row.student_id,row.module_id)===f.get('learner'));if(!r)throw Error();const id=await rpc('create_unipathway_learning_plan',{p_module:r.module_id,p_student:r.student_id,p_goal:f.get('goal')});return verifiedLearningReceipt('unipathway_learning_plans',id,{module_id:r.module_id,student_id:r.student_id});}}><label className="block text-sm">Enrolled learner<select name="learner" className={field} required defaultValue={preselected}><option value="">Choose learner and module</option>{roster.map(r=><option key={learnerModuleKey(r.student_id,r.module_id)} value={learnerModuleKey(r.student_id,r.module_id)}>{r.module_title} · {r.student_name}</option>)}</select></label><TextField name="goal" label="Agreed learning goal" min={10} max={2000}/><p className="text-xs">If a plan already exists, it is reopened without overwriting its goal.</p></MutationForm>;}
function TaskForm({plan,moduleId,initialObjective,saved}:{plan:string;moduleId:string;initialObjective:string;saved:()=>void}){
 const {user}=useAuth();const lease=useContext(LearningWriteContext);
 const [id]=useState(()=>crypto.randomUUID()),[skill,setSkill]=useState('');
 const [source,setSource]=useState<{entry:TeachingObjective;approach:PracticeApproach}|null>(null);
 return <MutationForm onSaved={saved} label="Assign reviewed activity" run={async f=>{
  const taskSkill=String(f.get('skill')||'').trim(),baseline=String(f.get('baseline')||''),diagnostic=String(f.get('diagnostic')||'').trim(),authored=String(f.get('instruction')||'').trim();
  if(taskSkill.length<3||taskSkill.length>160||!Object.prototype.hasOwnProperty.call(learningLabels,baseline)||diagnostic.length<15||diagnostic.length>4000||authored.length<15||authored.length>6000)throw new LearningInputIssue('Record a skill, the actual diagnostic evidence and a specific activity within the field limits.');
  let instruction=authored;
  if(source){
   try{instruction=reviewedPracticeInstruction(source.entry,source.approach,authored);if(!user||!lease)throw Error('Teacher unavailable');await confirmReviewedObjective(user,moduleId,source.entry,lease.current);}
   catch{throw new LearningInputIssue('The shared curriculum reference or activity could not be verified. Recheck the objective and task length before assigning. No task has been sent by this validation.');}
  }
  if(!lease?.current())throw Error('Workspace changed');
  const receipt=await rpc('add_unipathway_learning_task',{p_plan:plan,p_id:id,p_skill:taskSkill,p_baseline:baseline,p_diagnostic:diagnostic,p_instruction:instruction});
  if(receipt!==id)throw Error('Unexpected task receipt');
  return verifiedLearningReceipt('unipathway_learning_tasks',receipt,{plan_id:plan,skill:taskSkill,baseline,diagnostic_evidence:diagnostic,instruction});
 }}>
 <ReviewedObjectivePicker moduleId={moduleId} mode="individual" initialObjective={initialObjective} disabled={!!lease?.writing} onApply={(entry,approach)=>{
  const next=individualPracticeDraft(entry,approach).skill;
  if(skill&&skill!==next&&!window.confirm('Use this shared curriculum objective as the skill label? Your diagnostic notes and activity wording will remain unchanged.'))return;
  setSource({entry,approach});setSkill(next);
 }}/>
 {source&&<section aria-label="Selected practice curriculum reference" className="space-y-2 rounded-lg border p-3 [overflow-wrap:anywhere]"><p className="text-sm font-semibold">{practiceApproaches[source.approach].label}</p><p className="text-xs whitespace-pre-wrap">{objectiveSource(source.entry)}</p><p className="text-sm">{practiceApproaches[source.approach].guidance}</p><p className="text-xs text-muted-foreground">The reference and approach will be saved with the actual tutor-authored activity. They do not establish the learner’s mastery.</p><Button type="button" variant="outline" onClick={()=>setSource(null)}>Remove curriculum reference</Button></section>}
 <label className="block">Skill or curriculum outcome<input className={field} name="skill" required minLength={3} maxLength={160} value={skill} readOnly={!!source} onChange={e=>setSkill(e.target.value)}/></label>
 <label className="block">Observed starting point<select name="baseline" className={field}>{Object.entries(learningLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <TextField name="diagnostic" label="Assessment evidence, date and observations"/>
 <TextField name="instruction" label="Original practice task and what the learner should demonstrate" max={6000}/>
 {source&&<p className="text-xs text-muted-foreground">Write a concrete example, question or practical challenge and success criteria. The combined activity and source reference must fit within 6,000 characters. No diagnostic observations have been generated for you.</p>}
 </MutationForm>;
}
function AttemptForm({task,saved}:{task:string;saved:()=>void}){const [id]=useState(()=>crypto.randomUUID());return <MutationForm onSaved={saved} label="Send work or request help" run={async f=>{const response=String(f.get('response')||'').trim(),help=f.get('help')==='on';const receipt=await rpc('submit_unipathway_learning_attempt',{p_task:task,p_id:id,p_response:response,p_help:help});if(receipt!==id)throw Error('Unexpected attempt receipt');return verifiedLearningReceipt('unipathway_learning_attempts',receipt,{task_id:task,response,help_requested:help});}}><label className="block">Your working and explanation<textarea name="response" className={field} maxLength={12000} rows={4}/></label><label className="flex gap-2"><input type="checkbox" name="help"/>I need tutor help</label><p className="text-xs">Explain your work in at least 10 characters, or request help. You can submit another attempt after tutor review.</p></MutationForm>;}
function ReviewForm({attempt,saved}:{attempt:string;saved:()=>void}){const {user}=useAuth();return <MutationForm onSaved={saved} label="Confirm teaching review" run={async f=>{const outcome=String(f.get('outcome')||''),feedback=String(f.get('feedback')||'').trim();await rpc('review_unipathway_learning_attempt',{p_attempt:attempt,p_outcome:outcome,p_feedback:feedback});return verifiedLearningReceipt('unipathway_learning_attempts',attempt,{outcome,feedback,reviewed_by:user?.id});}}><label className="block">Observed understanding<select name="outcome" className={field}>{Object.entries(learningLabels).filter(([v])=>v!=='not_assessed').map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><TextField name="feedback" label="Evidence observed and next steps for the learner"/><p className="text-xs">Confirm independent understanding only when you have checked the learner's reasoning. This review becomes an immutable record.</p></MutationForm>;}
function Sharing({plan,onChanged}:{plan:string;onChanged?:()=>void}){const [options,setOptions]=useState<Array<{id:string;name:string;shared:boolean;verified:boolean}>>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);useEffect(()=>{let active=true;void rpc('get_unipathway_learning_share_options',{p_plan:plan}).then(data=>{if(active)setOptions(data||[]);}).catch(()=>{if(active)setError('Sharing permissions could not be loaded.');});return()=>{active=false;};},[plan]);return <section className="my-4 rounded-lg border p-4"><h3 className="font-semibold">Parent progress sharing</h3><p className="text-sm">Optional: share this plan's goal, skill names and reviewed progress with a verified guardian. Your answers, diagnostic notes and tutor feedback remain private.</p>{options.map(o=><label key={o.id} className="mt-2 flex gap-2"><input type="checkbox" checked={o.shared} disabled={busy||(!o.verified&&!o.shared)} onChange={async e=>{const checked=e.target.checked;setBusy(true);setError('');try{await rpc('set_unipathway_learning_share',{p_plan:plan,p_link:o.id,p_share:checked});setOptions(await rpc('get_unipathway_learning_share_options',{p_plan:plan})||[]);onChanged?.();}catch{setError('Sharing change was not confirmed. Reload to check permission.');}finally{setBusy(false);}}}/>{o.name}{!o.verified?' (awaiting verification)':''}</label>)}{error&&<p role="alert">{error}</p>}</section>;}
