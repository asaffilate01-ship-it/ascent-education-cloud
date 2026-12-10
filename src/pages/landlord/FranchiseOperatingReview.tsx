import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { franchiseClient, type FranchiseEvidence, type FranchiseReview, type FranchisePlan } from '@/integrations/supabase/franchise-types';
import { evidenceProgress, franchiseChecks, reconcileFranchiseDraft, type FranchiseCheck, type DraftEvent, type RevenueChannel } from '@/lib/franchiseOperations';
import { formatPkr, minor } from '@/lib/franchisePlanning';
import { pagedRows } from '@/lib/pagedRows';
import { useAuth } from '@/contexts/AuthContext';
const section='rounded-xl border bg-card p-4 sm:p-6 space-y-4';
const field='mt-1 block min-h-11 w-full rounded-md border bg-background px-3 py-2';
const statusLabels={missing:'Not submitted',expired:'Expired',awaiting_review:'Awaiting independent review',changes_requested:'Changes requested',accepted_for_planning:'Accepted for planning only'};
const reference=(v:string)=>/^[A-Za-z0-9._:-]{1,100}$/.test(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function FranchiseOperatingReview({plan,hq}:{plan:FranchisePlan;hq:boolean}){
 const {user}=useAuth();
 const [evidence,setEvidence]=useState<FranchiseEvidence[]>([]),[reviews,setReviews]=useState<FranchiseReview[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0);
 const [check,setCheck]=useState<FranchiseCheck>('operator_kyc'),[ref,setRef]=useState(''),[expiry,setExpiry]=useState('');
 const [submission,setSubmission]=useState(''),[decision,setDecision]=useState<FranchiseReview['decision']>('accepted_for_planning'),[reviewRef,setReviewRef]=useState('');
 const [busy,setBusy]=useState(false);const lock=useRef(false);
 const authorised=Boolean(user&&(hq?(user.role==='superadmin'&&user.roles.includes('superadmin')):(user.role==='centre_director'&&user.roles.includes('centre_director')&&user.tenantId===plan.tenant_id)));
 useEffect(()=>{
   let active=true;setLoading(true);setError('');setEvidence([]);setReviews([]);
   if(!authorised){setLoading(false);return;}
   void(async()=>{try{
     const [e,r]=await Promise.all([
       pagedRows<FranchiseEvidence>(()=>franchiseClient.from('uni_franchise_evidence').select('*').eq('tenant_id',plan.tenant_id).eq('plan_id',plan.id),()=>active),
       pagedRows<FranchiseReview>(()=>franchiseClient.from('uni_franchise_reviews').select('*').eq('tenant_id',plan.tenant_id).eq('plan_id',plan.id),()=>active)
     ]);
     if(!active)return;
     if([...e,...r].some(x=>x.tenant_id!==plan.tenant_id||x.plan_id!==plan.id)||new Set(e.map(x=>x.id)).size!==e.length||new Set(r.map(x=>x.id)).size!==r.length)throw Error();
     setEvidence(e);setReviews(r);
   }catch{if(active){setEvidence([]);setReviews([]);setError('Evidence records could not be verified. No readiness status or changes are available.');}}
   finally{if(active)setLoading(false);}})();
   return()=>{active=false;};
 },[authorised,plan.id,plan.tenant_id,refresh]);
 const progress=evidenceProgress(evidence,reviews,today());
 const pending=evidence.filter(e=>e.created_by!==user?.id&&e.valid_until>=today()&&!reviews.some(r=>r.submission_id===e.id)&&progress.some(p=>p.evidence?.id===e.id));
 async function submit(e:React.FormEvent){
   e.preventDefault();if(!authorised||loading||error||lock.current)return;
   if(!reference(ref.trim())||!expiry||expiry<today()){setNotice('Use an opaque evidence reference and a non-expired date.');return;}
   lock.current=true;setBusy(true);setNotice('');
   try{
     const {data,error}=await franchiseClient.from('uni_franchise_evidence').insert({tenant_id:plan.tenant_id,plan_id:plan.id,check_key:check,evidence_ref:ref.trim(),valid_until:expiry}).select('id,tenant_id,plan_id').single();
     if(error||!data||data.tenant_id!==plan.tenant_id||data.plan_id!==plan.id)throw Error();
     setRef('');setExpiry('');setNotice('Evidence reference recorded for independent planning review.');
   }catch{setNotice('Submission was not confirmed. Refresh and inspect existing records before retrying.');}
   finally{lock.current=false;setBusy(false);setRefresh(v=>v+1);}
 }
 async function review(e:React.FormEvent){
   e.preventDefault();if(!authorised||!hq||loading||error||lock.current)return;
   if(!pending.some(x=>x.id===submission)||!reference(reviewRef.trim())){setNotice('Select a current independent submission and enter a review reference.');return;}
   lock.current=true;setBusy(true);setNotice('');
   try{
     const {data,error}=await franchiseClient.from('uni_franchise_reviews').insert({tenant_id:plan.tenant_id,plan_id:plan.id,submission_id:submission,decision,review_ref:reviewRef.trim()}).select('id,submission_id').single();
     if(error||!data||data.submission_id!==submission)throw Error();
     setSubmission('');setReviewRef('');setNotice('Planning review recorded. This is not a legal, financial or launch approval.');
   }catch{setNotice('Review not confirmed. Refresh records; it may already have been reviewed.');}
   finally{lock.current=false;setBusy(false);setRefresh(v=>v+1);}
 }
 if(!authorised)return null;
 return <section className={section} aria-labelledby="franchise-operating-review">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="franchise-operating-review" className="text-lg font-semibold">Franchise operating readiness · P1–P8</h2><p className="text-sm text-muted-foreground">Plan revision {plan.revision}. New revisions require new evidence review.</p></div><Button variant="outline" disabled={busy||loading} onClick={()=>setRefresh(v=>v+1)}>Refresh review</Button></div>
   <p className="rounded-lg border p-3 text-sm">No activation, tenancy execution, settlement, payroll or course release is possible from this workspace. Use references only; never enter CNICs, bank account details, student IDs or confidential documents.</p>
   {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}{loading&&<p role="status">Verifying readiness evidence…</p>}
   {!loading&&!error&&<>
     <p className="text-sm font-medium">{progress.filter(p=>p.status==='accepted_for_planning').length} of {progress.length} checks accepted for planning. Launch remains blocked.</p>
     <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{progress.map(p=><div key={p.key} className="min-w-0 rounded-lg border p-3"><p className="text-xs text-muted-foreground">{p.phase}</p><h3 className="font-medium">{p.label}</h3><p className="mt-1 text-sm">{statusLabels[p.status]}</p>{p.evidence&&<p className="text-xs text-muted-foreground break-all">Ref: {evidence.find(x=>x.id===p.evidence?.id)?.evidence_ref} · Valid to {p.evidence.valid_until}</p>}</div>)}</div>
     <form className="space-y-3 rounded-lg border p-4" onSubmit={submit}><h3 className="font-semibold">Submit evidence reference</h3><div className="grid gap-3 sm:grid-cols-3">
       <label className="text-sm font-medium">Check<select className={field} value={check} onChange={e=>setCheck(e.target.value as FranchiseCheck)}>{franchiseChecks.map(([k,p,l])=><option value={k} key={k}>{p} · {l}</option>)}</select></label>
       <label className="text-sm font-medium">Opaque reference<Input className="mt-1" required maxLength={100} value={ref} onChange={e=>setRef(e.target.value)}/></label>
       <label className="text-sm font-medium">Valid until<Input className="mt-1" required type="date" min={today()} value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
     </div><Button type="submit" disabled={busy}>Submit for review</Button></form>
     {hq&&<form className="space-y-3 rounded-lg border p-4" onSubmit={review}><h3 className="font-semibold">Independent HQ review</h3><p className="text-sm text-muted-foreground">Self-review and expired evidence are blocked. Only another authorised HQ reviewer may accept an HQ submission.</p><div className="grid gap-3 sm:grid-cols-3">
       <label className="text-sm font-medium">Submission<select className={field} required value={submission} onChange={e=>setSubmission(e.target.value)}><option value="">Choose evidence</option>{pending.map(x=><option value={x.id} key={x.id}>{x.check_key} · {x.evidence_ref}</option>)}</select></label>
       <label className="text-sm font-medium">Decision<select className={field} value={decision} onChange={e=>setDecision(e.target.value as typeof decision)}><option value="accepted_for_planning">Accept for planning only</option><option value="changes_requested">Request changes</option></select></label>
       <label className="text-sm font-medium">Review reference<Input className="mt-1" required maxLength={100} value={reviewRef} onChange={e=>setReviewRef(e.target.value)}/></label>
     </div><Button type="submit" disabled={busy||!pending.length}>Record review</Button></form>}
     <details><summary className="cursor-pointer font-medium">Evidence history ({evidence.length})</summary><ul className="mt-2 space-y-2 text-sm">{evidence.map(x=><li key={x.id} className="break-all rounded-lg border p-2">{x.check_key} · {x.evidence_ref} · {x.created_at.slice(0,10)} · {reviews.find(r=>r.submission_id===x.id)?.decision.replaceAll('_',' ')||'Unreviewed'}</li>)}</ul></details>
   </>}
 </section>;
}
export function FranchiseSettlementPreview(){
 const [events,setEvents]=useState<DraftEvent[]>([]),[ref,setRef]=useState(''),[channel,setChannel]=useState<RevenueChannel>('classroom'),[kind,setKind]=useState<DraftEvent['kind']>('receipt'),[amount,setAmount]=useState(''),[excluded,setExcluded]=useState('0'),[original,setOriginal]=useState(''),[notice,setNotice]=useState('');
 const totals=reconcileFranchiseDraft(events);
 function add(e:React.FormEvent){
   e.preventDefault();setNotice('');
   try{
     const next=[...events,{ref:ref.trim(),channel,kind,amountMinor:minor(amount),excludedMinor:minor(excluded),...(kind==='refund'?{originalRef:original}: {})}];
     reconcileFranchiseDraft(next);setEvents(next);setRef('');setAmount('');setExcluded('0');setOriginal('');
   }catch(e){setNotice(e instanceof Error?e.message:'Invalid preview event.');}
 }
 return <section className={section}><h2 className="text-lg font-semibold">Draft settlement reconciliation</h2>
   <p className="text-sm text-muted-foreground">Session-only calculation for hypothetical or redacted references. Not saved, not verified against finance providers, not an invoice or payable. Refunds must reference a receipt in this preview. No real funds move.</p>
   <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
     <label className="text-sm font-medium">Event reference<Input className="mt-1" required maxLength={100} value={ref} onChange={e=>setRef(e.target.value)}/></label>
     <label className="text-sm font-medium">Revenue stream<select className={field} value={channel} onChange={e=>{setChannel(e.target.value as RevenueChannel);setOriginal('');}}>{[['classroom','Classroom'],['hybrid','Hybrid'],['consultancy','Consultancy'],['online_agent','Online referral']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
     <label className="text-sm font-medium">Event type<select className={field} value={kind} onChange={e=>setKind(e.target.value as DraftEvent['kind'])}><option value="receipt">Receipt</option><option value="refund">Refund</option></select></label>
     <label className="text-sm font-medium">Gross amount (PKR)<Input className="mt-1" required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
     <label className="text-sm font-medium">Excluded tax/pass-through (PKR)<Input className="mt-1" required inputMode="decimal" value={excluded} onChange={e=>setExcluded(e.target.value)}/></label>
     {kind==='refund'&&<label className="text-sm font-medium">Original receipt<select className={field} required value={original} onChange={e=>setOriginal(e.target.value)}><option value="">Choose receipt</option>{events.filter(x=>x.kind==='receipt'&&x.channel===channel).map(x=><option key={x.ref} value={x.ref}>{x.ref}</option>)}</select></label>}
     <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit">Add preview event</Button><Button type="button" variant="outline" onClick={()=>{setEvents([]);setNotice('Preview cleared.');setOriginal('');}}>Clear preview</Button></div>
   </form>{notice&&<p role="status">{notice}</p>}
   <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{([['Net received after refunds',totals.gross],['Excluded charges',totals.excluded],['HQ royalty (20%)',totals.royalty],['Agent commission (5% proposed)',totals.commission],['HQ allocated revenue',totals.hqShare],['Branch allocated revenue',totals.branchShare]] as [string,number][]).map(([l,v])=><div key={l} className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">{l}</p><p className="text-xl font-semibold tabular-nums">{formatPkr(v)}</p></div>)}</div>
   <details><summary className="cursor-pointer font-medium">Preview events ({events.length})</summary><ul className="mt-2 space-y-2 text-sm">{events.map(x=><li key={x.ref} className="break-all rounded-lg border p-2">{x.ref} · {x.channel.replaceAll('_',' ')} · {x.kind} · {formatPkr(x.amountMinor)}{x.originalRef?' · Original '+x.originalRef:''}</li>)}</ul></details>
 </section>;
}
