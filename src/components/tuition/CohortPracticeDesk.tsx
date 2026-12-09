import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import ReviewedObjectivePicker from '@/components/learning/ReviewedObjectivePicker';
import {matchesLocalSearch} from '@/lib/localSearch';
import {learningWorkspaceAllowed,learnerModuleKey,type LearningModule,type TeachingRosterRow} from '@/lib/learning/cohortLearning';
import {maxCohortPracticeLearners,prepareCohortPracticeBatch,runCohortPracticeBatch,type CohortPracticeBatch,type CohortPracticeProgress} from '@/lib/learning/cohortPractice';
import {practiceApproaches,type PracticeApproach,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';
import {learningLabels,type LearningPlan} from '@/lib/tuitionLearning';
import {emptyStructuredDiagnostic,formatStructuredDiagnostic,type StructuredDiagnosticEvidence} from '@/lib/learning/structuredDiagnostic';
import {StructuredDiagnosticFields,StructuredDiagnosticSummary} from '@/components/tuition/StructuredDiagnosticFields';

type Props={
 modules:LearningModule[];roster:TeachingRosterRow[];plans:LearningPlan[];
 initialModule?:string;initialObjective?:string;disabled?:boolean;
 acquire:()=>boolean;release:()=>void;current:()=>boolean;onComplete:()=>void;
};
type LearnerDraft={planId:string;approach:PracticeApproach;baseline:string;diagnostic:StructuredDiagnosticEvidence};
const emptyActivities=():Record<PracticeApproach,string>=>({reinforcement:'',guided:'',extension:''});
const field='mt-1 block min-h-11 w-full rounded-lg border bg-background p-2 text-sm';
const progressLabels={pending:'Not assigned yet',confirmed:'Assignment confirmed',uncertain:'Needs confirmation'};

export default function CohortPracticeDesk(props:Props){
 const {user,loading}=useAuth();
 if(!learningWorkspaceAllowed(user,true,loading))return null;
 return <Preparation key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles])} {...props}/>;
}

