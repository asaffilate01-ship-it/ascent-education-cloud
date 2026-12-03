import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {evidenceKinds,evidenceLabels,validEvidenceRef,readEvidenceQueue,checkEvidenceReceipt,type EvidenceCandidate,type EvidenceKind,type EvidenceAction,evidenceProgress,matchesEvidenceFilter,type EvidenceFilter} from '@/lib/recruitmentEvidence';
export default function RecruitmentEvidence(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!['centre_director','hr_officer'].includes(user.role))return <DashboardLayout title="Recruitment evidence"><p role="alert">Verified centre recruitment role required.</p></DashboardLayout>;
 return <Workspace key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId}/>;
}
function Workspace({tenant}:{tenant:string}){
 const [offset,setOffset]=useState(0),[rows,setRows]=useState<EvidenceCandidate[]|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [filter,setFilter]=useState<EvidenceFilter>('all');
 const token=useRef(0),alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;token.current++;};},[]);
 const load=useCallback(async()=>{
  const n=++token.current;setRows(null);setLoading(true);setError('');
  try{const r=await db.rpc('list_uni_recruitment_evidence',{p_offset:offset});if(!alive.current||token.current!==n)return;if(r.error)throw Error();setRows(readEvidenceQueue(r.data,tenant,offset));}
  catch{if(alive.current&&token.current===n)setError('Recruitment evidence could not be verified. Check permissions or migration activation and retry.');}
  finally{if(alive.current&&token.current===n)setLoading(false);}
 },[tenant,offset]);
 useEffect(()=>{void load();return()=>{token.current++;};},[load]);
 async function save(candidate:EvidenceCandidate,kind:EvidenceKind,action:EvidenceAction,reference:string|null){
  if(lock.current||!rows?.some(r=>r.id===candidate.id&&r.enquiry_revision===candidate.enquiry_revision))return;
  const current=candidate.checks.find(c=>c.kind===kind),revision=current?.revision||0;
  if(action==='record'?!validEvidenceRef(reference)||current?.state==='recorded':current?.state!=='recorded'||current.recorded_by_me)return;
  if(action==='confirm'&&!window.confirm('Confirm that you independently reviewed this evidence reference? This does not approve employment or grant access.'))return;
  lock.current=true;setBusy(true);setNotice('');setError('');
  try{const r=await db.rpc('save_uni_recruitment_evidence',{p_id:candidate.id,p_enquiry_revision:candidate.enquiry_revision,p_kind:kind,p_revision:revision,p_action:action,p_reference:reference});if(r.error)throw Error();checkEvidenceReceipt(r.data,candidate.id,kind,revision,action);
   if(alive.current){setNotice('Evidence review recorded. No employment decision or access grant was made.');await load();}
  }catch{if(alive.current){setRows(null);setError('Evidence update could not be confirmed. Refresh before retrying.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const page=rows?.slice(0,25)??[];
 const visible=page.filter(candidate=>matchesEvidenceFilter(candidate,filter));
 const counts={all:page.length,actionable:page.filter(candidate=>matchesEvidenceFilter(candidate,'actionable')).length,waiting:page.filter(candidate=>matchesEvidenceFilter(candidate,'waiting')).length,reviewed:page.filter(candidate=>matchesEvidenceFilter(candidate,'reviewed')).length};
 const filters: {id:EvidenceFilter;label:string}[]=[{id:'all',label:'All'},{id:'actionable',label:'Action needed'},{id:'waiting',label:'Waiting for colleague'},{id:'reviewed',label:'All checks reviewed'}];
 return <DashboardLayout title="Recruitment evidence" subtitle="Independent academic and reference checks">
  <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
   <div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-semibold">Evidence review for contacted candidates</h2><p className="mt-1 text-sm text-muted-foreground">Record a reference to evidence checked through the approved HR process. A different authorised colleague must confirm or return it. Do not enter document numbers, personal referee details, URLs or copies of certificates.</p></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/office/recruitment">Recruitment enquiries</Link></Button><Button variant="outline" onClick={()=>void load()} disabled={loading||busy}>Refresh evidence</Button></div></div>
   {notice&&<p role="status">{notice}</p>}{loading&&<p role="status">Checking centre records…</p>}{error&&<p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
   {rows&&<><p className="text-sm text-muted-foreground">Page {offset/25+1} · {page.length} contacted candidates. Filters and counts apply to this page only; categories may overlap.</p><div role="group" aria-label="Evidence review filters" className="flex flex-wrap gap-2">{filters.map(item=><Button key={item.id} variant={filter===item.id?'default':'outline'} aria-pressed={filter===item.id} disabled={busy} onClick={()=>setFilter(item.id)}>{item.label} ({counts[item.id]})</Button>)}</div><p className="text-sm text-muted-foreground" role="status">Showing {visible.length} of {page.length} candidates</p>{!visible.length?<p>{page.length?'No candidates match this filter on this page. Choose All or another page.':'No contacted candidates on this page.'}</p>:visible.map(r=><article key={r.id} className="rounded-xl border p-4 space-y-3 min-w-0"><h3 className="font-semibold break-words">{r.candidate_name}</h3><p className="text-xs text-muted-foreground break-all">Candidate record · {r.id}</p><p className="text-sm font-medium">{evidenceProgress(r).confirmed} of {evidenceKinds.length} checks independently reviewed</p><progress className="w-full h-2 accent-primary" aria-label={r.candidate_name+' evidence review progress'} value={evidenceProgress(r).confirmed} max={evidenceKinds.length}/><p className="text-xs text-muted-foreground">{evidenceProgress(r).missing} not recorded · {evidenceProgress(r).awaitingMe} for your review · {evidenceProgress(r).awaitingColleague} awaiting colleague · {evidenceProgress(r).followUp} follow-up</p><div className="grid gap-3 lg:grid-cols-3">{evidenceKinds.map(kind=><CheckCard key={kind+':'+(r.checks.find(c=>c.kind===kind)?.revision||0)} candidate={r} kind={kind} busy={busy} save={save}/>)}</div></article>)}
   <nav className="flex flex-wrap gap-2" aria-label="Evidence pages"><Button variant="outline" disabled={busy||offset===0} onClick={()=>{token.current++;setRows(null);setLoading(true);setOffset(v=>v-25);}}>Previous</Button><Button variant="outline" disabled={busy||rows.length<26||offset>=10000} onClick={()=>{token.current++;setRows(null);setLoading(true);setOffset(v=>v+25);}}>Next</Button></nav></>}
   <p className="text-xs text-muted-foreground">Confirmation means a colleague recorded a human review of a reference, not independent verification by the software. A new reference replaces the current assessment and requires another review.</p>
  </section>
 </DashboardLayout>;
}
function CheckCard({candidate,kind,busy,save}:{candidate:EvidenceCandidate;kind:EvidenceKind;busy:boolean;save:(candidate:EvidenceCandidate,kind:EvidenceKind,action:EvidenceAction,reference:string|null)=>Promise<void>}){
 const check=candidate.checks.find(c=>c.kind===kind),[reference,setReference]=useState('');
 return <section className="min-w-0 rounded-lg border bg-secondary/20 p-3 space-y-2" aria-label={evidenceLabels[kind]}><h4 className="font-semibold text-sm">{evidenceLabels[kind]}</h4><p className="text-sm">{!check?'Not recorded':check.state==='recorded'?'Awaiting independent review':check.state==='confirmed'?'Human review confirmed':'Follow-up required'}</p>{check&&<p className="text-xs break-all text-muted-foreground">Evidence reference: {check.evidence_ref} · revision {check.revision}</p>}
  {check?.state==='recorded'?check.recorded_by_me?<p className="text-xs text-muted-foreground">Another authorised reviewer is required.</p>:<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void save(candidate,kind,'confirm',null)}>Confirm review</Button><Button variant="outline" disabled={busy} onClick={()=>void save(candidate,kind,'follow_up',null)}>Return for follow-up</Button></div>:<><label className="block text-xs font-semibold">Internal evidence reference<input className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2 text-sm" value={reference} onChange={e=>setReference(e.target.value)} maxLength={100} disabled={busy} placeholder="HR-EVIDENCE-001"/></label><Button variant="outline" disabled={busy||!validEvidenceRef(reference)} onClick={()=>void save(candidate,kind,'record',reference)}>Record for review</Button></>}
 </section>;
}
