import {useCallback,useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {Input} from '@/components/ui/input';
import {db} from '@/lib/db';
import {supabase} from '@/integrations/supabase/client';
import {useAuth} from '@/contexts/AuthContext';
import {coachRole,coachPrompts,readCoachWorkspace,readCoachResult,validTranscript,coachFields,type CoachRole,type CoachPart,type CoachWorkspace,type CoachLearner,type CoachFeedback} from '@/lib/ieltsTranscriptCoach';
const labels={organisation:'Organisation',word_choice:'Word choice',grammar:'Grammar',next_step:'Next practice step',practice_question:'Follow-up practice question'};
export default function IELTSTranscriptCoach(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!coachRole(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:CoachRole}){
 const [data,setData]=useState<CoachWorkspace|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [part,setPart]=useState<CoachPart>('part2'),[transcript,setTranscript]=useState(''),[consent,setConsent]=useState(false),[feedback,setFeedback]=useState<CoachFeedback|null>(null),[filter,setFilter]=useState('');
 const [uncertain,setUncertain]=useState(false);
 const lock=useRef(false),active=useRef(true);
 const pending=useRef<{request_id:string;part:CoachPart;transcript:string}|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;pending.current=null;};},[]);
 const refresh=useCallback(async()=>{
  if(lock.current)return;lock.current=true;setBusy(true);setData(null);setError('');
  try{const q=await db.rpc('get_ielts_coach_workspace',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const w=readCoachWorkspace(q.data,tenant,actor,role);if(active.current)setData(w);}
  catch{if(active.current)setError('Independent coaching eligibility could not be verified. Existing human-tutor practice remains available.');}
  finally{lock.current=false;if(active.current){setBusy(false);setLoaded(true);}}
 },[tenant,actor,role]);
 async function approve(p:CoachLearner){
  if(lock.current||role==='student'||!data?.enabled||p.id===actor)return;
  if(!window.confirm((p.approved?'Withdraw':'Approve')+' this learner’s access to optional provider-based text coaching? Confirm privacy/age eligibility and centre policy independently.'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{const q=await db.rpc('approve_ielts_coach_learner',{p_tenant:tenant,p_role:role,p_student:p.id,p_revision:p.revision,p_enabled:!p.approved});const v=q.data;
   if(q.error||!v||v.tenant_id!==tenant||v.student_id!==p.id||v.revision!==p.revision+1||v.approved===p.approved||typeof v.approved!=='boolean')throw Error();
   if(active.current)setNotice('Coaching permission recorded.');
  }catch{if(active.current){setData(null);setError('Permission change not confirmed. Refresh before trying again.');}lock.current=false;if(active.current)setBusy(false);return;}
  lock.current=false;if(active.current)await refresh();
 }
 async function run(){
  if(lock.current||role!=='student'||!data?.eligible||!consent||!validTranscript(transcript))return;
  const request=pending.current||{request_id:crypto.randomUUID(),part,transcript:transcript.trim()};
  if(request.part!==part||request.transcript!==transcript.trim())return;
  pending.current=request;lock.current=true;setBusy(true);setError('');setNotice('');setFeedback(null);
  try{
   const q=await supabase.functions.invoke('unipathway-ielts-transcript-coach',{body:{tenant_id:tenant,...request,consent:true}});
   if(q.error)throw Error();
   const answer=readCoachResult(q.data,request.request_id);
   pending.current=null;if(active.current){setFeedback(answer);setConsent(false);setUncertain(false);setNotice('Formative feedback received. Check suggestions with your tutor.');}
  }catch{if(active.current){setUncertain(true);setError('Coaching was not confirmed. The request may already have used your allowance. No automatic retry or provider fallback was made. Clear the attempt before explicitly starting another.');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function clear(){if(lock.current)return;pending.current=null;setTranscript('');setConsent(false);setUncertain(false);setFeedback(null);setError('');setNotice('');}
 return <section className="surface-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-independent-coach-heading">
  <div className="flex flex-wrap gap-3 justify-between items-start"><div className="min-w-0"><h3 id="ielts-independent-coach-heading" className="text-lg font-semibold">Independent speaking transcript coach</h3><p className="mt-1 text-sm text-muted-foreground">Optional AI feedback on your typed or manually transcribed English response. No audio analysis, pronunciation score, IELTS band or official assessment.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking…':loaded?'Refresh coaching access':'Check coaching access'}</Button></div>
  {error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
  {data&&!data.enabled&&<p className="text-sm">Independent provider coaching is not activated for this centre.</p>}
  {data?.enabled&&role!=='student'&&<details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Approve eligible learners</summary><p className="mt-2 text-sm">Confirm appropriate age, consent and provider privacy conditions before enabling a learner. This is separate from tutorial or course approval.</p><label className="block mt-2 text-sm">Filter learner names<Input className="mt-1" value={filter} onChange={e=>setFilter(e.target.value)}/></label><div className="mt-3 max-h-72 overflow-auto divide-y">{data.participants.filter(p=>p.name.toLowerCase().includes(filter.trim().toLowerCase())).map(p=><div key={p.id} className="py-2 flex flex-wrap items-center justify-between gap-2"><span className="text-sm break-words">{p.name} · {p.approved?'Approved':'Not approved'}</span><Button type="button" variant="outline" size="sm" disabled={busy||p.id===actor} onClick={()=>void approve(p)}>{p.approved?'Withdraw':'Approve'}</Button></div>)}</div></details>}
  {data?.enabled&&role==='student'&&!data.eligible&&<p className="text-sm">This optional coaching service requires separate centre approval.</p>}
  {data?.eligible&&role==='student'&&<>
   <p className="text-sm text-muted-foreground">Up to {data.daily_limit} requests per Pakistan day, subject to centre and platform allowances. Failures may consume an attempt. Nothing is automatically submitted.</p>
   <fieldset disabled={busy||uncertain} className="space-y-3 min-w-0"><legend className="sr-only">Anonymised English practice response</legend><label className="block text-sm font-medium">Speaking practice prompt<select className="mt-1 block w-full min-h-11 rounded-lg border bg-background p-2" value={part} onChange={e=>{setPart(e.target.value as CoachPart);setFeedback(null);setConsent(false);}}>{Object.keys(coachPrompts).map((k,i)=><option key={k} value={k}>Part {i+1}</option>)}</select></label>
    <p className="rounded-lg bg-secondary/40 p-3 text-sm">{coachPrompts[part]}</p>
    <label className="block text-sm">Your anonymised transcript <Textarea rows={5} className="mt-1" maxLength={2500} value={transcript} onChange={e=>{setTranscript(e.target.value);setConsent(false);setFeedback(null);}} placeholder="Type what you said, using invented names and examples. Do not include personal details."/></label>
    <p className="text-xs text-muted-foreground">{transcript.length}/2500 characters. Do not include names, addresses, email, phone, health, identification or other sensitive information. Automatic checks cannot detect all personal information.</p>
    <label className="flex gap-3 items-start text-sm"><input className="mt-1" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I choose to send this anonymised text to the separately configured OpenAI API for formative feedback. The app does not save the transcript or feedback to the database; provider retention policies may still apply.</span></label>
   </fieldset><div className="flex flex-wrap gap-2"><Button type="button" disabled={busy||uncertain||!consent||!validTranscript(transcript)} onClick={()=>void run()}>Request AI feedback</Button><Button type="button" variant="outline" disabled={busy} onClick={clear}>{uncertain?'Clear attempt':'Clear text and feedback'}</Button></div>
   {feedback&&<div className="grid gap-2 sm:grid-cols-2" aria-label="Formative text feedback">{coachFields.map(k=><article className="rounded-lg border p-3" key={k}><h4 className="font-semibold text-sm">{labels[k]}</h4><p className="mt-1 text-sm whitespace-pre-wrap break-words">{feedback[k]}</p></article>)}</div>}
   <p className="text-xs text-muted-foreground">For actual fluency, pronunciation and speaking assessment, use existing consented audio or a live tutor. This coach does not change learning records, grades, attendance or paid lesson credits.</p>
  </>}
 </section>;
}
