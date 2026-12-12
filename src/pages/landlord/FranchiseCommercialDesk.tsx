import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {franchiseClient,type FranchisePlan,type MonthlyReturn,type ReturnReview,type CommercialRecord,type CommercialRecordInput} from '@/integrations/supabase/franchise-types';
import {monthlyFields,monthlyTotals,monthlyCsv,isClosedMonth,latestReturns,commercialKinds,type MonthlyAmounts,type MonthlyKey,type CommercialKind,type CommercialBasis} from '@/lib/franchiseCommercial';
import {formatPkr,minor} from '@/lib/franchisePlanning';
import {pagedRows} from '@/lib/pagedRows';
import {downloadText} from '@/lib/downloadText';
import FranchiseEvidenceVault from './FranchiseEvidenceVault';
const field='mt-1 min-h-11 w-full rounded-md border bg-background px-3 py-2';
const section='rounded-xl border bg-card p-4 sm:p-6 space-y-4';
const reference=(v:string)=>/^[A-Za-z0-9._:-]{1,100}$/.test(v);
const today=()=>new Date().toISOString().slice(0,10);
const empty=()=>Object.fromEntries(monthlyFields.map(([k])=>[k,'0'])) as Record<MonthlyKey,string>;
export function FranchiseCommercialDesk({plan,hq}:{plan:FranchisePlan;hq:boolean}){
 const {user}=useAuth();
 const allowed=!!user&&(hq?user.role==='superadmin'&&user.roles.includes('superadmin'):user.role==='centre_director'&&user.roles.includes('centre_director')&&user.tenantId===plan.tenant_id);
 const [returns,setReturns]=useState<MonthlyReturn[]>([]),[reviews,setReviews]=useState<ReturnReview[]>([]),[records,setRecords]=useState<CommercialRecord[]>([]);
 const [refresh,setRefresh]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const [month,setMonth]=useState(''),[evidence,setEvidence]=useState(''),[amounts,setAmounts]=useState(empty);
 const [chosen,setChosen]=useState(''),[decision,setDecision]=useState<ReturnReview['decision']>('accepted_for_review'),[reviewRef,setReviewRef]=useState('');
 const [kind,setKind]=useState<CommercialKind>('application'),[recordRef,setRecordRef]=useState(''),[version,setVersion]=useState('1'),[starts,setStarts]=useState(''),[ends,setEnds]=useState(''),[basis,setBasis]=useState<CommercialBasis>('not_applicable'),[rate,setRate]=useState('0');
 useEffect(()=>{
  let active=true;setLoading(true);setError('');setReturns([]);setReviews([]);setRecords([]);
  if(!allowed){setLoading(false);return;}
  void(async()=>{try{
   const [m,r,c]=await Promise.all([
    pagedRows<MonthlyReturn>(()=>franchiseClient.from('uni_franchise_monthly_returns').select('*').eq('tenant_id',plan.tenant_id),()=>active),
    pagedRows<ReturnReview>(()=>franchiseClient.from('uni_franchise_return_reviews').select('*').eq('tenant_id',plan.tenant_id),()=>active),
    pagedRows<CommercialRecord>(()=>franchiseClient.from('uni_franchise_commercial_records').select('*').eq('tenant_id',plan.tenant_id),()=>active)]);
   if(!active)return;
   if([m,r,c].some(rows=>rows.some(row=>row.tenant_id!==plan.tenant_id)||new Set(rows.map(row=>row.id)).size!==rows.length))throw Error();
   for(const row of m){const t=monthlyTotals(row);if(t.royalty!==row.royalty_minor||t.agent!==row.agent_minor||t.physical!==row.physical_eligible_minor||t.online!==row.online_eligible_minor)throw Error('Monthly calculation mismatch');}
   setReturns(m);setReviews(r);setRecords(c);
  }catch{if(active)setError('Commercial records or calculation consistency could not be verified. No write or export is available.');}finally{if(active)setLoading(false);}})();
  return()=>{active=false};
 },[allowed,plan.id,plan.tenant_id,refresh]);
 let parsed:MonthlyAmounts|null=null;
 try{const a=Object.fromEntries(monthlyFields.map(([k])=>[k,minor(amounts[k])])) as MonthlyAmounts;monthlyTotals(a);parsed=a;}catch{/* Invalid draft is never saved. */}
 const totals=parsed?monthlyTotals(parsed):null;
 const current=latestReturns(returns),pending=current.filter(r=>r.created_by!==user?.id&&!reviews.some(v=>v.return_id===r.id));
 const ready=allowed&&!loading&&!error&&!busy;
 async function mutate(action:()=>Promise<void>,success:string){
  if(!ready||lock.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{await action();setNotice(success);}catch{setNotice('Write was not confirmed. Refresh the records and check for an existing submission before retrying.');}
  finally{lock.current=false;setBusy(false);setRefresh(v=>v+1);}
 }
 async function saveReturn(e:React.FormEvent){
  e.preventDefault();const date=month+'-01';
  if(!parsed||!isClosedMonth(date,today())||!reference(evidence.trim())){setNotice('Enter a completed month, valid amounts and an opaque evidence reference.');return;}
  const revision=1+(current.find(x=>x.month_start===date)?.revision||0);
  const input={...parsed,tenant_id:plan.tenant_id,plan_id:plan.id,month_start:date,revision,evidence_ref:evidence.trim()};
  await mutate(async()=>{const {data,error}=await franchiseClient.from('uni_franchise_monthly_returns').insert(input).select('id,tenant_id,month_start,revision').single();
   if(error||!data||data.tenant_id!==plan.tenant_id||data.month_start!==date||data.revision!==revision)throw Error();
   setEvidence('');setAmounts(empty());},'Monthly manual declaration saved. It is not a verified ledger or payable.');
 }
 async function saveReview(e:React.FormEvent){
  e.preventDefault();const row=pending.find(x=>x.id===chosen);
  if(!hq||!row||!reference(reviewRef.trim())){setNotice('Choose an independent current return and enter a review reference.');return;}
  await mutate(async()=>{const {data,error}=await franchiseClient.from('uni_franchise_return_reviews').insert({tenant_id:row.tenant_id,plan_id:row.plan_id,return_id:row.id,decision,review_ref:reviewRef.trim()}).select('id,return_id').single();
   if(error||data?.return_id!==row.id)throw Error();setChosen('');setReviewRef('');},'Independent review recorded. This does not approve a settlement or payment.');
 }
 async function saveRecord(e:React.FormEvent){
  e.preventDefault();let amount:number;
  try{amount=minor(rate);}catch{setNotice('Invalid commercial rate.');return;}
  if(!reference(recordRef.trim())||!/^\d{1,5}$/.test(version)||Number(version)<1||Number(version)>10000||(ends&&(!starts||ends<starts))||(basis==='not_applicable'&&amount!==0)){setNotice('Check reference, version, dates and rate basis.');return;}
  const input:CommercialRecordInput={tenant_id:plan.tenant_id,plan_id:plan.id,record_kind:kind,record_ref:recordRef.trim(),version:Number(version),starts_on:starts||null,ends_on:ends||null,basis,amount_minor:amount};
  await mutate(async()=>{const {data,error}=await franchiseClient.from('uni_franchise_commercial_records').insert(input).select('id,tenant_id,plan_id').single();if(error||data?.tenant_id!==plan.tenant_id||data.plan_id!==plan.id)throw Error();setRecordRef('');},'Commercial reference saved; no contract has been signed or activated.');
 }
 if(!allowed)return null;
 return <section className={section} aria-labelledby="franchise-commercial-title">
  <div className="flex flex-wrap justify-between gap-3"><div><h2 id="franchise-commercial-title" className="text-lg font-semibold">Commercial records and monthly returns</h2><p className="text-sm text-muted-foreground">Tenant-scoped manual records · PKR · no live posting</p></div><Button variant="outline" disabled={busy||loading} onClick={()=>setRefresh(v=>v+1)}>Refresh commercial records</Button></div>
  <p className="rounded-lg border p-3 text-sm">Record only opaque references. Do not enter identity numbers, student data, bank details or private documents. These records are manual declarations and planning references, not legal approval, provider receipts or actual settlement statements.</p>
  {loading&&<p role="status">Verifying records…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!loading&&!error&&<>
   <form onSubmit={saveRecord} className="space-y-3 rounded-lg border p-4"><h3 className="font-semibold">Versioned commercial register</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    <label className="text-sm font-medium">Type<select className={field} value={kind} onChange={e=>setKind(e.target.value as CommercialKind)}>{commercialKinds.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
    <label className="text-sm font-medium">Reference<Input className="mt-1" required maxLength={100} value={recordRef} onChange={e=>setRecordRef(e.target.value)}/></label>
    <label className="text-sm font-medium">Version<Input className="mt-1" required inputMode="numeric" value={version} onChange={e=>setVersion(e.target.value)}/></label>
    <label className="text-sm font-medium">Start date<Input className="mt-1" type="date" value={starts} onChange={e=>setStarts(e.target.value)}/></label>
    <label className="text-sm font-medium">End date<Input className="mt-1" type="date" value={ends} onChange={e=>setEnds(e.target.value)}/></label>
    <label className="text-sm font-medium">Cost basis<select className={field} value={basis} onChange={e=>setBasis(e.target.value as CommercialBasis)}>{(['not_applicable','fixed','monthly','per_student','per_hour'] as const).map(b=><option key={b} value={b}>{b.replaceAll('_',' ')}</option>)}</select></label>
    <label className="text-sm font-medium">Indicative rate (PKR)<Input className="mt-1" inputMode="decimal" value={rate} onChange={e=>setRate(e.target.value)}/></label>
   </div><Button type="submit" disabled={!ready}>Save reference</Button></form>
   <details><summary className="cursor-pointer font-medium">Commercial record history ({records.length})</summary><div className="mt-3 grid gap-2 sm:grid-cols-2">{records.map(r=><div key={r.id} className="min-w-0 rounded-lg border p-3 text-sm"><strong>{commercialKinds.find(([k])=>k===r.record_kind)?.[1]}</strong><p className="break-all">{r.record_ref} · v{r.version}</p><p>{r.starts_on||'No start date'} — {r.ends_on||'No end date'}</p><p>{formatPkr(r.amount_minor)} · {r.basis.replaceAll('_',' ')}</p><p className="text-muted-foreground">Reference only; not executed</p></div>)}</div></details>
   <form onSubmit={saveReturn} className="space-y-4 rounded-lg border p-4"><h3 className="font-semibold">Monthly income and expenditure declaration</h3><p className="text-sm text-muted-foreground">Use a completed calendar month. Exclusions and refunds belong to their original income stream. A new revision supersedes an earlier declaration; never treat it as another month of revenue.</p>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Reporting month<Input className="mt-1" type="month" required value={month} onChange={e=>setMonth(e.target.value)}/></label><label className="text-sm font-medium">Evidence reference<Input className="mt-1" required maxLength={100} value={evidence} onChange={e=>setEvidence(e.target.value)}/></label></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{monthlyFields.map(([key,label])=><label className="text-sm font-medium" key={key}>{label} (PKR)<Input className="mt-1" inputMode="decimal" value={amounts[key]} onChange={e=>setAmounts(a=>({...a,[key]:e.target.value}))}/></label>)}</div>
    {totals?<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{([['HQ core franchise fee',totals.royalty],['Online agent commission (proposed)',totals.agent],['Branch allocated income',totals.branchRevenue],['Separate HQ service costs',totals.separateHqCharges],['Branch operating costs',totals.expenses],['Branch operating result',totals.branchResult]] as [string,number][]).map(([l,v])=><div className="rounded-lg border p-3" key={l}><p className="text-sm text-muted-foreground">{l}</p><p className="text-xl font-semibold tabular-nums break-words">{formatPkr(v)}</p></div>)}</div>:<p role="alert">Check amounts and exclusions.</p>}
    <Button type="submit" disabled={!ready||!parsed}>Submit manual return</Button>
   </form>
   <h3 className="font-semibold">Latest declaration by month</h3>
   {!current.length&&<p className="text-sm text-muted-foreground">No monthly returns recorded.</p>}
   <div className="grid gap-3 sm:grid-cols-2">{current.map(row=>{const t=monthlyTotals(row);const r=reviews.find(v=>v.return_id===row.id);return <div className="rounded-lg border p-4 space-y-2" key={row.id}><p className="font-semibold">{row.month_start.slice(0,7)} · revision {row.revision}</p><p className="text-sm">HQ royalty: {formatPkr(t.royalty)} · Branch result: {formatPkr(t.branchResult)}</p><p className="text-sm">{r?r.decision.replaceAll('_',' '):'Awaiting independent review'} · Manual declaration</p><Button variant="outline" size="sm" disabled={!ready} onClick={()=>downloadText('franchise-draft-'+row.month_start+'-r'+row.revision+'.csv',monthlyCsv(row.month_start,row.revision,row),'text/csv;charset=utf-8')}>Export draft CSV</Button></div>})}</div>
   {hq&&<form className="rounded-lg border p-4 space-y-3" onSubmit={saveReview}><h3 className="font-semibold">Independent review of monthly declaration</h3><div className="grid gap-3 sm:grid-cols-3"><label className="text-sm font-medium">Declaration<select className={field} required value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">Choose</option>{pending.map(r=><option key={r.id} value={r.id}>{r.month_start.slice(0,7)} · v{r.revision}</option>)}</select></label><label className="text-sm font-medium">Decision<select className={field} value={decision} onChange={e=>setDecision(e.target.value as typeof decision)}><option value="accepted_for_review">Accept manual declaration for review</option><option value="changes_requested">Request changes</option></select></label><label className="text-sm font-medium">Review reference<Input className="mt-1" required maxLength={100} value={reviewRef} onChange={e=>setReviewRef(e.target.value)}/></label></div><Button disabled={!ready||!pending.length} type="submit">Record review</Button></form>}
  </>}
  {!loading&&!error&&<FranchiseEvidenceVault key={plan.id} plan={plan} hq={hq}/>}
 </section>;
}
