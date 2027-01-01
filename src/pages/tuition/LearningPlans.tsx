import StudyWeek from "@/components/StudyWeek";
import LearningThread from '@/components/tuition/LearningThread';
import TaskNotebook from '@/components/tuition/TaskNotebook';
import {useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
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
import PracticeEvidence from '@/components/tuition/PracticeEvidence';
import MutationForm from '@/components/tuition/LearningMutationForm';
import {LearningWriteContext} from '@/contexts/LearningWriteContext';
import {LearningInputIssue,type LearningSaveReceipt} from '@/lib/learning/learningSave';
import {buildPracticeEvidence} from '@/lib/learning/practiceEvidence';
import {resolveLearningHandoff,type LearningHandoffRequest} from '@/lib/learning/learningHandoff';
import {buildRevisionPriorities} from '@/lib/learning/revisionPriorities';
import ReviewedObjectivePicker from '@/components/learning/ReviewedObjectivePicker';
import {confirmReviewedObjective} from '@/lib/learning/reviewedObjectiveQueries';
import {individualPracticeDraft,objectiveSource,practiceApproaches,reviewedPracticeInstruction,type TeachingObjective,type PracticeApproach} from '@/lib/learning/sharedTeachingObjectives';
import {learningWorkspaceAllowed,verifyLearningModules,scopedTeachingRoster,verifyIndividualPlans,verifyLearningTasks,verifyLearningAttempts,individualLearningSummaries,cohortLearningRows,learnerModuleKey,type TeachingRosterRow as Roster,type LearningModule as Module} from '@/lib/learning/cohortLearning';
const field='mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background p-2';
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
 const [saveReceipt,setSaveReceipt]=useState<LearningSaveReceipt|null>(null);
 const handoffApplied=useRef(false);
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer);},[]);const writeLock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const acquireWrite=useCallback(()=>{if(writeLock.current||!active.current)return false;writeLock.current=true;setSaveReceipt(null);setWriting(true);return true;},[]);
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
    setNow(Date.now());setPlans(p);setModules(m);setRoster(r);setTasks(ts);setAttempts(ats);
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
 const evidenceByTask=useMemo(()=>new Map(tasks.map(task=>[task.id,buildPracticeEvidence(task.id,attemptHistory.get(task.id)||[],now)])),[tasks,attemptHistory,now]);
 const summaries=useMemo(()=>individualLearningSummaries(plans,tasks,attempts),[plans,tasks,attempts]);
 const cohort=useMemo(()=>cohortLearningRows(roster,plans,summaries),[roster,plans,summaries]);
 const reload=()=>{if(active.current){setNow(Date.now());setRefresh(v=>v+1);}},plan=plans.find(p=>p.id===selected),ownTasks=tasks.filter(t=>t.plan_id===selected).sort((a,b)=>a.position-b.position),summary=plan?summaries.get(plan.id):undefined,next=revisionRows.find(row=>row.plan.id===selected&&evidenceByTask.get(row.task.id)?.verified&&!evidenceByTask.get(row.task.id)?.pending&&['reinforcement','guided_practice','retention_due','new_practice'].includes(row.kind))?.task;
 const planEvidenceVerified=ownTasks.every(task=>evidenceByTask.get(task.id)?.verified);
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
 <nav className="my-4 flex flex-wrap gap-x-5 border-b text-sm font-semibold" aria-label="Tuition services">
 {(teacher?[['/lecturer/classroom','Classroom'],['/lecturer/quizzes','Quizzes'],['/lecturer/class-scheduler','Schedule lessons'],['/lecturer/class-release','Review recordings'],['/lecturer/guardian-support','Family support']]:[['/student/classroom','Classroom'],['/student/lesson-archive','Released recordings'],['/student/assignments','Assignments'],['/student/quizzes','Quizzes and saved attempts'],['/student/grades','Released results'],['/student/stemcoach','Check STEMCoach access'],['/student/finance','Fees and invoices'],['/student/family-sharing','Family sharing'],['/student/support','Student support'],['/student/wellbeing','Private welfare support']]).map(([path,label])=>
 <Link key={path} className="inline-flex min-h-11 items-center underline underline-offset-4" to={path} target="_blank" rel="noopener noreferrer">{label}<span className="sr-only"> (opens in a new tab)</span></Link>)}
 </nav>
 <p className="mb-4 text-sm text-muted-foreground">Practice feedback supports learning. It is separate from official coursework, IQA approval and released grades. Tutors record diagnostic evidence and review your work; completing an activity alone does not prove understanding.</p>
 <Button variant="outline" disabled={loading||writing} onClick={()=>{if(!writeLock.current)reload();}}>Refresh learning plans</Button>{loading&&<p role="status">Loading your learning workspace…</p>}{error&&<p role="alert" className="mt-3 text-destructive">{error}</p>}
 {saveReceipt&&<section role="status" aria-label="Learning save receipt" className="my-4 min-w-0 space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:p-4"><h2 className="font-semibold">Learning save confirmed</h2><p className="text-sm">{({plan:'The individual plan is ready to open.',activity:'The assigned practice activity was verified.',attempt:'Your work is recorded and can now be reviewed by your tutor.',review:'The tutor review was verified in the learning record.'})[saveReceipt.kind]}</p><p className="break-all text-xs">Record reference: <span className="font-mono">{saveReceipt.id}</span></p><Button variant="ghost" onClick={()=>setSaveReceipt(null)}>Dismiss save receipt</Button></section>}
 {!loading&&!error&&<LearningWriteContext.Provider value={{writing,acquire:acquireWrite,release:releaseWrite,current:currentWorkspace,confirmed:setSaveReceipt}}>
 {handoffProblem&&<section role="alert" className="my-4 space-y-3 rounded-xl border border-destructive p-4"><p>{handoffProblem} Choose from the verified learning records to continue.</p><Button variant="outline" disabled={writing} onClick={clearHandoff}>Show available learning plans</Button></section>}
 {teacher&&<><CohortLearningDesk rows={cohort} disabled={writing} onOpen={id=>{if(writeLock.current)return;setHelpOnly(false);setSelected(id);requestAnimationFrame(()=>planDetails.current?.scrollIntoView?.({block:'start',behavior:'auto'}));}} onPrepare={row=>{if(writeLock.current)return;setPrepare(learnerModuleKey(row.student_id,row.module_id));setFocusPrepare(true);}}/><CohortPracticeDesk modules={modules} roster={roster} plans={plans} initialModule={moduleFilter} initialObjective={initialObjective} disabled={writing} acquire={acquireWrite} release={releaseWrite} current={currentWorkspace} onComplete={reload}/><section className="my-4 rounded-xl border p-4"><h2 className="font-semibold">Tutor attention</h2><p>{help.length} help requests · {pending.length} attempts awaiting review</p><label className="flex gap-2 mt-2"><input type="checkbox" checked={helpOnly} disabled={writing} onChange={e=>{if(writeLock.current)return;setHelpOnly(e.target.checked);setSelected('');}}/>Show learners requesting help</label></section><details ref={formDetails} className="my-4 rounded-xl border p-4"><summary className="cursor-pointer font-semibold">Create or open an individual plan</summary><PlanForm key={prepare} preselected={prepare} roster={roster} saved={id=>{setSelected(id);setHelpOnly(false);reload();}}/></details></>}
 {!!plans.length&&<RevisionPriorityDesk rows={revisionRows} teacher={teacher} moduleTitle={id=>moduleNames.get(id)||'Module'} learnerName={(student,module)=>learnerNames.get(learnerModuleKey(student,module))||'Learner'} onOpen={openPractice} disabled={writing}/>}
 {!plans.length&&<p className="my-5">{teacher?'Create a plan for an actively enrolled learner.':'Your tutor has not created a learning plan yet.'}</p>}
 {!!plans.length&&<label className="my-4 block">Learning plan<select className={field} value={selected} disabled={writing} onChange={e=>{if(!writeLock.current)setSelected(e.target.value);}}><option value="">Choose a plan</option>{plans.filter(p=>!helpOnly||help.some(a=>tasks.some(t=>t.id===a.task_id&&t.plan_id===p.id))).map(p=><option key={p.id} value={p.id}>{name(p)}</option>)}</select></label>}
 {plan&&<><section ref={planDetails} tabIndex={-1} className="my-4 scroll-mt-24 rounded-xl border bg-primary/5 p-3 sm:p-5"><h2 className="text-lg font-bold">{name(plan)}</h2><p className="mt-2 whitespace-pre-wrap text-base">{plan.goal}</p><p className="mt-3 text-sm">{planEvidenceVerified?`${summary?.independent??0} of ${ownTasks.length} assigned activities demonstrated independently on the latest attempt.`:"Practice evidence needs checking before this plan’s progress totals can be shown."}</p>{summary&&planEvidenceVerified&&<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[['With hints',summary.withHints],['Needs support',summary.needsSupport],['Awaiting review',summary.awaitingReview],['Not attempted',summary.unattempted]].map(([label,count])=><div key={label} className="rounded-lg border bg-card p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="text-lg font-semibold">{count}</p></div>)}</div>}{!teacher&&<div className="mt-3 space-y-3"><p className="font-semibold">{next?`Suggested next activity: ${next.skill}`:ownTasks.length?'Your tutor will review pending work or set your next challenge.':'Your tutor is preparing your first activity.'}</p>{next&&<Button disabled={writing} onClick={()=>openPractice(plan.id,next.id)}>Open suggested activity</Button>}</div>}<Link className="mt-3 inline-block underline" to={`${teacher?'/lecturer':'/student'}/classroom?module=${encodeURIComponent(plan.module_id)}`}>Open module classes</Link></section>
 {reportsEnabled&&scopedModule&&(teacher?scopedModule.lecturer_id===user?.id:plan.student_id===user?.id)&&<fieldset disabled={writing} className="min-w-0"><TuitionReports plan={plan.id} view={teacher?'tutor':'learner'}/></fieldset>}
 {!writing&&reportsEnabled&&!teacher&&scopedModule&&plan.student_id===user?.id&&<TuitionReportSharing plan={plan.id} key={`${plan.id}:${reportShareRevision}`}/>}
 {teacher?<details className="my-4 rounded-xl border p-4"><summary className="cursor-pointer font-semibold">Record a diagnostic and assign practice</summary><TaskForm key={plan.id} plan={plan.id} moduleId={plan.module_id} initialObjective={plan.module_id===moduleFilter?initialObjective:''} saved={reload}/></details>:<Sharing key={plan.id} plan={plan.id} onChanged={reportsEnabled?()=>setReportShareRevision(value=>value+1):undefined}/>}
 {!teacher&&planEvidenceVerified&&<StudyWeek key={plan.id} disabled={writing} openTask={task=>openPractice(plan.id,task)} topics={revisionRows.filter(row=>row.plan.id===plan.id&&['reinforcement','guided_practice','retention_due','new_practice'].includes(row.kind)&&!evidenceByTask.get(row.task.id)?.pending).map(row=>({id:row.task.id,title:row.task.skill}))}/>}{ownTasks.map(t=>{const latest=latestByTask.get(t.id),priority=revisionByTask.get(t.id),evidence=evidenceByTask.get(t.id)!;return <article key={t.id} id={'learning-activity-'+encodeURIComponent(t.id)} tabIndex={-1} className="my-4 min-w-0 scroll-mt-24 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><h3 className="text-lg font-bold">{t.position}. {t.skill}</h3><p className="mt-2 text-sm">Starting point: {learningLabels[t.baseline]} · Latest: {!evidence.verified?'Practice evidence needs checking':latest?.outcome?learningLabels[latest.outcome]:latest?'Awaiting tutor review':'No practice reviewed yet'}</p><details className="mt-2"><summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Diagnostic evidence</summary><p className="whitespace-pre-wrap text-sm">{t.diagnostic_evidence}</p></details><p className="my-4 whitespace-pre-wrap text-base">{t.instruction}</p>
 {!teacher&&<TaskNotebook key={t.id} task={t.id} plan={{goal:plan.goal,skill:t.skill,activity:t.instruction,progress:evidence.verified?(latest?.outcome?learningLabels[latest.outcome]:latest?'Awaiting tutor review':learningLabels[t.baseline]):undefined,feedback:evidence.verified?latest?.feedback:null}} onSubmitted={reload} canSubmit={priority?.kind!=='verify_evidence'&&evidence.verified&&!evidence.pending&&(!latest||!!latest.outcome)}/>}
 <PracticeEvidence task={t} attempts={attemptHistory.get(t.id)||[]} teacher={teacher} now={now} reviewForm={a=><ReviewForm key={a.id} attempt={a} saved={reload}/>}/>
 {!teacher&&<p className="my-3 text-sm">Use the discussion for coursework. For a personal concern, <Link className="underline font-semibold" target="_blank" rel="noopener noreferrer" to="/student/wellbeing">contact the welfare team privately (new tab)</Link>.</p>}
 <LearningThread key={'thread-'+t.id} kind="practice" target={t.id} teacher={teacher}/>
 {!teacher&&priority?.kind==='verify_evidence'&&<p role="status" className="text-sm">Ask your tutor to verify this activity’s review record before sending further practice.</p>}
 {!teacher&&priority?.kind!=='verify_evidence'&&evidence.verified&&!evidence.pending&&(!latest||latest.outcome)&&<AttemptForm key={`${t.id}:${latest?.id}`} task={t.id} saved={reload}/>}</article>;})}</>}
 </LearningWriteContext.Provider>}
 </DashboardLayout>;
}
async function rpc(name:string,args:Record<string,unknown>){const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data;}
function TextField({name,label,min=15,max=4000}:{name:string;label:string;min?:number;max?:number}){return <label className="block text-sm">{label}<textarea name={name} className={field} required minLength={min} maxLength={max} rows={3}/></label>;}
function PlanForm({roster,saved,preselected}:{roster:Roster[];saved:(id:string)=>void;preselected:string}){return <MutationForm onSaved={receipt=>saved(receipt.id)} label="Create or open plan" prepare={f=>{
 const r=roster.find(row=>learnerModuleKey(row.student_id,row.module_id)===f.get('learner')),goal=String(f.get('goal')||'').trim();
 if(!r||goal.length<10||goal.length>2000)throw new LearningInputIssue('Choose an enrolled learner and record an agreed goal of 10–2,000 characters.');
 return {kind:'plan',table:'unipathway_learning_plans',filters:{module_id:r.module_id,student_id:r.student_id},expected:{module_id:r.module_id,student_id:r.student_id},rpc:'create_unipathway_learning_plan',args:{p_module:r.module_id,p_student:r.student_id,p_goal:goal}};
 }}><label className="block text-sm">Enrolled learner<select name="learner" className={field} required defaultValue={preselected}><option value="">Choose learner and module</option>{roster.map(r=><option key={learnerModuleKey(r.student_id,r.module_id)} value={learnerModuleKey(r.student_id,r.module_id)}>{r.module_title} · {r.student_name}</option>)}</select></label><TextField name="goal" label="Agreed learning goal" min={10} max={2000}/><p className="text-xs">If a plan already exists, it is reopened without overwriting its goal.</p></MutationForm>;}
function TaskForm({plan,moduleId,initialObjective,saved}:{plan:string;moduleId:string;initialObjective:string;saved:()=>void}){
 const {user}=useAuth();const lease=useContext(LearningWriteContext);
 const [id]=useState(()=>crypto.randomUUID()),[skill,setSkill]=useState('');
 const [source,setSource]=useState<{entry:TeachingObjective;approach:PracticeApproach}|null>(null);
 return <MutationForm onSaved={saved} label="Assign reviewed activity" prepare={f=>{
  const taskSkill=String(f.get('skill')||'').trim(),baseline=String(f.get('baseline')||''),diagnostic=String(f.get('diagnostic')||'').trim(),authored=String(f.get('instruction')||'').trim();
  if(taskSkill.length<3||taskSkill.length>160||!Object.prototype.hasOwnProperty.call(learningLabels,baseline)||diagnostic.length<15||diagnostic.length>4000||authored.length<15||authored.length>6000)throw new LearningInputIssue('Record a skill, the actual diagnostic evidence and a specific activity within the field limits.');
  if(!user||!lease?.current())throw new LearningInputIssue('Your teaching workspace is unavailable.');
  let instruction=authored;
  const selectedSource=source?structuredClone(source):null;
  if(source){
   try{instruction=reviewedPracticeInstruction(source.entry,source.approach,authored);}
   catch{throw new LearningInputIssue('The shared curriculum reference or activity could not be verified. Recheck the objective and task length before assigning. No task has been sent by this validation.');}
  }
  return {kind:'activity',table:'unipathway_learning_tasks',filters:{id,plan_id:plan},expected:{plan_id:plan,created_by:user.id,skill:taskSkill,baseline,diagnostic_evidence:diagnostic,instruction},rpc:'add_unipathway_learning_task',args:{p_plan:plan,p_id:id,p_skill:taskSkill,p_baseline:baseline,p_diagnostic:diagnostic,p_instruction:instruction},beforeSend:selectedSource?async()=>{try{await confirmReviewedObjective(user,moduleId,selectedSource.entry,lease.current);}catch{throw new LearningInputIssue('The shared curriculum reference could not be verified. Recheck the objective before assigning. No task has been sent by this validation.');}}:undefined};
 }}>
 <ReviewedObjectivePicker moduleId={moduleId} mode="individual" initialObjective={initialObjective} disabled={!!lease?.writing} onApply={(entry,approach)=>{
  const next=individualPracticeDraft(entry,approach).skill;
  if(skill&&skill!==next&&!window.confirm('Use this shared curriculum objective as the skill label? Your diagnostic notes and activity wording will remain unchanged.'))return;
  setSource({entry,approach});setSkill(next);
 }}/>
 {source&&<section aria-label="Selected practice curriculum reference" className="space-y-2 rounded-lg border p-3 [overflow-wrap:anywhere]"><p className="text-sm font-semibold">{practiceApproaches[source.approach].label}</p><p className="text-xs whitespace-pre-wrap">{objectiveSource(source.entry)}</p><p className="text-sm">{practiceApproaches[source.approach].guidance}</p><p className="text-xs text-muted-foreground">The reference and approach will be saved with the actual tutor-authored activity. They do not establish the learner’s mastery.</p><Button type="button" variant="outline" onClick={()=>setSource(null)}>Remove curriculum reference</Button></section>}
 <label className="block text-sm">Skill or curriculum outcome<input className={field} name="skill" required minLength={3} maxLength={160} value={skill} readOnly={!!source} onChange={e=>setSkill(e.target.value)}/></label>
 <label className="block text-sm">Observed starting point<select name="baseline" className={field}>{Object.entries(learningLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <TextField name="diagnostic" label="Assessment evidence, date and observations"/>
 <TextField name="instruction" label="Original practice task and what the learner should demonstrate" max={6000}/>
 {source&&<p className="text-xs text-muted-foreground">Write a concrete example, question or practical challenge and success criteria. The combined activity and source reference must fit within 6,000 characters. No diagnostic observations have been generated for you.</p>}
 </MutationForm>;
}
function AttemptForm({task,saved}:{task:string;saved:()=>void}){const [id]=useState(()=>crypto.randomUUID());return <MutationForm onSaved={saved} label="Send work or request help" prepare={f=>{
 const response=String(f.get('response')||'').trim(),help=f.get('help')==='on';
 if(response.length>12000||(!help&&response.length<10))throw new LearningInputIssue('Explain your work in at least 10 characters, or select that you need tutor help.');
 return {kind:'attempt',table:'unipathway_learning_attempts',filters:{id,task_id:task},expected:{task_id:task,response,help_requested:help},rpc:'submit_unipathway_learning_attempt',args:{p_task:task,p_id:id,p_response:response,p_help:help}};
 }}><label className="block text-sm">Your working and explanation<textarea name="response" className={field} maxLength={12000} rows={4}/></label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="help" className="h-5 w-5 shrink-0 accent-primary"/>I need tutor help</label><p className="text-xs">Use your own reasoning and a fresh example. Explain your work in at least 10 characters, or request help. You can submit another attempt after tutor review.</p></MutationForm>;}
function ReviewForm({attempt,saved}:{attempt:LearningAttempt;saved:()=>void}){const {user}=useAuth();return <MutationForm onSaved={saved} label="Confirm teaching review" prepare={f=>{
 const outcome=String(f.get('outcome')||''),feedback=String(f.get('feedback')||'').trim();
 if(!user||!['needs_support','with_hints','independent'].includes(outcome)||feedback.length<15||feedback.length>4000)throw new LearningInputIssue('Choose the understanding you observed and record 15–4,000 characters of individual evidence and next steps.');
 return {kind:'review',table:'unipathway_learning_attempts',filters:{id:attempt.id,task_id:attempt.task_id},expected:{task_id:attempt.task_id,response:attempt.response,help_requested:attempt.help_requested,submitted_at:attempt.submitted_at,outcome,feedback,reviewed_by:user.id},rpc:'review_unipathway_learning_attempt',args:{p_attempt:attempt.id,p_outcome:outcome,p_feedback:feedback}};
 }}><label className="block text-sm">Observed understanding<select name="outcome" className={field} required defaultValue=""><option value="" disabled>Choose the understanding observed</option>{Object.entries(learningLabels).filter(([v])=>v!=='not_assessed').map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><TextField name="feedback" label="Evidence observed and next steps for the learner"/><p className="text-xs">Confirm independent understanding only when you have checked the learner's reasoning. This review becomes an immutable record.</p></MutationForm>;}
function Sharing({plan,onChanged}:{plan:string;onChanged?:()=>void}){
 const lease=useContext(LearningWriteContext),mounted=useRef(true);
 const [options,setOptions]=useState<Array<{id:string;name:string;shared:boolean;verified:boolean}>>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{let active=true;void rpc('get_unipathway_learning_share_options',{p_plan:plan}).then(data=>{if(active)setOptions(data||[]);}).catch(()=>{if(active)setError('Sharing permissions could not be loaded.');});return()=>{active=false;};},[plan]);
 return <section className="my-4 rounded-lg border p-4"><h3 className="text-base font-semibold">Parent progress sharing</h3><p className="text-sm">Optional: share this plan's goal, skill names and reviewed progress with a verified guardian. Your answers, diagnostic notes and tutor feedback remain private.</p>{options.map(o=><label key={o.id} className="mt-2 flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={o.shared} disabled={busy||!!lease?.writing||(!o.verified&&!o.shared)} onChange={async e=>{
  const checked=e.target.checked;if(!lease?.acquire())return;
  const current=()=>mounted.current&&lease.current();setBusy(true);setError('');
  try{await rpc('set_unipathway_learning_share',{p_plan:plan,p_link:o.id,p_share:checked});if(!current())return;const stored=await rpc('get_unipathway_learning_share_options',{p_plan:plan});if(current()){setOptions(stored||[]);onChanged?.();}}
  catch{if(current())setError('Sharing change was not confirmed. Reload to check permission.');}
  finally{lease.release();if(current())setBusy(false);}
 }}/>{o.name}{!o.verified?' (awaiting verification)':''}</label>)}{error&&<p role="alert">{error}</p>}</section>;
}

