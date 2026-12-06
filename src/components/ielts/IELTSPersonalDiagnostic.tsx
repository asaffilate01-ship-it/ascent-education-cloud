import {useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {blankDiagnostic,confidenceLabels,diagnosticSkills,diagnosticIssue,diagnosticReadingResult,diagnosticGoalsFromRecord,formatDiagnostic,readingDiagnostic,type Confidence,type DiagnosticSkill} from '@/lib/ieltsPersonalLearning';
import type {IeltsTrack} from '@/lib/ieltsCurriculum';
import {db} from '@/lib/db';
export default function IELTSPersonalDiagnostic({tenant,student,track,latest,onSaved,onSelectWeek}:{tenant:string;student:string;track:IeltsTrack;latest?:string;onSaved:()=>void;onSelectWeek:(week:number)=>void}){
 return <Diagnostic key={JSON.stringify([tenant,student,track])} tenant={tenant} student={student} track={track} latest={latest} onSaved={onSaved} onSelectWeek={onSelectWeek}/>;
}
function Diagnostic({tenant,student,track,latest,onSaved,onSelectWeek}:{tenant:string;student:string;track:IeltsTrack;latest?:string;onSaved:()=>void;onSelectWeek:(week:number)=>void}){
 const [draft,setDraft]=useState(()=>{const d=blankDiagnostic();const goals=latest?diagnosticGoalsFromRecord(latest,track):null;return goals?{...d,goals}:d;});
 const [checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const pending=useRef<{id:string;answer:string}|null>(null),lock=useRef(false);
 const [uncertain,setUncertain]=useState(false);
 const reading=readingDiagnostic(track),result=diagnosticReadingResult(track,draft.answers),issue=diagnosticIssue(track,draft);
 const targetOptions=Array.from({length:13},(_,i)=>(3+i*.5).toFixed(1));
 function goal(skill:DiagnosticSkill,key:'target'|'confidence',value:string){setDraft(d=>({...d,goals:{...d.goals,[skill]:{...d.goals[skill],[key]:value}}}));}
 async function save(){
  if(lock.current||issue)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const answer=formatDiagnostic(track,draft);const attempt=pending.current||{id:crypto.randomUUID(),answer};pending.current=attempt;
   if(attempt.answer!==answer)throw Error('Refresh the original draft before retrying.');
   const verify=(row:unknown)=>{const r=row as Record<string,unknown>|null;return !!r&&r.id===attempt.id&&r.tenant_id===tenant&&r.student_id===student&&r.track===track&&r.unit_week===1&&r.skill==='diagnostic'&&r.answer_text===attempt.answer;};
   const columns='id,tenant_id,student_id,track,unit_week,skill,answer_text';
   // Reconcile the same generated ID first; a lost receipt must not create a second submission.
   const prior=await db.from('ielts_practice_submissions').select(columns).eq('id',attempt.id).eq('tenant_id',tenant).eq('student_id',student).maybeSingle();
   if(prior.error)throw Error();
   if(prior.data){if(!verify(prior.data))throw Error();}
   else{
    const saved=await db.from('ielts_practice_submissions').insert({id:attempt.id,tenant_id:tenant,student_id:student,track,unit_week:1,skill:'diagnostic',answer_text:attempt.answer}).select(columns).single();
    if(saved.error||!verify(saved.data))throw Error();
   }
   pending.current=null;setUncertain(false);setNotice('Starting-point review saved for tutor feedback.');onSaved();
  }catch{setUncertain(true);setError('Save not confirmed. Your original review is retained. Retry the same request to reconcile it before starting a new review.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="surface-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-diagnostic-heading">
  <div><h3 id="ielts-diagnostic-heading" className="text-lg font-semibold">Your four-skill starting point</h3><p className="mt-1 text-sm text-muted-foreground">Record the component targets required by your destination and your own confidence. This is a formative diagnostic and planning tool, not a full test or placement score.</p></div>
  {latest&&<details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Latest saved starting-point review</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{latest}</p></details>}
  <fieldset disabled={busy||uncertain} className="min-w-0 space-y-4">
   <legend className="sr-only">Individual skill goals and mini-practice</legend>
   <div className="grid gap-3 sm:grid-cols-2">{diagnosticSkills.map(skill=><div key={skill} className="min-w-0 rounded-lg border p-3 space-y-2"><h4 className="font-semibold capitalize">{skill}</h4><label className="block text-sm">Target {skill} band<select aria-label={'Target '+skill+' band'} className="mt-1 block w-full min-h-11 rounded-lg border bg-background p-2" value={draft.goals[skill].target} onChange={e=>goal(skill,'target',e.target.value)}><option value="">Not set / confirm requirement</option>{targetOptions.map(t=><option key={t} value={t}>{t}</option>)}</select></label><label className="block text-sm">My current confidence<select aria-label={skill+' confidence'} className="mt-1 block w-full min-h-11 rounded-lg border bg-background p-2" value={draft.goals[skill].confidence} onChange={e=>goal(skill,'confidence',e.target.value as Confidence)}>{Object.entries(confidenceLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>{(skill==='listening'||skill==='speaking')&&<Button variant="outline" type="button" onClick={()=>onSelectWeek(skill==='listening'?2:6)}>Open {skill} practice</Button>}</div>)}</div>
   <details className="rounded-lg border p-3 space-y-3"><summary className="cursor-pointer font-medium">Original three-question reading mini-task (optional)</summary><p className="rounded-lg bg-secondary/40 p-3 text-sm">{reading.passage}</p>
    {reading.questions.map(q=><fieldset key={q.id} className="space-y-1"><legend className="text-sm font-medium">{q.question}</legend>{q.options.map(option=><label key={option} className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name={'diagnostic-'+q.id} checked={draft.answers[q.id]===option} onChange={()=>{setChecked(false);setDraft(d=>({...d,answers:{...d.answers,[q.id]:option}}));}}/>{option}</label>)}{checked&&<p className="text-sm text-muted-foreground">{draft.answers[q.id]===q.correct?'Correct. ':'Review. '}{q.explanation}</p>}</fieldset>)}
    <Button type="button" variant="outline" disabled={result.attempted!==result.total} onClick={()=>setChecked(true)}>Check mini-task answers</Button>
    {checked&&<p role="status" className="text-sm font-medium">{result.correct} of {result.total} correct on this original mini-task. No IELTS band is calculated.</p>}
   </details>
   <label className="block text-sm font-medium">Optional short writing sample <span className="block font-normal text-muted-foreground">Explain a learning challenge and how you plan to overcome it. Your tutor can review the sample; it is not a Writing test.</span><Textarea className="mt-2" rows={4} maxLength={2500} value={draft.writing} onChange={e=>setDraft(d=>({...d,writing:e.target.value}))}/></label>
   <label className="block text-sm font-medium">My priority for the next tutor session<Textarea className="mt-2" rows={2} maxLength={500} value={draft.priority} onChange={e=>setDraft(d=>({...d,priority:e.target.value}))}/></label>
  </fieldset>
  <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy||!!issue} onClick={()=>void save()}>{busy?'Checking save…':uncertain?'Retry same review':'Save starting-point review'}</Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}{error&&<p role="alert" className="text-sm">{error}</p>}
  <p className="text-xs text-muted-foreground">This saves your review as a private Week 1 practice submission for authorised tutor feedback. It does not award a band, mark a lesson complete, record audio or call AI.</p>
 </section>;
}
