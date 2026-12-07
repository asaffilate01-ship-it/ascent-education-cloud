import CentreFeedbackLibrary from '@/components/assessment/CentreFeedbackLibrary';
import {allocatedAssessmentRows,assessmentRowsByIds} from '@/lib/assessment/queueRows';
import MarkHistory from '@/components/assessment/MarkHistory';
import AdvisoryMarkComparison from '@/components/assessment/AdvisoryMarkComparison';
import EvidenceReview from '@/components/assessment/EvidenceReview';
import {Input} from '@/components/ui/input';
import {useSearchParams} from 'react-router-dom';
import CourseworkFiles from '@/components/assessment/CourseworkFiles';
import {useCallback,useEffect,useRef,useState} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {toast} from 'sonner';
import {iqaWorkspaceAllowed,independentReviewAllowed,reviewRubricComplete,confirmedIqaAction} from '@/lib/assessment/iqaReviewSafety';
import {matchesLocalSearch} from '@/lib/localSearch';
import {ClipboardCheck,ShieldCheck,FileCheck} from 'lucide-react';
type Allocation={tenant_id:string;attempt_id:string;qa_reviewer_id:string;marker_id:string};
type Attempt={tenant_id:string;evidence_text:string;id:string;brief_id:string;student_id:string;status:string;attempt_no:number;submitted_at:string};
type Brief={tenant_id:string;id:string;title:string;rubric_version?:string;lecturer_id:string;policy_reference:string;penalty_points_per_resubmission:number};
type Mark={tenant_id:string;attempt_id:string;marker_id:string;revision:number;marked_at?:string;criteria_scores:Array<{code:string;points:number;reason:string;evidence:string;missing:string}>;raw_score:number;penalty_points:number;adjusted_score:number;feedback:string};
type Decision={tenant_id:string;attempt_id:string;reviewer_id:string;mark_revision:number;decision:string;rationale:string};
type Criterion={tenant_id:string;id:string;brief_id:string;criterion_code:string;learning_outcome:string;criterion_description:string;scoring_guidance:string;max_points:number};
type Result={tenant_id:string;attempt_id:string;released_at:string;student_id:string;brief_id:string;approved_mark_revision:number;released_by:string};
export default function QualityAssessmentApproval(){const {user,loading}=useAuth();const scope=JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,Boolean(loading)]);const latestScope=useRef(scope);latestScope.current=scope;return <QualityWorkspace key={scope} scope={scope} latestScope={latestScope} permitted={iqaWorkspaceAllowed(user,Boolean(loading))}/>;}
function QualityWorkspace({scope,latestScope,permitted}:{scope:string;latestScope:{current:string};permitted:boolean}){
 const [params,setParams]=useSearchParams();
 const {user}=useAuth();const uid=user?.id,tenant=user?.tenantId;
 const [queue,setQueue]=useState<Attempt[]>([]);
 const [briefs,setBriefs]=useState<Brief[]>([]);
 const [allocations,setAllocations]=useState<Allocation[]>([]);
 const [marks,setMarks]=useState<Mark[]>([]);
 const [decisions,setDecisions]=useState<Decision[]>([]);
 const [results,setResults]=useState<Result[]>([]);
 const selected=params.get('attempt')||'';const [rationale,setRationale]=useState('');
 const currentSelection=useRef(selected);currentSelection.current=selected;
 const [criteria,setCriteria]=useState<Criterion[]>([]),[checked,setChecked]=useState<string[]>([]),[search,setSearch]=useState('');
 const searchInput=useRef<HTMLInputElement>(null);
 const stage=params.get('stage');
 const filter=stage==='review'||stage==='release'||stage==='all'?stage:'action';
 const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [busy,setBusy]=useState('');
 const generation=useRef(0),mounted=useRef(true),ready=useRef(false),lock=useRef(false);const [page,setPage]=useState(0);
 const [uncertain,setUncertain]=useState(false),[notice,setNotice]=useState('');
 const [readRevision,setReadRevision]=useState(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const scopeCurrent=useCallback(()=>mounted.current&&latestScope.current===scope,[latestScope,scope]);
 useEffect(()=>setPage(0),[search,filter]);
 const load=useCallback(async(resetEditor=true)=>{
  if(!scopeCurrent())return false;
  ready.current=false;
  const token=++generation.current,currentRequest=()=>scopeCurrent()&&token===generation.current;
  let verified=false;
  if(!permitted||!uid||!tenant){setError('A verified active IQA role and assigned centre are required. Switch to the IQA workspace.');setLoading(false);return false;}
  setLoading(true);setError('');setPage(0);
  try{
   const allocationsRes=await allocatedAssessmentRows('unipathway_assessment_allocations','tenant_id,attempt_id,qa_reviewer_id,marker_id',tenant,'qa_reviewer_id',uid,currentRequest);
   if(!currentRequest())return false;if(allocationsRes.error)throw Error(allocationsRes.error.message);
   const a=(allocationsRes.data||[]) as Allocation[];
   const ids=a.map(x=>x.attempt_id);
   if(new Set(ids).size!==ids.length||a.some(row=>row.tenant_id!==tenant||!row.attempt_id||row.qa_reviewer_id!==uid||!row.marker_id))throw Error('Unverified IQA allocations');
   if(!ids.length){setAllocations([]);setQueue([]);setMarks([]);setBriefs([]);setCriteria([]);setDecisions([]);setResults([]);verified=true;return {attempts:[],quality:[],results:[]};}
   const [at,m,d,r]=await Promise.all([
    assessmentRowsByIds('unipathway_assessment_attempts','tenant_id,id,brief_id,student_id,status,attempt_no,submitted_at,evidence_text',tenant,'id',ids,currentRequest),
    assessmentRowsByIds('unipathway_assessment_human_marks','tenant_id,attempt_id,marker_id,revision,criteria_scores,raw_score,penalty_points,adjusted_score,feedback,marked_at',tenant,'attempt_id',ids,currentRequest,'attempt_id'),
    assessmentRowsByIds('unipathway_assessment_quality_decisions','tenant_id,attempt_id,reviewer_id,mark_revision,decision,rationale',tenant,'attempt_id',ids,currentRequest),
    assessmentRowsByIds('unipathway_assessment_released_results','tenant_id,attempt_id,released_at,student_id,brief_id,approved_mark_revision,released_by',tenant,'attempt_id',ids,currentRequest,'attempt_id')
   ]);
   if(!currentRequest())return false;
   const bad=[at,m,d,r].find(x=>x.error);if(bad)throw Error(bad.error.message);
   const attempts=((at.data||[]) as Attempt[]).sort((a,b)=>(b.submitted_at||'').localeCompare(a.submitted_at||'')||a.id.localeCompare(b.id));
   const human=(m.data||[]) as Mark[],quality=(d.data||[]) as Decision[],releasedRows=(r.data||[]) as Result[];
   if(new Set(attempts.map(row=>row.id)).size!==attempts.length||attempts.some(row=>row.tenant_id!==tenant||!ids.includes(row.id)||!row.student_id||!row.brief_id)||new Set(human.map(row=>row.attempt_id)).size!==human.length||human.some(row=>row.tenant_id!==tenant||!ids.includes(row.attempt_id)||!Array.isArray(row.criteria_scores)||row.criteria_scores.some(item=>!item||typeof item.code!=='string'))||quality.some(row=>row.tenant_id!==tenant||!ids.includes(row.attempt_id))||new Set(quality.map(row=>JSON.stringify([row.attempt_id,row.mark_revision]))).size!==quality.length||releasedRows.some(row=>row.tenant_id!==tenant||!ids.includes(row.attempt_id))||new Set(releasedRows.map(row=>row.attempt_id)).size!==releasedRows.length)throw Error('Unverified assessment records');
   if(!attempts.length){setAllocations(a);setQueue([]);setMarks([]);setBriefs([]);setCriteria([]);setDecisions([]);setResults([]);verified=true;return {attempts:[],quality:[],results:[]};}
   const idsBriefs=[...new Set(attempts.map(x=>x.brief_id))];
   const b=await assessmentRowsByIds('unipathway_assessment_briefs','tenant_id,id,title,lecturer_id,policy_reference,penalty_points_per_resubmission,rubric_version',tenant,'id',idsBriefs,currentRequest);
   const c=await assessmentRowsByIds('unipathway_assessment_criteria','tenant_id,id,brief_id,criterion_code,learning_outcome,criterion_description,scoring_guidance,max_points',tenant,'brief_id',idsBriefs,currentRequest);
   if(!currentRequest())return false;if(b.error||c.error)throw Error('Assessment brief or rubric unavailable');
   const briefRows=(b.data||[]) as Brief[],rubricRows=(c.data||[]) as Criterion[];
   if(briefRows.some(row=>row.tenant_id!==tenant||!idsBriefs.includes(row.id))||new Set(briefRows.map(row=>row.id)).size!==briefRows.length||rubricRows.some(row=>row.tenant_id!==tenant||!idsBriefs.includes(row.brief_id))||new Set(rubricRows.map(row=>JSON.stringify([row.brief_id,row.criterion_code]))).size!==rubricRows.length)throw Error('Unverified brief or rubric');
   setAllocations(a);setQueue(attempts);setMarks(human);setDecisions(quality);setResults(releasedRows);setCriteria(rubricRows);setBriefs(briefRows);
   verified=true;return {attempts,quality,results:releasedRows};
  }catch{if(currentRequest()){setError('Allocated IQA records could not be verified. Refresh before continuing.');setQueue([]);setMarks([]);setBriefs([]);setCriteria([]);setAllocations([]);setDecisions([]);setResults([]);}return false;}
  finally{if(currentRequest()){ready.current=verified;setLoading(false);if(verified&&resetEditor){setUncertain(false);setReadRevision(v=>v+1);}}}
 },[uid,tenant,permitted,scopeCurrent]);
 useEffect(()=>{void load();return()=>{generation.current++;};},[load]);
 const attempt=queue.find(x=>x.id===selected);
 const mark=marks.find(m=>m.attempt_id===selected);
 const brief=briefs.find(b=>b.id===attempt?.brief_id);
 const assigned=allocations.find(a=>a.attempt_id===selected);
 const reviewed=mark&&decisions.find(d=>d.attempt_id===selected&&d.mark_revision===mark.revision);
 const rubric=criteria.filter(c=>c.brief_id===attempt?.brief_id);
 const independent=independentReviewAllowed(selected,uid,brief?.lecturer_id,assigned,mark);
 const complete=reviewRubricComplete(mark,rubric,checked);
 const releaseReady=independent&&reviewed?.decision==='approved'&&reviewed.reviewer_id===uid&&reviewRubricComplete(mark,rubric,rubric.map(c=>c.criterion_code));
 const blocked=loading||!!error||!!busy||uncertain||!permitted||!independent;
 useEffect(()=>{setChecked([]);setRationale('');},[selected,readRevision]);
 useEffect(()=>{if(!rationale)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[rationale]);
 const released=!!attempt&&!!mark&&attempt.status==='released'&&results.some(r=>r.attempt_id===selected&&r.student_id===attempt.student_id&&r.brief_id===attempt.brief_id&&r.approved_mark_revision===mark.revision);
 const refresh=()=>{
  if(lock.current||loading||!permitted)return;
  if(rationale&&!window.confirm('Reload the verified allocation and latest mark? Unsent rationale will be reset after a successful read.'))return;
  setNotice('');void load();
 };
 const perform=async(action:'approve'|'return'|'release')=>{
  if(!attempt||!mark||!permitted||!independent||!ready.current||lock.current||uncertain||!scopeCurrent()||currentSelection.current!==selected)return;
  if(action==='release'){if(attempt.status!=='qa_approved'||released||!releaseReady)return;}
  else if(attempt.status!=='human_marked'||reviewed||rationale.trim().length<25||(action==='approve'&&!complete))return;
  const question=action==='release'?'Release this verified final grade and feedback to the student? This cannot be undone through the dashboard.':action==='approve'?'Approve this independently marked grade for separate release?':'Reject this mark and require a revised independent marker decision?';
  if(!window.confirm(question))return;
  lock.current=true;setBusy(action==='release'?'release':'decision');setNotice('');
  const target={id:attempt.id,student:attempt.student_id,brief:attempt.brief_id,reviewer:uid!,revision:mark.revision,action,rationale:action==='release'?'':rationale.trim()};
  try{
   const reply=await db.rpc('review_uni_mark_revision',{p_attempt:target.id,p_revision:target.revision,p_action:action,p_rationale:target.rationale});
   if(!scopeCurrent())return;
   if(currentSelection.current!==target.id){ready.current=false;setUncertain(true);setNotice('Selection changed while a decision was pending. Refresh before any further action.');return;}
   if(!reply||reply.error!==null)throw Error(typeof reply?.error?.message==='string'?reply.error.message:'The decision response could not be confirmed.');
   // The deployed revision-bound RPC returns void on success. Refresh is
   // separate verification of the current allocation and release status.
   const snapshot=await load(false);
   if(!scopeCurrent())return;
   if(!snapshot||!confirmedIqaAction(snapshot,target)||currentSelection.current!==target.id){setUncertain(true);setNotice('The server accepted the request, but the exact decision or release record could not be confirmed. Refresh before any further action.');return;}
   const message=action==='release'?'Approved result release verified for the assigned student.':action==='approve'?'Independent IQA approval verified; separate release required.':'Return decision verified for the independent marker.';
   setRationale('');setChecked([]);setUncertain(false);toast.success(message);setNotice(message);
  }catch(cause){
   if(scopeCurrent()){setUncertain(true);const message=cause instanceof Error?cause.message:'Quality decision could not be confirmed.';setNotice(message+' Refresh review before retrying.');if(currentSelection.current===target.id)toast.error(message);}
  }finally{lock.current=false;if(scopeCurrent())setBusy('');}
 };
 const decide=(approve:boolean)=>void perform(approve?'approve':'return');
 const release=()=>void perform('release');
 const actionable=queue.filter(a=>['human_marked','qa_approved'].includes(a.status));
 const visible=queue.filter(a=>(filter==='all'||(filter==='review'?a.status==='human_marked':filter==='release'?a.status==='qa_approved':['human_marked','qa_approved'].includes(a.status)))&&matchesLocalSearch(`${briefs.find(b=>b.id===a.brief_id)?.title||''} ${a.id}`,search));
 function setFilter(value:string){setParams(p=>{const next=new URLSearchParams(p);if(value==='review'||value==='release'||value==='all')next.set('stage',value);else next.delete('stage');return next;},{preventScrollReset:true});}
 function clearFilters(){setSearch('');setFilter('action');searchInput.current?.focus();}
 function select(id:string){if(lock.current||!ready.current||uncertain||id===selected)return;if(rationale&&!window.confirm('Discard your unsent QA rationale and review another attempt?'))return;setParams(p=>{const next=new URLSearchParams(p);next.set('attempt',id);return next;},{replace:true});setNotice('');setRationale('');setChecked([]);}
 return <DashboardLayout title="Independent QA / IQA Verification" subtitle="Compare the human rubric score and evidence, document the QA decision, then separately release" showShortcuts={false}><div className="text-sm">
  {permitted&&<div className="mb-3 flex flex-wrap gap-3 items-center"><Button variant="outline" disabled={loading||!!busy} onClick={refresh}>Refresh review</Button>{notice&&<p role="status" className="text-sm">{notice}</p>}</div>}
  {loading&&<p role="status">Verifying your own QA allocations…</p>}
  {error&&<p role="alert" className="rounded-xl border border-destructive p-4">{error}</p>}
  {!loading&&!error&&<div className="grid gap-5 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,1.7fr)]">
   <section aria-label="Allocated QA queue" className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]"><h2 className="font-semibold">Your QA queue ({actionable.length} need action)</h2>
    <p className="mt-2 text-sm text-muted-foreground">Only work independently allocated to you in this centre appears here. Filtering the queue keeps your current review open.</p>
    <label className="mt-3 block text-sm">Find an assessment<Input ref={searchInput} className="mt-1 min-h-11" type="search" maxLength={120} value={search} onChange={e=>setSearch(e.target.value.slice(0,120))} placeholder="Title or attempt reference"/></label>
    <label className="mt-3 block text-sm">Review stage<select className="mt-1 min-h-11 w-full min-w-0 rounded border bg-background px-3 py-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="action">Needs action</option><option value="review">Awaiting review</option><option value="release">Awaiting release</option><option value="all">All allocated work</option></select></label>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p role="status" aria-label="IQA queue results" className="text-sm text-muted-foreground">{visible.length} of {queue.length} allocated attempts match this view.</p>{(search||filter!=='action')&&<Button variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal" onClick={clearFilters}>Clear queue filters</Button>}</div>
    <div className="mt-3 space-y-2">{visible.slice(page*25,page*25+25).map(a=><button key={a.id} disabled={!!busy||uncertain} aria-pressed={selected===a.id} onClick={()=>select(a.id)}
     className={`w-full rounded-lg border p-3 text-left text-sm ${selected===a.id?'border-primary bg-primary/5':''}`}>
      <p className="font-semibold">{briefs.find(b=>b.id===a.brief_id)?.title||'Coursework'}</p>
      <p className="mt-1 text-xs text-muted-foreground">Attempt {a.attempt_no} · {a.status} · ref {a.id.slice(0,8)}</p>
     </button>)}</div>
    {visible.length>25&&<nav aria-label="IQA queue pages" className="mt-4 flex flex-wrap items-center gap-2"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous submissions</Button><span className="text-sm">Page {page+1} of {Math.ceil(visible.length/25)}</span><Button variant="outline" disabled={(page+1)*25>=visible.length} onClick={()=>setPage(p=>p+1)}>Next submissions</Button></nav>}
    {!!queue.length&&!visible.length&&<p className="mt-3 text-sm text-muted-foreground">No work matches this view. Change the search or review stage.</p>}
    {!queue.length&&<p className="mt-3 text-sm text-muted-foreground">No allocated QA work is available.</p>}
   </section>
   <section className="min-w-0 space-y-4">{!attempt||!brief?<p className="rounded-xl border p-6 text-sm text-muted-foreground">Select independently marked work to view the review record and approval controls.</p>:<>
     <div className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]">
      <h2 className="font-bold">{brief.title}</h2>
      <p className="mt-2 text-xs text-muted-foreground">Teaching lecturer: {brief.lecturer_id?.slice(0,8)} · marker: {assigned?.marker_id?.slice(0,8)} · reviewer: {uid?.slice(0,8)} · policy: {brief.policy_reference}</p>
      {mark&&!independent&&<p role="alert" className="mt-3 text-sm text-destructive">Independent reviewer, marker or revision could not be verified. Review and release are blocked.</p>}
      {!mark?<p className="mt-3 text-sm text-muted-foreground">The independent assessor has not submitted a human mark for this attempt.</p>:<>
       <h3 className="mt-4 font-semibold">Marker revision {mark.revision}</h3>
       <div className="mt-2 grid gap-2 sm:grid-cols-3"><p className="rounded-lg bg-secondary p-3 text-sm">Raw <strong>{mark.raw_score}/100</strong></p>
        <p className="rounded-lg bg-secondary p-3 text-sm">Approved policy penalty <strong>{mark.penalty_points}</strong></p>
        <p className="rounded-lg bg-secondary p-3 text-sm">Proposed final <strong>{mark.adjusted_score}/100</strong></p></div>
       <div className="mt-3 space-y-2">{mark.criteria_scores.map(c=><div key={c.code} className="rounded-lg border p-3 text-sm">
        <p className="font-semibold">{c.code} — {c.points} / {rubric.find(r=>r.criterion_code===c.code)?.max_points??'?'} points</p>
        {(()=>{const r=rubric.find(r=>r.criterion_code===c.code);return r?<div className="mt-2 border-l-2 border-primary/30 pl-3"><p><strong>Published outcome:</strong> {r.learning_outcome}</p><p className="mt-1">{r.criterion_description}</p><p className="mt-1 text-muted-foreground"><strong>Scoring guidance:</strong> {r.scoring_guidance}</p></div>:<p role="alert" className="mt-2 text-destructive">Published criterion unavailable. Approval is blocked.</p>;})()}
        <p className="mt-2 whitespace-pre-wrap break-words"><strong>Evidence:</strong> {c.evidence}</p>
        <p className="mt-2"><strong>Reason:</strong> {c.reason}</p>
        <p className="mt-2"><strong>Missing or complete:</strong> {c.missing}</p>
        {attempt.status==='human_marked'&&<label className="mt-3 flex items-start gap-2"><input type="checkbox" className="mt-1 size-4" disabled={blocked} checked={checked.includes(c.code)} onChange={e=>setChecked(p=>e.target.checked?[...p,c.code]:p.filter(x=>x!==c.code))}/><span>I checked {c.code} against the rubric and submitted evidence</span></label>}
       </div>)}</div>
       <p className="mt-4 whitespace-pre-wrap rounded-lg border bg-secondary/30 p-3 text-sm"><strong>Student-facing feedback on release:</strong> {mark.feedback}</p>
       {reviewed&&<p className="mt-3 rounded-lg border p-3 text-sm">Previous decision for this mark revision: <strong>{reviewed.decision}</strong>. {reviewed.rationale}</p>}
      </>}
     </div>
      {attempt&&<div className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]"><EvidenceReview key={attempt.id} text={attempt.evidence_text} criteria={rubric}/><CourseworkFiles attemptId={attempt.id}/><MarkHistory attemptId={attempt.id}/></div>}
     {independent&&mark&&tenant&&uid&&<AdvisoryMarkComparison key={JSON.stringify([scope,attempt.id,mark.revision,mark.marked_at,brief.rubric_version,readRevision])} tenant={tenant} attempt={attempt.id} marker={mark.marker_id} reviewer={uid} revision={mark.revision} markedAt={mark.marked_at} rubricVersion={brief.rubric_version} evidence={attempt.evidence_text} rubric={rubric} human={mark.criteria_scores} humanTotal={mark.raw_score}/>}
     {attempt.status==='human_marked'&&mark&&!reviewed&&<section className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]">
      <h2 className="flex gap-2 font-semibold"><ClipboardCheck className="size-5"/>Record the independent verification decision</h2>
      <p role="status" className="mt-2 text-sm text-muted-foreground">{checked.length} of {rubric.length} published criteria checked. Approval requires every criterion; returning a mark requires your explanation.</p><label className="mt-3 block text-sm font-semibold">QA rationale and evidence<Textarea className="mt-1" disabled={blocked} rows={4} maxLength={4000} value={rationale} onChange={e=>setRationale(e.target.value)}
       placeholder="Explain how your verification confirms or challenges the criterion marks and feedback"/></label>
      <div className="mt-3 flex flex-wrap gap-2"><Button disabled={blocked||!complete||rationale.trim().length<25} onClick={()=>decide(true)}><FileCheck className="mr-1 size-4"/>Approve mark</Button>
       <Button variant="outline" disabled={blocked||rationale.trim().length<25} onClick={()=>decide(false)}>Return to marker for correction</Button></div>
     </section>}
     {attempt.status==='qa_approved'&&mark&&!released&&
      <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]"><h2 className="font-semibold">Final IQA release</h2>
       <p className="mt-2 text-sm text-muted-foreground">A separate confirmation will release this approved mark and feedback only to the submitting student. Results must remain private until this point.</p>
       <Button className="mt-3" disabled={blocked||!releaseReady} onClick={release}>Release approved result to student</Button>
      </section>}
     {released&&<p className="rounded-lg border border-success/40 bg-success/5 p-4 text-sm font-semibold">This revision has been released to its authorised student.</p>}
    </>}</section>
  </div>}
  <section className="my-5 rounded-xl border bg-primary/5 p-4"><h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 shrink-0"/>No mark is final without human QA</h2>
   <p className="mt-2 text-sm text-muted-foreground">The assigned independent assessor's individual marks and evidence must be checked against the published criteria. This reviewer is a different user from the marker and teaching lecturer. AI remains advisory; an IQA must record reasons and explicitly release the approved revision.</p>
  </section>
  {permitted&&<CentreFeedbackLibrary disabled={!!busy||loading||uncertain}/>}
  </div></DashboardLayout>;
}
