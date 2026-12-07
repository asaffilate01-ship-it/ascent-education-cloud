import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {pakistanStatementMonth,readAgentStatement,statementStatuses,type Statement,type StatementLine} from '@/lib/agentCommissionStatement';
const labels={pending_owner_approval:'Awaiting owner review',approved:'Approved',paid:'Recorded paid',disputed:'Disputed'};
export default function AgentCommissionStatement(){
 const {user,loading}=useAuth();
 if(loading||!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!['agent','centre_director','finance_officer'].includes(user.role))return <DashboardLayout title="Agent commission statements"><p role="alert">Verified agent or centre finance membership required.</p></DashboardLayout>;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:string}){
 const [month,setMonth]=useState(pakistanStatementMonth()),[filter,setFilter]=useState('all'),[data,setData]=useState<Statement|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [page,setPage]=useState(0),[selected,setSelected]=useState(''),[reference,setReference]=useState(''),[uncertain,setUncertain]=useState(false);
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function load(){
  setData(null);setError('');setSelected('');setReference('');setPage(0);
  try{
   const q=await db.rpc('get_uni_agent_commission_statement',{p_tenant:tenant,p_role:role,p_month:month+'-01'});
   const checked=q.error?null:readAgentStatement(q.data,{tenant,actor,role,month});
   if(!checked)throw Error();
   if(alive.current)setData(checked);
  }catch{if(alive.current)setError('Statement could not be verified. No amounts or review actions are available.');}
 }
 async function refresh(){if(lock.current)return;lock.current=true;setBusy(true);try{await load();}finally{lock.current=false;if(alive.current)setBusy(false);}}
 useEffect(()=>{void refresh();},[month,tenant,role]);
 async function review(row:StatementLine,decision:'approved'|'disputed'){
  if(role!=='centre_director'||lock.current||uncertain||!data?.enabled||row.status!=='pending_owner_approval'||reference.trim().length<10||
   !window.confirm('Record '+labels[decision].toLowerCase()+' for this exact PKR '+row.signed_pkr+' entry? This does not pay the agent.'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const q=await db.rpc('review_uni_agent_commission_line',{p_tenant:tenant,p_line:row.id,p_expected_amount:row.signed_pkr,p_decision:decision,p_reference:reference.trim()});
   if(q.error||q.data!==row.id)throw Error();
   if(alive.current){setNotice('Review confirmed. No payment was initiated.');await load();}
  }catch{if(alive.current){setUncertain(true);setData(null);setError('Review not confirmed. Refresh the statement and reconcile the recorded decision before any further review.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const agent=role==='agent';
 const rows=(data?.items||[]).filter(r=>filter==='all'||r.status===filter),pages=Math.max(1,Math.ceil(rows.length/15)),current=Math.min(page,pages-1);
 const totals=data?.totals;
 return <DashboardLayout title="Agent commission statements" subtitle="Verified direct 5% student-fee commission entries · Pakistan time" showShortcuts={false}>
 <div className="space-y-5 min-w-0">
  <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to={agent?'/agent/financials':role==='centre_director'?'/director/agent-governance':'/finance/agent-referrals'}>Back to {agent?'financials':'fee attribution'}</Link></Button><Button variant="outline" onClick={()=>void refresh()} disabled={busy}>Refresh statement</Button></div>
  <section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Statement period</h2><p className="text-sm text-muted-foreground">Entries use the month of the verified fee or refund event in Pakistan time, not the month a commission is paid. Approval is not a payout. Negative adjustments reduce recorded commission. No bank transfer is initiated here.</p><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm">Statement month<Input type="month" value={month} min="2000-01" max="2099-12" disabled={busy} onChange={e=>{if(/^20\d{2}-(0[1-9]|1[0-2])$/.test(e.target.value)){setData(null);setMonth(e.target.value);setFilter('all');setNotice('');}}}/></label><label className="block text-sm">Entry status<select className="min-h-11 w-full rounded-md border bg-background px-3" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);setSelected('');setReference('');}}><option value="all">All visible statuses</option>{statementStatuses.filter(s=>!agent||['approved','paid'].includes(s)).map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label></div></section>
  {busy&&!data&&<p role="status">Verifying the requested statement…</p>}{error&&<p role="alert" className="rounded-lg border p-3">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {uncertain&&<Button disabled={busy||!data?.enabled} variant="outline" onClick={()=>{if(window.confirm('Have you refreshed the records and independently reconciled the earlier review?')){setUncertain(false);setError('');}}}>Confirm reconciliation before continuing</Button>}
  {data&&!data.enabled&&<p className="rounded-xl border bg-card p-4">Statement service is not activated. The reviewed fee ledger, governance and statement migrations and centre gates are required.</p>}
  {data?.enabled&&totals&&<>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(totals).filter(([,v])=>v!==null).map(([key,value])=><article key={key} className="min-w-0 rounded-xl border bg-card p-4"><p className="text-sm">{key==='paid'?'Recorded paid / adjusted':key==='pending'?'Pending owner review':key==='approved'?'Approved / adjusted':'Disputed'}</p><p className="mt-2 break-words text-xl font-semibold tabular-nums">PKR {value}</p></article>)}</div>
   {agent&&<p className="text-sm text-muted-foreground">Only your approved and recorded paid entries are included. Pending or disputed amounts are not shown, and these totals are not a bank balance or payout promise.</p>}
   <section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Commission entries</h2><p role="status" className="text-sm text-muted-foreground">{data.count} eligible visible entries in this month. {data.count>101?'Totals cover the full month; details are limited to the latest 101. ':''}{rows.length} returned entries match your filter.</p>
    {!rows.length&&<p>No matching commission entries returned.</p>}
    <div className="grid gap-3 lg:grid-cols-2">{rows.slice(current*15,current*15+15).map(row=><article className="min-w-0 rounded-lg border p-3 space-y-2" key={row.id}>
     <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{row.event_kind==='refund'?'Refund adjustment':'Tuition receipt commission'}</h3><p className="font-semibold tabular-nums break-words">PKR {row.signed_pkr}</p></div>
     {!agent&&<p className="text-sm break-words">{row.agent_name}</p>}<p className="text-sm">{labels[row.status]} · {new Date(row.verified_at).toLocaleString('en-PK',{timeZone:'Asia/Karachi'})} PKT</p>
     <p className="text-xs text-muted-foreground break-all">Entry {row.id.slice(0,12)}{row.reviewed?' · Reviewed in the statement service':''}</p>
     {role==='centre_director'&&row.status==='pending_owner_approval'&&<>{selected===row.id?<div className="space-y-2 border-t pt-3"><label className="block text-sm">Reviewed settlement or adjustment reference<Input value={reference} maxLength={200} onChange={e=>setReference(e.target.value)} disabled={busy||uncertain}/></label><p className="text-xs text-muted-foreground">Verify the original receipt and any refund independently. Do not enter personal or bank details here.</p><div className="flex flex-wrap gap-2"><Button disabled={busy||uncertain||reference.trim().length<10} onClick={()=>void review(row,'approved')}>Approve entry</Button><Button variant="outline" disabled={busy||uncertain||reference.trim().length<10} onClick={()=>void review(row,'disputed')}>Record dispute</Button></div></div>:<Button variant="outline" disabled={busy||uncertain} onClick={()=>{setSelected(row.id);setReference('');}}>Review entry</Button>}</>}
    </article>)}</div>
    {pages>1&&<nav aria-label="Statement pages" className="flex flex-wrap items-center gap-3"><Button variant="outline" disabled={current===0} onClick={()=>{setPage(current-1);setSelected('');}}>Previous</Button><p>Page {current+1} of {pages}</p><Button variant="outline" disabled={current+1>=pages} onClick={()=>{setPage(current+1);setSelected('');}}>Next</Button></nav>}
   </section>
  </>}
 </div></DashboardLayout>;
}