function Preparation({modules,roster,plans,initialModule='',initialObjective,disabled=false,acquire,release,current,onComplete}:Props){
 const {user}=useAuth();
 const controlId=useId();
 const assigned=useMemo(()=>modules.filter(m=>m.tenant_id===user?.tenantId&&m.lecturer_id===user?.id),[modules,user?.tenantId,user?.id]);
 const [open,setOpen]=useState(false),[moduleId,setModuleId]=useState(()=>assigned.some(m=>m.id===initialModule)?initialModule:'');
 const [objective,setObjective]=useState<TeachingObjective|null>(null),[defaultApproach,setDefaultApproach]=useState<PracticeApproach>('guided');
 const [activities,setActivities]=useState(emptyActivities),[selected,setSelected]=useState<Record<string,LearnerDraft>>({});
 const [query,setQuery]=useState(''),[page,setPage]=useState(0),[clearReview,setClearReview]=useState(false);
 const [batch,setBatch]=useState<CohortPracticeBatch|null>(null),[progress,setProgress]=useState<CohortPracticeProgress[]>([]);
 const [busy,setBusy]=useState(false),[attempted,setAttempted]=useState(false),[started,setStarted]=useState(false),[error,setError]=useState(''),[partialReview,setPartialReview]=useState(false);
 const busyRef=useRef(false),held=useRef(false),mounted=useRef(true),attemptedRef=useRef(false);
 const possibleWrites=useRef(new Set<string>());
 const reviewHeading=useRef<HTMLHeadingElement>(null);
 const releaseRef=useRef(release);releaseRef.current=release;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(held.current){held.current=false;releaseRef.current();}};},[]);
 const currentWorkspace=()=>mounted.current&&current()&&!!user&&learningWorkspaceAllowed(user,true);
 const externalLock=disabled&&!held.current,editingDisabled=externalLock||!!batch||busy;
 const byPair=useMemo(()=>new Map(plans.map(p=>[learnerModuleKey(p.student_id,p.module_id),p])),[plans]);
 const moduleRows=useMemo(()=>roster.filter(r=>r.module_id===moduleId).map(r=>({...r,plan:byPair.get(learnerModuleKey(r.student_id,r.module_id))||null})),[roster,moduleId,byPair]);
 const selectedRows=moduleRows.filter(r=>r.plan&&selected[r.plan.id]);
 const selectedCount=Object.keys(selected).length;
 const filtered=moduleRows.filter(r=>matchesLocalSearch(r.student_name,query));
 const lastPage=Math.max(0,Math.ceil(filtered.length/12)-1),currentPage=Math.min(page,lastPage);
 const usedApproaches=new Set<PracticeApproach>(selectedCount?Object.values(selected).map(r=>r.approach):[defaultApproach]);
 const updateLearner=(planId:string,update:Partial<LearnerDraft>)=>{
  if(editingDisabled)return;
  setSelected(old=>old[planId]?{...old,[planId]:{...old[planId],...update}}:old);setError('');
 };
 const discard=()=>{
  if(held.current||busyRef.current)return;
  setObjective(null);setActivities(emptyActivities());setSelected({});setQuery('');setPage(0);setClearReview(false);setError('');
 };
 const review=()=>{
  if(busyRef.current||batch||externalLock||!currentWorkspace()||!user||!objective)return;
  try{
   const frozen=prepareCohortPracticeBatch({actor:user,modules,roster,plans,moduleId,objective,activities,learners:Object.values(selected).map(draft=>({...draft,diagnostic:formatStructuredDiagnostic(draft.diagnostic)}))});
   if(!acquire()){setError('Another learning change is pending. Finish it before reviewing these assignments.');return;}
   held.current=true;attemptedRef.current=false;possibleWrites.current.clear();setAttempted(false);setStarted(false);setPartialReview(false);setError('');setBatch(frozen);
   setProgress(frozen.assignments.map(a=>({requestId:a.requestId,status:'pending'})));
   requestAnimationFrame(()=>reviewHeading.current?.focus());
  }catch(cause){setError(cause instanceof Error?cause.message:'Check the objective, activity and each learner’s diagnostic before review.');}
 };
 const backToEditing=()=>{
  if(busyRef.current||attemptedRef.current)return;
  setBatch(null);setProgress([]);setError('');
  if(held.current){held.current=false;release();}
 };
 const run=async()=>{
  if(busyRef.current||!held.current||!batch||!user||!currentWorkspace())return;
  busyRef.current=true;setBusy(true);setPartialReview(false);setError('');
  setAttempted(true);
  const updateProgress=(rows:CohortPracticeProgress[])=>{
   if(!currentWorkspace())return;
   // The runner marks a write before sending it. A confirmed readback also
   // locks this exact batch, even when this invocation needed no new write.
   for(const row of rows)if(row.writeAttempted)possibleWrites.current.add(row.requestId);
   if(rows.some(row=>row.writeAttempted||row.status==='confirmed')){attemptedRef.current=true;setStarted(true);}
   setProgress(rows);
  };
  try{
   const result=await runCohortPracticeBatch(batch,user,currentWorkspace,updateProgress);
   updateProgress(result);
  }catch{
   if(currentWorkspace())setError('The batch could not be fully confirmed. The reviewed assignments are retained. Resume to check the same request references.');
  }finally{busyRef.current=false;if(mounted.current)setBusy(false);}
 };
 const completeProgress=!!batch&&progress.length===batch.assignments.length&&batch.assignments.every(a=>progress.filter(r=>r.requestId===a.requestId).length===1);
 const allConfirmed=completeProgress&&progress.every(r=>r.status==='confirmed');
 const confirmed=progress.filter(r=>r.status==='confirmed').length;
 const canFinishPartial=completeProgress&&!busy&&confirmed>0&&!allConfirmed&&progress.every(row=>row.status==='confirmed'||(!row.writeAttempted&&!possibleWrites.current.has(row.requestId)));
 const clearCompletedBatch=()=>{
  setBatch(null);setProgress([]);setSelected({});setActivities(emptyActivities());setObjective(null);setAttempted(false);setStarted(false);setPartialReview(false);attemptedRef.current=false;possibleWrites.current.clear();setError('');
  if(held.current){held.current=false;release();}
  onComplete();
 };
 const finish=()=>{if(!busyRef.current&&held.current&&allConfirmed&&currentWorkspace())clearCompletedBatch();};
 const finishPartial=()=>{if(!busyRef.current&&held.current&&partialReview&&canFinishPartial&&currentWorkspace())clearCompletedBatch();};
 return <section aria-label="Cohort practice preparation" className="my-4 min-w-0 space-y-4 rounded-2xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]">
 <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 max-w-3xl"><h2 className="text-xl font-semibold">Prepare practice for a teaching group</h2><p className="mt-2 text-sm text-muted-foreground">Choose existing individual plans, record each learner’s observed starting point and assign a suitable activity. Practice assignments remain separate from formal grades.</p></div><Button type="button" variant="outline" className="min-h-11 whitespace-normal text-left" disabled={externalLock||!!batch} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close cohort preparation':'Prepare cohort practice'}</Button></div>
 {open&&<>
 {error&&<p role="alert" className="rounded-lg border border-destructive p-3 text-sm text-destructive">{error}</p>}
 {!batch?<>
 <label className="block text-sm font-medium">Practice module<select className={field} value={moduleId} disabled={editingDisabled||!!objective||selectedCount>0} onChange={e=>{setModuleId(e.target.value);setSelected({});setQuery('');setPage(0);setError('');}}><option value="">Choose an assigned module</option>{assigned.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
 {!assigned.length&&<p className="text-sm">No assigned teaching module is available.</p>}
 {moduleId&&!objective&&<ReviewedObjectivePicker moduleId={moduleId} mode="individual" initialObjective={initialObjective} disabled={editingDisabled} onApply={(entry,approach)=>{if(editingDisabled)return;setObjective(entry);setDefaultApproach(approach);setError('');}}/>}
 {objective&&<>
 <div className="space-y-2 rounded-xl border p-3"><h3 className="font-semibold">{objective.objective.objective_code} — {objective.objective.topic}</h3><p className="text-sm text-muted-foreground">{objective.syllabus.awarding_body} · {objective.syllabus.subject} · {objective.syllabus.specification_version}</p><p className="whitespace-pre-wrap text-sm">{objective.objective.objective_text}</p>{objective.objective.requires_supervised_practical&&<p className="text-sm font-medium">Supervised practical evidence is required. Written practice alone does not establish competence.</p>}<Button type="button" variant="ghost" className="min-h-11" disabled={editingDisabled} onClick={()=>setClearReview(true)}>Clear preparation</Button>
 {clearReview&&<div role="group" aria-label="Clear unsaved preparation" className="space-y-2 rounded-lg border p-3"><p className="text-sm">Clear this objective, authored activities and selected learners’ unsaved diagnostics?</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" className="min-h-11" onClick={()=>setClearReview(false)}>Keep preparation</Button><Button type="button" variant="destructive" className="min-h-11 whitespace-normal" onClick={discard}>Clear preparation and start again</Button></div></div>}
 </div>
 <div className="space-y-3"><h3 className="font-semibold">1. Write the actual practice activities</h3><p className="text-sm text-muted-foreground">Write the exercise, permitted resources and what learners should demonstrate for each approach you use. The source objective will be included in every assignment.</p>{(Object.entries(practiceApproaches) as [PracticeApproach,{label:string;guidance:string}][]).filter(([key])=>usedApproaches.has(key)).map(([key,option])=><div key={key}><label className="block text-sm font-medium">{option.label} activity<Textarea className="mt-1 min-h-28 text-sm" rows={4} aria-describedby={controlId+'-'+key+'-guidance'} value={activities[key]} disabled={editingDisabled} maxLength={5000} onChange={e=>{setActivities(old=>({...old,[key]:e.target.value}));setError('');}}/></label><p id={controlId+'-'+key+'-guidance'} className="mt-1 text-xs text-muted-foreground">{option.guidance}</p></div>)}</div>
 <div className="space-y-3"><h3 className="font-semibold">2. Choose learners with existing plans</h3><p className="text-sm text-muted-foreground">Select up to {maxCohortPracticeLearners} learners. No learner is selected automatically. Learners without an individual plan need a goal and plan before practice can be assigned.</p><label className="block text-sm font-medium">Find learner for cohort practice<Input type="search" className="mt-1 min-h-11" maxLength={120} disabled={editingDisabled} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label><p role="status" className="text-sm">{selectedCount} learners selected · {filtered.length} of {moduleRows.length} enrolled learners match</p>
 <div className="grid gap-2 md:grid-cols-2">{filtered.slice(currentPage*12,currentPage*12+12).map(row=>{
  const plan=row.plan,isSelected=!!plan&&!!selected[plan.id];
  return <div key={row.student_id} className="min-w-0 rounded-lg border p-3"><label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" aria-label={'Select '+row.student_name} checked={isSelected} disabled={editingDisabled||!plan||(!isSelected&&selectedCount>=maxCohortPracticeLearners)} onChange={e=>{if(!plan||editingDisabled)return;const checked=e.target.checked;setSelected(old=>{if(checked){if(Object.keys(old).length>=maxCohortPracticeLearners)return old;return {...old,[plan.id]:{planId:plan.id,approach:defaultApproach,baseline:'not_assessed',diagnostic:emptyStructuredDiagnostic()}};}const next={...old};delete next[plan.id];return next;});setError('');}}/>{row.student_name}</label><p className="text-xs text-muted-foreground">{plan?'Individual plan available':'Individual plan required before assigning practice'}</p></div>;
 })}</div>{!filtered.length&&<p className="text-sm">No enrolled learners match this search.</p>}
 {filtered.length>12&&<nav aria-label="Cohort practice learner pages" className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" className="min-h-11" disabled={editingDisabled||currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous practice learners</Button><span className="text-sm">Page {currentPage+1} of {lastPage+1}</span><Button type="button" variant="outline" className="min-h-11" disabled={editingDisabled||currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>Next practice learners</Button></nav>}
 </div>
 {!!selectedCount&&<div className="space-y-3"><h3 className="font-semibold">3. Record each selected learner’s diagnostic</h3><p className="text-sm text-muted-foreground">All selected learners remain below when you search or change roster pages. Capture the exact task, learner response, support used, observed gap and next teaching step for each learner.</p>{selectedRows.map(row=>{const draft=selected[row.plan!.id];return <section key={draft.planId} aria-label={'Practice for '+row.student_name} className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-2"><h4 className="font-semibold">{row.student_name}</h4><Button type="button" variant="ghost" className="min-h-11" aria-label={'Remove '+row.student_name+' from cohort practice'} disabled={editingDisabled} onClick={()=>{setSelected(old=>{const next={...old};delete next[draft.planId];return next;});setError('');}}>Remove learner</Button></div><div className="grid gap-3 lg:grid-cols-2"><label className="block min-w-0 text-sm font-medium">Practice approach for {row.student_name}<select className={field} disabled={editingDisabled} value={draft.approach} onChange={e=>updateLearner(draft.planId,{approach:e.target.value as PracticeApproach})}>{Object.entries(practiceApproaches).map(([key,value])=><option key={key} value={key}>{value.label}</option>)}</select></label><label className="block min-w-0 text-sm font-medium">Observed starting point for {row.student_name}<select className={field} disabled={editingDisabled} value={draft.baseline} onChange={e=>updateLearner(draft.planId,{baseline:e.target.value})}>{Object.entries(learningLabels).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label></div><StructuredDiagnosticFields learnerName={row.student_name} value={draft.diagnostic} disabled={editingDisabled} onChange={diagnostic=>updateLearner(draft.planId,{diagnostic})}/></section>;})}</div>}
 <Button type="button" className="min-h-11 w-full whitespace-normal sm:w-auto" disabled={editingDisabled||!selectedCount} onClick={review}>Review individual assignments</Button>
 </>}
 </>:<section aria-label="Review cohort assignments" className="space-y-4">
 <div><h3 ref={reviewHeading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">{allConfirmed?'All individual assignments confirmed':'Review individual assignments'}</h3><p className="mt-2 text-sm">{batch.moduleTitle} · {batch.objective.objective.objective_code} — {batch.objective.objective.topic}</p><p className="mt-1 text-sm text-muted-foreground">{batch.assignments.length} separate practice assignments. Review the exact activity and diagnostic for every learner before saving.</p></div>
 <p role="status" aria-live="polite" className="rounded-lg border p-3 text-sm font-medium">{confirmed} of {batch.assignments.length} assignments confirmed{busy?' · Checking and saving individual assignments…':''}</p>
 {attempted&&!allConfirmed&&<p className="text-sm text-muted-foreground">The reviewed assignments and request references are retained. Resume checks recorded results first and uses the same references for the remaining work. Keep this workspace open while confirmation is unresolved.</p>}
 <div className="space-y-3">{batch.assignments.map(assignment=>{const row=progress.find(r=>r.requestId===assignment.requestId);return <article key={assignment.requestId} aria-label={'Assignment for '+assignment.studentName} className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-2"><h4 className="font-semibold">{assignment.studentName}</h4><p className="text-sm font-medium">{progressLabels[row?.status||'pending']}</p></div><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="font-medium">Practice approach</dt><dd>{practiceApproaches[assignment.approach].label}</dd></div><div><dt className="font-medium">Observed starting point</dt><dd>{learningLabels[assignment.baseline]||assignment.baseline}</dd></div><div className="sm:col-span-2"><dt className="font-medium">Diagnostic evidence</dt><dd className="mt-1"><StructuredDiagnosticSummary value={assignment.diagnostic}/></dd></div><div className="sm:col-span-2"><dt className="font-medium">Activity to assign</dt><dd className="mt-1 whitespace-pre-wrap">{assignment.instruction}</dd></div><div className="sm:col-span-2"><dt className="font-medium">Assignment reference</dt><dd className="mt-1 break-all font-mono text-xs">{assignment.requestId}</dd></div></dl>{row?.message&&<p className="rounded-md border p-2 text-sm">{row.message}</p>}</article>;})}</div>
 <div className="flex flex-wrap gap-2">{allConfirmed?<Button type="button" className="min-h-11 whitespace-normal" disabled={busy} onClick={finish}>Finish confirmed batch</Button>:<><Button type="button" className="min-h-11 whitespace-normal" disabled={busy} onClick={()=>{void run();}}>{busy?'Checking assignments…':attempted?'Resume remaining assignments':'Confirm and assign practice'}</Button>{!started&&<Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={backToEditing}>Back to editing</Button>}{canFinishPartial&&<Button type="button" variant="outline" className="min-h-11 whitespace-normal" onClick={()=>setPartialReview(true)}>Finish confirmed assignments only</Button>}</>}</div>
 {partialReview&&canFinishPartial&&<div role="group" aria-label="Finish confirmed assignments only" className="space-y-3 rounded-xl border p-3 sm:p-4"><h4 className="font-semibold">Leave the remaining learners unassigned?</h4><p className="text-sm">{confirmed} of {batch.assignments.length} assignments are confirmed. The remaining {batch.assignments.length-confirmed} {batch.assignments.length-confirmed===1?'learner has':'learners have'} no activity sent from the unresolved requests. Finishing now keeps the confirmed assignments and sends nothing further. Prepare a new reviewed activity later for the unassigned learners.</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" className="min-h-11" onClick={()=>setPartialReview(false)}>Keep reviewing</Button><Button type="button" className="min-h-11 whitespace-normal" onClick={finishPartial}>Finish {confirmed} confirmed {confirmed===1?'assignment':'assignments'}</Button></div></div>}
 </section>}
 </>}
 </section>;
}
