import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {db} from '@/lib/db';
import {governanceId,readSubagentSnapshot,readFinanceSnapshot,type SubagentSnapshot,type FinanceSnapshot} from '@/lib/agentGovernanceSnapshot';
import {matchesLocalSearch} from '@/lib/localSearch';
export default function AgentGovernanceWorkspace(){
 const {user,loading}=useAuth();
 if(loading||!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!['agent','centre_director','finance_officer'].includes(user.role))
  return <DashboardLayout title="Recruitment oversight"><p role="alert">Verified role and centre required.</p></DashboardLayout>;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role])} actor={user.id} tenant={user.tenantId} role={user.role}/>;
}
function Panel({actor,tenant,role}:{actor:string;tenant:string;role:string}){
 const [network,setNetwork]=useState<SubagentSnapshot|null>(null),[finance,setFinance]=useState<FinanceSnapshot|null>(null);
 const [busy,setBusy]=useState(false),[networkError,setNetworkError]=useState(''),[financeError,setFinanceError]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [uncertain,setUncertain]=useState(false),[networkQuery,setNetworkQuery]=useState(''),[financeQuery,setFinanceQuery]=useState('');
 const alive=useRef(true),lock=useRef(false);
 const director=role==='centre_director',agent=role==='agent';
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function load(){
  if(!alive.current)return;
  if(role!=='finance_officer'){
   setNetwork(null);setNetworkError('');
   try{const q=await db.rpc('get_uni_agent_subagents',{p_tenant:tenant,p_role:role});
    const checked=q.error?null:readSubagentSnapshot(q.data,{tenant,actor,role});
    if(!checked)throw Error();
    if(alive.current)setNetwork(checked);
   }catch{if(alive.current)setNetworkError('Linked recruitment network could not be verified. No network totals shown.');}
  }
  if(!agent&&alive.current){
   setFinance(null);setFinanceError('');
   try{const q=await db.rpc('get_uni_agent_commission_candidates',{p_tenant:tenant,p_role:role});
    const checked=q.error?null:readFinanceSnapshot(q.data,{tenant,actor,role});
    if(!checked)throw Error();
    if(alive.current)setFinance(checked);
   }catch{if(alive.current)setFinanceError('Finance prerequisites could not be verified. No contracts or entitlements assumed.');}
  }
 }
 async function refresh(){if(lock.current)return;lock.current=true;setBusy(true);try{await load();}finally{lock.current=false;if(alive.current)setBusy(false);}}
 useEffect(()=>{void refresh();},[tenant,role]);
 async function run(fn:string,args:Record<string,unknown>,confirmation:string){
  if(lock.current||uncertain||!alive.current||!window.confirm(confirmation))return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{const q=await db.rpc(fn,{p_tenant:tenant,...args});if(q.error||!governanceId(q.data))throw Error();
   if(alive.current)setNotice('Server confirmed the reviewed record. No payment or account invitation has been issued.');
  }catch{if(alive.current){setUncertain(true);setError('The operation was not confirmed. Review the refreshed records and reconcile the original request before making another decision.');}}
  finally{if(alive.current){await load();if(alive.current)setBusy(false);}lock.current=false;}
 }
 const disabled=busy||uncertain;
 const canReconcile=!busy&&(role==='finance_officer'||!!network?.enabled)&&(agent||!!finance?.enabled);
 const nominations=(network?.nominations||[]).slice(0,100).filter(n=>matchesLocalSearch(n.name+' '+n.city+' '+(n.link_id?'linked':'awaiting review'),networkQuery));
 const candidates=(finance?.candidates||[]).slice(0,100).filter(c=>matchesLocalSearch(c.student_name+' '+c.programme+' '+c.agent_id+' '+(c.attribution_locked?'locked':'pending'),financeQuery));
 return <DashboardLayout title={agent?'My linked sub-agents':'Recruitment oversight'} subtitle="Centre-approved account linkage and fee attribution" showShortcuts={false}>
 <div className="space-y-5"><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void refresh()}>Refresh reviewed records</Button>{agent&&<Button asChild variant="outline"><Link to="/agent/network">My recruitment sources</Link></Button>}</div>
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="rounded-lg border p-3">{error}</p>}
 {uncertain&&<div className="rounded-xl border p-3 space-y-2"><p className="text-sm">Further decisions are paused until you have checked the original operation against verified records.</p><Button variant="outline" disabled={!canReconcile} onClick={()=>{if(window.confirm('Have you independently reconciled the original request and confirmed the next operation is appropriate?')){setUncertain(false);setError('');}}}>Confirm reconciliation</Button></div>}
 {role!=='finance_officer'&&<section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Sub-agent account linkage</h2><p className="text-sm text-muted-foreground">Nominations do not create accounts. A centre director can link an already verified Agent account after reviewing the agreement. Parent agents see aggregate linked activity only; no student contact details or automatic commission splits.</p>
 {networkError&&<p role="alert">{networkError}</p>}{network&&!network.enabled&&<p>Network activation pending.</p>}
 {network?.enabled&&<>{agent&&network.linked_as_subagent&&<p className="rounded border p-3 text-sm">Your account is linked as a sub-agent. Your own referrals remain separately scoped.</p>}{!network.nominations.length&&<p>No nominations recorded.</p>}{network.nominations.length>0&&<><label className="block text-sm">Find a nomination<Input type="search" value={networkQuery} maxLength={120} onChange={e=>setNetworkQuery(e.target.value)}/></label><p role="status" className="text-xs text-muted-foreground">{nominations.length} matching records in the displayed set.</p></>}<div className="grid gap-3 lg:grid-cols-2">{nominations.map(n=><article className="rounded-lg border p-3 min-w-0 space-y-2" key={n.id}><h3 className="font-medium break-words">{n.name}</h3><p className="text-sm">{n.city||'City not recorded'} · {n.link_id?'Account linked':'Awaiting account review'}</p>{n.link_id?<p className="text-sm">Linked referrals: {n.referral_count} · Recorded enrolments: {n.recorded_enrolments}</p>:director&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run('approve_uni_agent_subagent',{p_nomination:n.id,p_child:f.get('child'),p_reference:f.get('reference')},'Link this verified Agent account to the nominated parent? This does not grant access to another agent’s students.');}}><fieldset disabled={disabled} className="space-y-2"><label className="block text-sm">Verified Agent account ID<Input name="child" required pattern="[0-9a-fA-F-]{36}" maxLength={36}/></label><label className="block text-sm">Reviewed agreement reference<Input name="reference" minLength={10} maxLength={200} required/></label><Button type="submit">Approve account linkage</Button></fieldset></form>}</article>)}</div>{network.nominations.length>100&&<p>Showing 100 of the returned nominations.</p>}</>}
 </section>}
 {!agent&&<section className="rounded-xl border bg-card p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">5% direct agent commission preparation</h2><Button asChild variant="outline"><Link to={director?'/director/agent-commission-review':'/finance/agent-statements'}>Commission statements and review</Link></Button></div><p className="text-sm text-muted-foreground">Direct agent rate is fixed at 500 basis points. Director approves the signed agreement; Finance locks the verified referral and enrolment attribution. A separate trusted reconciler records eligible received tuition fees; no payout is made here.</p>
 {financeError&&<p role="alert">{financeError}</p>}{finance&&!finance.enabled&&<p>Finance gate is off. Install and verify the settlement ledger before activation.</p>}
 {finance?.enabled&&<>{finance.candidates.length>0&&<><label className="block text-sm">Find a commission candidate<Input type="search" value={financeQuery} maxLength={120} onChange={e=>setFinanceQuery(e.target.value)}/></label><p role="status" className="text-xs text-muted-foreground">{candidates.length} matching records in the displayed set.</p></>}<div className="grid gap-3 lg:grid-cols-2">{candidates.map(c=><article className="rounded-lg border p-3 min-w-0 space-y-2" key={c.id}><h3 className="font-medium break-words">{c.student_name}</h3><p className="text-sm">{c.programme}</p><p className="text-xs break-words">Referral agent: {c.agent_id}</p><dl className="text-sm space-y-1"><div>Enrolment lineage: {c.enrolled_verified?'Verified':'Not verified'}</div><div>5% agreement: {c.contract_ready?'Recorded':'Pending'}</div><div>Attribution: {c.attribution_locked?'Locked':'Pending'}</div></dl>
 {director&&!c.contract_ready&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run('approve_uni_agent_fee_contract',{p_referral:c.id,p_reference:f.get('reference')},'Approve a signed 5% direct student-fee commission agreement? No payment will be made.');}}><label className="block text-sm">Signed agreement reference<Input name="reference" required minLength={10} maxLength={200} disabled={disabled}/></label><Button className="mt-2" type="submit" disabled={disabled}>Approve 5% agreement</Button></form>}
 {role==='finance_officer'&&!c.attribution_locked&&<Button disabled={disabled||!c.enrolled_verified||!c.contract_ready} onClick={()=>void run('lock_uni_agent_fee_attribution',{p_referral:c.id},'Lock the reviewed student referral before receipt reconciliation? Existing attributions and prior tuition receipts require separate review.')}>Lock referral attribution</Button>}
 </article>)}</div>{!finance.candidates.length&&<p>No accepted referral candidates.</p>}{finance.candidates.length>100&&<p>Showing 100 of the returned candidates.</p>}</>}
 </section>}
 {busy&&<p role="status">Checking reviewed records…</p>}</div></DashboardLayout>;
}
