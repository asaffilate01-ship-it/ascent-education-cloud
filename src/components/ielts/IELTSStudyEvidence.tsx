import {useCallback,useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {readStudyWorkspace,studyManager,studyRole,studyReceipt,studySourceKey,studyStatement,type StudyRole,type StudyWorkspace,type StudyClass,type StudyRecord,type StudyStatus} from '@/lib/ieltsStudyEvidence';
type Request={rpc:string;args:Record<string,unknown>;valid:(v:unknown)=>boolean;label:string};
export default function IELTSStudyEvidence(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!studyRole(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:StudyRole}){
 const [data,setData]=useState<StudyWorkspace|null>(null),[loading,setLoading]=useState(false),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[uncertain,setUncertain]=useState(false);
 const [selected,setSelected]=useState(''),[minutes,setMinutes]=useState(''),[note,setNote]=useState(''),[decision,setDecision]=useState(''),[reviewNote,setReviewNote]=useState(''),[filter,setFilter]=useState('');
 const manager=studyManager(role),active=useRef(true),lock=useRef(false),pending=useRef<Request|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const refresh=useCallback(async()=>{
  setLoading(true);setData(null);setError('');
  try{const q=await db.rpc('get_ielts_study_workspace',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const w=readStudyWorkspace(q.data,tenant,actor,role);if(active.current)setData(w);}
  catch{if(active.current)setError('Study-time records could not be verified. No verified total is assumed.');}
  finally{if(active.current){setLoading(false);setLoaded(true);}}
 },[tenant,actor,role]);
 async function run(attempt:Request){
  if(lock.current||role==='student')return;lock.current=true;setBusy(true);setError('');setNotice('');pending.current=attempt;
  try{const q=await db.rpc(attempt.rpc,attempt.args);if(q.error||!attempt.valid(q.data))throw Error();pending.current=null;if(active.current){setUncertain(false);setNotice(attempt.label);await refresh();}}
  catch{if(active.current){setData(null);setUncertain(true);setError('Action not confirmed. Retry the exact request or refresh and reconcile the recorded evidence before proceeding.');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function classify(c:StudyClass){
  if(!manager||!data?.enabled||busy||uncertain)return;
  const enabled=!c.classified;
  if(!window.confirm(enabled?'Confirm that this ended lesson was an actual UniPathway IELTS lesson?':'Remove the IELTS classification? Existing dependent minutes will no longer count until reviewed.'))return;
  void run({rpc:'classify_ielts_study_lesson',args:{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_session:c.id,p_revision:c.revision,p_enabled:enabled},valid:v=>{const r=v as Record<string,unknown>|null;return !!r&&r.tenant_id===tenant&&r.id===c.id&&r.enabled===enabled&&r.revision===c.revision+1;},label:enabled?'IELTS lesson classification recorded.':'IELTS classification withdrawn.'});
 }
 const candidates=data?.candidates.filter(c=>!c.record_status||['rejected','revoked'].includes(c.record_status))||[],candidate=candidates.find(c=>studySourceKey(c)===selected),amount=Number(minutes);
 function submit(){
  if(!data?.enabled||!candidate||busy||uncertain||!Number.isInteger(amount)||amount<1||amount>candidate.max_minutes||note.trim().length<5)return;
  const id=candidate.record_id||crypto.randomUUID();
  void run({rpc:'manage_ielts_study_record',args:{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_action:'submit',p_record:id,p_source_kind:candidate.source_kind,p_source:candidate.source_id,p_student:candidate.student_id,p_revision:candidate.revision,p_minutes:amount,p_source_hash:candidate.source_hash,p_note:note.trim()},valid:v=>studyReceipt(v,tenant,id,candidate,candidate.revision+1,'pending',amount),label:'Actual-minute attestation saved for independent review.'});
 }
 function review(r:StudyRecord,action:'approve'|'reject'|'revoke'){
  if(!manager||!r.can_review||busy||uncertain||reviewNote.trim().length<5||action==='approve'&&!r.source_current)return;
  if(!window.confirm(action==='approve'?'Approve these observed minutes after independently reviewing the supporting evidence?':action==='revoke'?'Revoke this approval and remove its minutes from the verified total?':'Reject this attestation for reconciliation?'))return;
  const status:StudyStatus=action==='approve'?'approved':action==='reject'?'rejected':'revoked';
  void run({rpc:'manage_ielts_study_record',args:{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_action:action,p_record:r.id,p_source_kind:r.source_kind,p_source:r.source_id,p_student:r.student_id,p_revision:r.revision,p_minutes:null,p_source_hash:null,p_note:reviewNote.trim()},valid:v=>studyReceipt(v,tenant,r.id,r,r.revision+1,status,r.minutes),label:'Independent study-time decision recorded.'});
 }
 function download(){
  if(!data?.verified_minutes||role!=='student')return;let url='';
  try{url=URL.createObjectURL(new Blob([studyStatement(data,new Date().toISOString())],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='unipathway-ielts-study-time.txt';document.body.appendChild(a);a.click();a.remove();}
  catch{setError('The statement could not be downloaded. Your verified records remain below.');}
  finally{if(url)window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 }
 const classes=data?.classes.filter(c=>c.title.toLowerCase().includes(filter.trim().toLowerCase()))||[];
 return <section className="surface-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-study-evidence-heading">
  <div className="flex flex-wrap justify-between gap-3"><div><h3 id="ielts-study-evidence-heading" className="text-lg font-semibold">Verified study-time records</h3><p className="mt-1 text-sm text-muted-foreground">Actual minutes attested by an educator and independently approved. Scheduled time, practice timers and attendance alone do not establish study duration.</p></div><Button type="button" variant="outline" disabled={busy||loading} onClick={()=>void refresh()}>{loading?'Checking…':loaded?'Refresh study records':'Check study records'}</Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}{error&&<p role="alert" className="text-sm rounded-lg border p-3">{error}</p>}
  {uncertain&&<div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={()=>{if(pending.current)void run(pending.current);}}>Retry exact action</Button><Button type="button" variant="outline" disabled={busy||loading||!data} onClick={()=>{if(window.confirm('Have you reconciled the refreshed study records?')){pending.current=null;setUncertain(false);setError('');}}}>I reconciled the records</Button></div>}
  {data&&!data.enabled&&<p className="rounded-lg border p-3 text-sm">Verified study-time recording is not activated for this centre.</p>}
  {data?.enabled&&<>
   {role==='student'&&<div className="rounded-lg border p-4 flex flex-wrap justify-between gap-3 items-start"><div><p className="text-sm text-muted-foreground">Independently approved minutes with current evidence</p><p className="mt-1 text-2xl font-semibold tabular-nums">{Math.floor((data.verified_minutes||0)/60)} h {(data.verified_minutes||0)%60} min</p></div><Button type="button" variant="outline" disabled={!data.verified_minutes} onClick={download}>Download study-time statement</Button><p className="w-full text-xs text-muted-foreground">This private unsigned statement is not an official IELTS result, signed certificate or course-completion credential.</p></div>}
   {manager&&<details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Identify actual IELTS lessons</summary><p className="mt-2 text-sm text-muted-foreground">Review ended lessons from the last 90 days, and confirm actual IELTS teaching using their stable session IDs rather than their titles alone.</p><label className="block mt-3 text-sm">Filter lesson title<Input className="mt-1" value={filter} onChange={e=>setFilter(e.target.value)}/></label><div className="mt-2 max-h-72 overflow-auto divide-y">{classes.map(c=><div className="flex flex-wrap justify-between items-center gap-2 py-2" key={c.id}><div className="min-w-0"><p className="text-sm font-medium break-words">{c.title}</p><p className="text-xs">{pakistanClassTime(c.starts_at)} PKT · {c.classified?'IELTS confirmed':'Not classified'}</p></div><Button type="button" variant="outline" size="sm" disabled={busy||uncertain} onClick={()=>classify(c)}>{c.classified?'Withdraw classification':'Confirm IELTS lesson'}</Button></div>)}{!classes.length&&<p className="text-sm">No matching ended lessons returned.</p>}</div></details>}
   {role!=='student'&&<details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Attest observed minutes</summary><p className="mt-2 text-sm text-muted-foreground">Eligible source records include observed physical attendance, matched Teams evidence or completed tutorials. Enter actual observed minutes, not the maximum automatically.</p>
    <fieldset disabled={busy||uncertain} className="mt-3 space-y-3"><legend className="sr-only">Study minutes attestation</legend><label className="text-sm block">Eligible learner and lesson<select className="mt-1 w-full min-h-11 rounded-lg border bg-background p-2" value={selected} onChange={e=>{setSelected(e.target.value);setMinutes('');setNote('');}}><option value="">Choose recorded evidence</option>{candidates.map(c=><option value={studySourceKey(c)} key={studySourceKey(c)}>{c.student_name} · {c.title} · {pakistanClassTime(c.starts_at)}</option>)}</select></label>{!candidates.length&&<p className="text-sm">No eligible unsubmitted or rejected/revoked evidence was returned.</p>}
    {candidate&&<><p className="text-sm">Evidence cap: {candidate.max_minutes} minutes. Confirm the actual participation before entering a value.</p><label className="block text-sm">Actual observed minutes<Input type="number" min={1} max={candidate.max_minutes} step={1} className="mt-1" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><label className="block text-sm">Evidence reference or factual observation<Textarea rows={2} className="mt-1" maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label><Button type="button" disabled={!Number.isInteger(amount)||amount<1||amount>candidate.max_minutes||note.trim().length<5} onClick={submit}>Submit for independent review</Button></>}
    </fieldset></details>}
   <div className="space-y-2"><h4 className="font-semibold">Recorded evidence</h4>{!data.records.length?<p className="rounded-lg border p-3 text-sm">No study records in this verified snapshot.</p>:<div className="grid gap-2 lg:grid-cols-2">{data.records.map(r=><article key={r.id} className="rounded-lg border p-3 min-w-0 space-y-2"><div className="flex justify-between gap-2 flex-wrap"><h5 className="font-semibold break-words">{r.title}</h5><span className="text-xs capitalize">{r.status}</span></div>{r.student_name&&<p className="text-sm break-words">{r.student_name}</p>}<p className="text-sm">{pakistanClassTime(r.starts_at)} PKT · {r.minutes} attested min</p>{!r.source_current&&<p className="text-sm text-muted-foreground">Underlying evidence changed or is unavailable. Not counted in verified totals.</p>}{r.evidence_note&&<p className="text-xs whitespace-pre-wrap break-words">Evidence: {r.evidence_note}</p>}{r.review_note&&<p className="text-xs whitespace-pre-wrap break-words">Review: {r.review_note}</p>}
    {manager&&r.can_review&&['pending','approved'].includes(r.status)&&<div className="space-y-2">{decision!==r.id?<Button type="button" variant="outline" disabled={busy||uncertain} onClick={()=>{setDecision(r.id);setReviewNote('');}}>Review record</Button>:<><label className="block text-sm">Independent review note<Textarea rows={2} maxLength={500} value={reviewNote} onChange={e=>setReviewNote(e.target.value)}/></label><div className="flex flex-wrap gap-2">{r.status==='pending'?<><Button type="button" disabled={busy||uncertain||reviewNote.trim().length<5||!r.source_current} onClick={()=>review(r,'approve')}>Approve minutes</Button><Button type="button" variant="outline" disabled={busy||uncertain||reviewNote.trim().length<5} onClick={()=>review(r,'reject')}>Reject</Button></>:<Button type="button" variant="outline" disabled={busy||uncertain||reviewNote.trim().length<5} onClick={()=>review(r,'revoke')}>Revoke approval</Button>}</div></>}</div>}
   </article>)}</div>}</div>
   <p className="text-xs text-muted-foreground">Source changes can invalidate previously approved minutes. Reconcile corrections through authorised staff; this does not alter attendance, assessment marks or issue official certificates.</p>
  </>}
 </section>;
}
