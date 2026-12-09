import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {readRecovery,recoveryReason,recoveryAmount,type RecoveryScope,type RecoveryItem} from '@/lib/finance/paymentRecovery';

export default function PaymentRecoveryDesk(){
 const {user,loading}=useAuth();
 if(loading||!user?.id||!user.tenantId||!user.roles?.includes(user.role)||(user.role!=='finance_officer'&&user.role!=='centre_director'))return null;
 return <Desk key={JSON.stringify([user.id,user.tenantId,user.role])} scope={{tenant:user.tenantId,actor:user.id,role:user.role}}/>;
}
function Desk({scope}:{scope:RecoveryScope}){
 const [items,setItems]=useState<RecoveryItem[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[provider,setProvider]=useState('all'),[mode,setMode]=useState('all'),[now,setNow]=useState(Date.now());
 const alive=useRef(false),generation=useRef(0),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
 async function load(){
  if(lock.current)return;lock.current=true;setBusy(true);setError(false);setItems(null);const token=++generation.current;
  try{
   const r=await db.rpc('get_uni_payment_recovery',{p_tenant:scope.tenant,p_role:scope.role});
   if(!alive.current||token!==generation.current)return;
   const rows=r.error?null:readRecovery(r.data,scope);if(!rows)throw Error();
   setItems(rows);setNow(Date.now());
  }catch{if(alive.current&&token===generation.current)setError(true);}
  finally{lock.current=false;if(alive.current&&token===generation.current)setBusy(false);}
 }
 const shown=(items||[]).slice(0,50).filter(x=>(provider==='all'||x.provider===provider)&&(mode==='all'||x.mode===mode));
 return <section className="rounded-2xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="payment-recovery">
 <div className="flex flex-wrap justify-between items-start gap-3"><div className="min-w-0"><h2 id="payment-recovery" className="text-xl font-bold">Unresolved checkout recovery</h2><p className="mt-2 text-sm text-muted-foreground">Read the existing durable reservations only after institutional access is verified. A timeout or expired link is not proof of an unpaid transaction. Test and live records are kept separate. No provider action or invoice change is available here.</p></div><Button variant="outline" disabled={busy} onClick={()=>void load()}>{busy?'Checking recovery records…':'Check unresolved attempts'}</Button></div>
 {error&&<p role="alert" className="text-sm rounded-lg border p-3">Recovery access or the managed reservation schema is unavailable. Ask finance to verify the protected release before retrying. No balance or checkout outcome is inferred.</p>}
 {items&&<><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Recovery provider<select value={provider} onChange={e=>setProvider(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All providers</option><option value="stripe">Stripe</option><option value="adyen">Adyen</option></select></label><label className="text-sm font-medium">Recovery environment<select value={mode} onChange={e=>setMode(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All environments</option><option value="live">Live</option><option value="test">Test</option></select></label></div>
 <p role="status" className="text-sm text-muted-foreground">{shown.length} matching unresolved records in the loaded sample.{items.length===51?' Only the oldest 50 are shown; more records exist.':''}</p>
 {!shown.length&&<p className="text-sm rounded-lg border p-3">No unresolved records match this verified response. This is not a provider settlement or health check.</p>}
 <div className="grid gap-3 lg:grid-cols-2">{shown.map(a=><article key={a.id} className="min-w-0 rounded-xl border p-4 space-y-2 [overflow-wrap:anywhere]"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold capitalize">{a.provider} · {a.mode}</h3><p className="font-bold tabular-nums">{recoveryAmount(a.amount_minor)}</p></div><p className="text-xs font-mono">Invoice {a.invoice_id}</p><p className="text-xs font-mono">Attempt {a.id}</p><p className="text-sm font-medium">{recoveryReason(a,now)}</p><p className="text-xs text-muted-foreground">Created {new Date(a.created_at).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</p>{a.provider_expires_at&&<p className="text-xs text-muted-foreground">Recorded expiry {new Date(a.provider_expires_at).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</p>}</article>)}</div><Button variant="outline" onClick={()=>{generation.current++;setItems(null);setError(false);}}>Clear recovery view</Button></>}
 </section>;
}
