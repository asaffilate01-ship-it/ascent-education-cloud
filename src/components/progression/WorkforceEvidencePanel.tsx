import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {db} from '@/lib/db';
import {evidenceReviewSummary,readEvidenceSnapshot,readEvidenceReceipt,reviewValidUntil,type EvidenceSnapshot,type EvidenceDecision,type EvidenceKind,type EvidenceState} from '@/lib/workforceEvidence';
import type {ProjectScope,WorkforceProject} from '@/lib/workforceProjectRegister';

export default function WorkforceEvidencePanel({scope,project}:{scope:ProjectScope;project:WorkforceProject}){
 const [snapshot,setSnapshot]=useState<EvidenceSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [kind,setKind]=useState<EvidenceKind|null>(null),[state,setState]=useState<EvidenceState>('reviewed'),[reference,setReference]=useState(''),[validUntil,setValidUntil]=useState('');
 const live=useRef(false),generation=useRef(0),lock=useRef(false);
 const canReview=scope.role==='centre_director'&&!['closed','withdrawn'].includes(project.stage);
 useEffect(()=>{live.current=true;return()=>{live.current=false;generation.current++;};},[]);
 const current=(token:number)=>live.current&&generation.current===token;
 const clearDecision=()=>{setKind(null);setReference('');setValidUntil('');setState('reviewed');};
 async function load(token:number){
  try{
   const r=await db.rpc('get_uni_workforce_evidence',{p_tenant:scope.tenant,p_role:scope.role,p_project:project.id});
   if(!current(token))return;
   const parsed=r.error?null:readEvidenceSnapshot(r.data,scope,project);
   if(!parsed)throw Error('unverified');
   setSnapshot(parsed);
  }catch{if(current(token)){setSnapshot(null);setError('Evidence access or the current project revision could not be verified. Refresh the project register and review again.');}}
 }
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);setSnapshot(null);setError('');setNotice('');clearDecision();
  const token=++generation.current;
  try{await load(token);}finally{lock.current=false;if(current(token))setBusy(false);}
 }
 const today=snapshot?.evaluated_on||'';
 const valid=reference.trim().length>=8&&reference.trim().length<=240&&(state!=='reviewed'||reviewValidUntil(validUntil,today));
 async function submit(){
  if(!canReview||!snapshot?.enabled||!kind||!valid||lock.current)return;
  const decision:EvidenceDecision={kind,revision:snapshot.items.find(x=>x.evidence_kind===kind)?.revision||0,state,validUntil:state==='reviewed'?validUntil:null};
  lock.current=true;setBusy(true);setError('');setNotice('');const token=++generation.current;
  try{
   const r=await db.rpc('review_uni_workforce_evidence',{p_tenant:scope.tenant,p_project:project.id,p_project_revision:project.revision,p_kind:kind,p_revision:decision.revision,p_state:state,p_reference:reference.trim(),p_valid_until:decision.validUntil});
   if(!current(token))return;
   if(r.error||!readEvidenceReceipt(r.data,project,decision))throw Error('unconfirmed');
   clearDecision();setSnapshot(null);setNotice('Evidence review recorded. This is not a funding, contract or delivery approval.');await load(token);
  }catch{if(current(token)){setSnapshot(null);clearDecision();setError('The evidence receipt could not be confirmed. Refresh before taking another decision.');}}
  finally{lock.current=false;if(current(token))setBusy(false);}
 }
 const summary=snapshot?.enabled?evidenceReviewSummary(snapshot,project):[];
 const currentCount=summary.filter(x=>x.status==='Review recorded').length;
 return <section className="rounded-xl border bg-card p-3 sm:p-4 space-y-3" aria-label="Project evidence review">
 <div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-semibold">Project evidence and delivery review</h4><p className="mt-1 text-xs text-muted-foreground">Separate checks for demand, quality, partners, funding, safeguarding, delivery and outcome measurement. A recorded review is not independent verification or authority to proceed.</p></div><Button variant="outline" className="min-h-11" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking evidence…':'Refresh evidence'}</Button></div>
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
 {!snapshot&&!busy&&!error&&<p className="text-sm text-muted-foreground">Load evidence only when needed. No private review reference is returned to this screen.</p>}
 {snapshot&&!snapshot.enabled&&<p role="status" className="text-sm">The separate evidence register is not enabled for this centre.</p>}
 {snapshot?.enabled&&<>
 <div className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold">{currentCount} of {summary.length} current-stage reviews recorded</p><span className="text-xs text-muted-foreground">As of {today} · PKT</span></div><progress className="mt-2 h-2 w-full" value={currentCount} max={summary.length} aria-label="Current-stage evidence review count"/><p className="mt-1 text-xs text-muted-foreground">Reviews from earlier project revisions must be reconfirmed. Expired reviews do not count.</p></div>
 <div className="space-y-2">{summary.map(k=><article className="rounded-lg border p-3" key={k.key}><div className="flex flex-wrap items-start justify-between gap-2"><h5 className="text-sm font-semibold">{k.label}</h5><span className="rounded-full border px-2 py-1 text-xs">{k.status}</span></div><p className="mt-1 text-xs text-muted-foreground">{k.detail}</p>{k.item&&<p className="mt-2 text-xs">Review revision {k.item.revision} · project revision {k.item.project_revision}{k.item.valid_until?' · valid through '+k.item.valid_until:''}</p>}
 {canReview&&<Button variant="outline" size="sm" className="mt-2 min-h-11" disabled={busy} onClick={()=>{setKind(k.key);setState('reviewed');setReference('');setValidUntil(today);}}>Review {k.label.toLowerCase()}</Button>}
 {kind===k.key&&<div className="mt-3 border-t pt-3 space-y-3"><label className="block text-sm font-medium">Review decision<select value={state} disabled={busy} onChange={e=>{const value=e.target.value;if(value==='reviewed'||value==='needs_action'||value==='withdrawn')setState(value);}} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="reviewed">Record evidence review</option><option value="needs_action">Further action required</option><option value="withdrawn">Withdraw previous review</option></select></label><label className="block text-sm font-medium">Private evidence reference<Input value={reference} disabled={busy} maxLength={240} onChange={e=>setReference(e.target.value)} className="mt-1 min-h-11"/></label>{state==='reviewed'&&<label className="block text-sm font-medium">Review valid through (Pakistan date)<Input type="date" min={today} value={validUntil} disabled={busy} onChange={e=>setValidUntil(e.target.value)} className="mt-1 min-h-11"/><span className="text-xs text-muted-foreground">Today through 365 days. Verify the evidence independently.</span></label>}<div className="flex flex-wrap gap-2"><Button disabled={busy||!valid} onClick={()=>void submit()}>Confirm evidence review</Button><Button variant="outline" disabled={busy} onClick={clearDecision}>Cancel</Button></div></div>}
 </article>)}</div></>}
 </section>;
}
