import PaymentRecoveryDesk from '@/components/finance/PaymentRecoveryDesk';
import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {AlertCircle,CheckCircle2,ReceiptText,RefreshCw} from 'lucide-react';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatusBadge from '@/components/ui/StatusBadge';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {displayPaymentAmount,PAGE_SIZE,paymentColumns,paymentException,paymentStatuses,summarisePaymentPage,validatePaymentPage,type LedgerPayment,type PaymentSource} from '@/lib/finance/paymentLedger';

const displayDate=(v:string)=>new Date(v).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})+' PKT';

export default function PaymentOperations(){
 const {user,loading}=useAuth();
 const permitted=!loading&&!!user?.id&&user.roles?.includes(user.role)&&['finance_officer','centre_director','superadmin'].includes(user.role);
 const invoiceRoute=user?.role==='superadmin'?'/landlord/finance':user?.role==='centre_director'?'/director/finance':'/finance';
 return <DashboardLayout title="Payment Operations" subtitle="Recorded invoice payments and institutional transactions">
 {!permitted?<p role="alert">A verified finance role is required to view payment records.</p>:!user?.tenantId?<p role="alert">A centre assignment is required to view payment records.</p>:
 <div className="space-y-5"><PaymentLedger key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} invoiceRoute={invoiceRoute}/><PaymentRecoveryDesk/></div>}
 </DashboardLayout>;
}
function PaymentLedger({tenant,invoiceRoute}:{tenant:string;invoiceRoute:string}){
 const [source,setSource]=useState<PaymentSource>('invoice'),[status,setStatus]=useState('all'),[page,setPage]=useState(0),[refresh,setRefresh]=useState(0);
 const [query,setQuery]=useState(''),[exceptionsOnly,setExceptionsOnly]=useState(false);
 const requestKey=JSON.stringify([source,status,page,refresh]);
 const [result,setResult]=useState<{key:string;rows:LedgerPayment[];count:number;error:boolean}|null>(null);
 const current=result?.key===requestKey?result:null;
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   try{
    let request=db.from(source==='invoice'?'payments':'education_payment_transactions').select(paymentColumns[source],{count:'exact'}).eq('tenant_id',tenant);
    if(status!=='all')request=request.eq('status',status);
    const response=await request.order(source==='invoice'?'created_at':'initiated_at',{ascending:false}).order('id',{ascending:false}).range(page*PAGE_SIZE,(page+1)*PAGE_SIZE-1);
    if(!active)return;
    const checked=validatePaymentPage(response,{tenant,source,status,page});
    if(!checked)throw Error('Unavailable');
    setResult({key:requestKey,...checked,error:false});
   }catch{if(active)setResult({key:requestKey,rows:[],count:0,error:true});}
  };
  void load();return()=>{active=false;};
 },[tenant,source,status,page,refresh,requestKey]);
 const counts=useMemo(()=>summarisePaymentPage(current?.rows||[],source),[current,source]);
 const visible=(current?.rows||[]).filter(row=>(!exceptionsOnly||paymentException(row,source)!==null)&&[row.id,row.invoice_id,row.method,row.reference_number,row.bank_reference,row.status].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 function resetView(){setQuery('');setExceptionsOnly(false);}
 return <div className="min-w-0 space-y-4">
 <section className="rounded-2xl border bg-card p-4 sm:p-6" aria-labelledby="payment-desk">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Finance · reconciliation review</p><h2 id="payment-desk" className="mt-1 text-xl font-bold">Payment review desk</h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">{source==='invoice'?'Invoice payments include manual records awaiting verification and payments recorded by the Stripe callback. Pending records do not confirm funds received.':'Institutional transactions use a separate ledger. These records are not combined with invoice payments and do not confirm that a provider is connected.'}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" className="min-h-11" onClick={()=>setRefresh(v=>v+1)}><RefreshCw aria-hidden="true" className="mr-2 size-4"/>Refresh payments</Button><Button asChild variant="outline" className="min-h-11"><Link to={invoiceRoute}>Review invoices</Link></Button></div></div>
  <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Ledger<select aria-label="Ledger" className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={source} onChange={e=>{setSource(e.target.value as PaymentSource);setStatus('all');setPage(0);resetView();}}><option value="invoice">Invoice payments</option><option value="institutional">Institutional transactions</option></select></label>
  <label className="block text-sm font-medium">Status<select aria-label="Status" className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);resetView();}}><option value="all">All statuses</option>{paymentStatuses[source].map(s=><option key={s} value={s}>{s}</option>)}</select></label></div>
 </section>
 {!current?<p role="status">Loading payment records…</p>:current.error?<section role="alert" className="rounded-xl border p-4"><h3 className="font-semibold">Payment records could not be loaded. Totals are unavailable.</h3><p className="mt-2 text-sm text-muted-foreground">{source==='institutional'?'The separate institutional ledger may not yet be installed or authorised for your centre. Confirm managed schema and provider readiness.':'Refresh the centre-scoped ledger or ask finance to verify access and record integrity.'}</p><Button className="mt-3" variant="outline" onClick={()=>setRefresh(v=>v+1)}>Retry payments</Button></section>:<>
 <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{[{label:'Records on this page',value:counts.shown,icon:ReceiptText},{label:source==='invoice'?'Recorded verified':'Recorded settled',value:counts.recordedComplete,icon:CheckCircle2},{label:'Review flags on this page',value:counts.review,icon:AlertCircle}].map(({label,value,icon:Icon})=><article key={label} className="rounded-xl border bg-card p-3"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon aria-hidden="true" className="size-4 shrink-0"/>{label}</div><p className="mt-2 text-xl font-bold tabular-nums">{value}</p></article>)}</div>
 <section className="rounded-xl border bg-card p-4"><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Search this page<Input type="search" className="mt-1 min-h-11" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Reference, transaction or method"/></label><label className="flex min-h-11 items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={exceptionsOnly} onChange={e=>setExceptionsOnly(e.target.checked)}/> Only records needing review on this page</label></div><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm">{current.count} matching records · Page {page+1}</p>{(query||exceptionsOnly)&&<Button variant="ghost" onClick={resetView}>Clear page filters</Button>}</div><p className="mt-1 text-xs text-muted-foreground">Search and flags cover the loaded page only. Recorded status and verification timestamps do not establish bank reconciliation.</p></section>
 {current.rows.length===0?<p>{current.count===0?'No payment records match this ledger and status.':'No records remain on this page. Return to the previous page or refresh.'}</p>:visible.length===0?<p className="rounded-xl border p-4 text-sm">No records on this page match your review filters.</p>:<>
 <div className="grid gap-3 lg:hidden">{visible.map(row=><article key={row.id} className="min-w-0 rounded-xl border bg-card p-4 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-start justify-between gap-2"><p className="text-lg font-bold tabular-nums">{displayPaymentAmount(row,source)}</p><StatusBadge status={row.status}/></div><dl className="mt-3 grid grid-cols-[minmax(5rem,auto)_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm"><dt className="text-muted-foreground">Recorded</dt><dd>{displayDate(row.created_at)}</dd><dt className="text-muted-foreground">Reference</dt><dd>{row.reference_number||row.bank_reference||'No reference'}</dd><dt className="text-muted-foreground">{source==='invoice'?'Invoice':'Transaction'}</dt><dd className="font-mono">{row.invoice_id||row.id}</dd><dt className="text-muted-foreground">Method</dt><dd>{row.method.replace(/_/g,' ')}</dd><dt className="text-muted-foreground">Verified</dt><dd>{row.verified_at?displayDate(row.verified_at):'—'}</dd></dl>{paymentException(row,source)&&<p className="mt-3 rounded-lg border p-2 text-sm"><AlertCircle aria-hidden="true" className="mr-1 inline size-4"/>{paymentException(row,source)}</p>}</article>)}</div>
 <div className="hidden surface-card overflow-x-auto lg:block"><table className="w-full text-sm"><caption className="sr-only">{source==='invoice'?'Invoice payments':'Institutional transactions'}</caption><thead><tr>{['Recorded (PKT)','Invoice / transaction','Method','Reference','Amount','Status','Verified (PKT)','Review flag'].map(label=><th key={label} scope="col" className="p-3 text-left">{label}</th>)}</tr></thead><tbody>{visible.map(row=><tr key={row.id} className="border-t"><td className="p-3">{displayDate(row.created_at)}</td><td className="p-3 font-mono break-all">{row.invoice_id||row.id}</td><td className="p-3">{row.method.replace(/_/g,' ')}</td><td className="p-3 break-all">{row.reference_number||row.bank_reference||'No reference'}</td><td className="p-3 whitespace-nowrap tabular-nums">{displayPaymentAmount(row,source)}</td><td className="p-3"><StatusBadge status={row.status}/></td><td className="p-3">{row.verified_at?displayDate(row.verified_at):'—'}</td><td className="p-3">{paymentException(row,source)||'—'}</td></tr>)}</tbody></table></div>
 </>}
 <nav aria-label="Payment pages" className="flex flex-wrap gap-2"><Button variant="outline" disabled={page===0} onClick={()=>{resetView();setPage(v=>v-1);}}>Previous page</Button><Button variant="outline" disabled={(page+1)*PAGE_SIZE>=current.count} onClick={()=>{resetView();setPage(v=>v+1);}}>Next page</Button></nav>
 </>}
 </div>;
}
