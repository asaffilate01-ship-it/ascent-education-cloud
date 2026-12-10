import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {franchiseClient,type FranchisePlan} from '@/integrations/supabase/franchise-types';
import {parseFranchiseReceiptReview,type FranchiseReceiptReview as ReceiptReview} from '@/lib/franchiseReceiptReview';
import {formatPkr} from '@/lib/franchisePlanning';
import {useAuth} from '@/contexts/AuthContext';

export default function FranchiseReceiptReview({plan,hq}:{plan:FranchisePlan;hq:boolean}){
 const {user}=useAuth();
 const allowed=!!user&&(hq?user.role==='superadmin'&&user.roles.includes('superadmin'):user.role==='centre_director'&&user.roles.includes('centre_director')&&user.tenantId===plan.tenant_id);
 const [month,setMonth]=useState(''),[result,setResult]=useState<ReceiptReview|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const generation=useRef(0),lock=useRef(false);
 useEffect(()=>()=>{generation.current++;lock.current=false},[plan.id,user?.id,user?.role]);
 const clear=()=>{generation.current++;lock.current=false;setResult(null);setError('');setBusy(false)};
 async function load(e:React.FormEvent){
  e.preventDefault();
  if(!allowed||lock.current)return;
  clear();
  const date=month+'-01';
  if(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(date)){setError('Select a completed reporting month.');return;}
  const ticket=++generation.current;lock.current=true;setBusy(true);
  try{
   const {data,error}=await franchiseClient.rpc('get_uni_franchise_receipt_review',{p_tenant:plan.tenant_id,p_month:date});
   if(generation.current!==ticket)return;
   if(error)throw Error();
   const parsed=parseFranchiseReceiptReview(data,date);if(!parsed)throw Error();
   setResult(parsed);
  }catch{if(generation.current===ticket)setError('Receipt evidence is unavailable or unverified. Confirm the managed receipt-review patch, approved session and completed month. No amount has been inferred.');}
  finally{if(generation.current===ticket){setBusy(false);lock.current=false;}}
 }
 if(!allowed)return null;
 return <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="franchise-receipt-title">
  <h2 id="franchise-receipt-title" className="text-lg font-semibold">Read-only Stripe receipt evidence</h2>
  <p className="text-sm text-muted-foreground">Completed months in Pakistan time. The existing Stripe receipt ledger is cross-checked with verified payments and invoice scope. No student or payment identifiers are returned.</p>
  <p className="rounded-lg border p-3 text-sm">This is matched live tuition gross only. It does not establish net receipts, classroom versus online attribution, agent eligibility, refunds, taxes, bank settlement or the 20% royalty. Reconcile those separately with the monthly manual declaration.</p>
  <form onSubmit={load} className="flex flex-wrap items-end gap-3"><label className="text-sm font-medium">Reporting month<Input className="mt-1 min-h-11" required type="month" value={month} onChange={e=>{clear();setMonth(e.target.value);}}/></label><Button type="submit" disabled={busy||!month}>{busy?'Checking evidence…':'Check receipt evidence'}</Button></form>
  {error&&<p role="alert" className="rounded-lg border p-3">{error}</p>}
  {result&&<div aria-live="polite" className="space-y-3"><p className="font-medium">{result.month.slice(0,7)} · gross evidence, not a settlement</p><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{([['Matched live tuition gross',formatPkr(result.matchedMinor)],['Matched tuition receipts',String(result.matchedCount)],['Live receipts requiring review',String(result.reviewCount)],['Other invoice types',String(result.otherTypeCount)],['Test receipts excluded',String(result.testCount)]] as [string,string][]).map(([label,value])=><div key={label} className="min-w-0 rounded-lg border p-3"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums break-words">{value}</p></div>)}</div>
  <p className="text-sm text-muted-foreground">{result.reviewCount?'Resolve receipt mismatches before further reconciliation.':'No mismatches in the returned scope. Refund and revenue-stream verification still required.'} A zero total is not proof of zero revenue from other payment rails.</p></div>}
 </section>;
}
