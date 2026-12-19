import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {agentReferralReviewPath} from '@/lib/agentReferralHandoff';
import {governanceId} from '@/lib/agentGovernanceSnapshot';
type Entry={id:string;kind:string;name:string;city:string};
type Referral={id:string;student_name:string;programme:string;contact_kind:string;state:string;application_id:string|null;review_note:string|null};
type Expense={id:string;label:string;amount_pkr:string;expense_date:string};
type Recommendation={id:string;subject:string;detail:string};
type Snapshot={enabled:boolean;referralsOnly?:boolean;tenant:string;actor:string;role:string;entries:Entry[];referrals:Referral[];expenses:Expense[];recommendations:Recommendation[];expense_total:string|null;commissions:{approved:string;paid:string}|null};
type Review={tenant:string;actor:string;id:string;name:string;email:string;phone:string;contact_kind:string;consent_reference:string;consent_at:string;state:string};
type Attempt={id:string;action:string;payload:Record<string,unknown>};
const kinds=['school','college','academy','sub_agent','other'];
const money=(s:string)=>'PKR '+s;
const field='block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm';
const linkClass='inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium';
export default function AgentNetworkWorkspace(){
 const {user}=useAuth();
 const verified=!!user?.id&&!!user.tenantId&&user.roles?.includes(user.role)&&['agent','centre_director','admissions_admin'].includes(user.role);
 if(!verified||!user?.tenantId)return <DashboardLayout title="Recruitment network"><p role="alert">Verified recruitment or admissions membership required.</p></DashboardLayout>;
 return <Workspace key={JSON.stringify([user.id,user.tenantId,user.role])} actor={user.id} tenant={user.tenantId} role={user.role}/>;
}
function Workspace({actor,tenant,role}:{actor:string;tenant:string;role:string}){
 const {pathname}=useLocation(),agent=role==='agent';
 const tab=agent?(['network','onboarding'].some(s=>pathname.endsWith('/'+s))?'network':['financials','commissions'].some(s=>pathname.endsWith('/'+s))?'finance':'referrals'):'review';
 const [data,setData]=useState<Snapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [kind,setKind]=useState('school'),[source,setSource]=useState(''),[contactKind,setContactKind]=useState('adult_student'),[consent,setConsent]=useState(false);
 const [review,setReview]=useState<Review|null>(null),[selected,setSelected]=useState(''),[checked,setChecked]=useState(false);
 const [reviewFilter,setReviewFilter]=useState('submitted'),[reviewSearch,setReviewSearch]=useState(''),[reviewPage,setReviewPage]=useState(0);
 const form=useRef<HTMLFormElement>(null),pending=useRef<Attempt|null>(null),alive=useRef(true),lock=useRef(false);
 const [uncertain,setUncertain]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function load(){
  const q=await db.rpc('get_uni_agent_network',{p_tenant:tenant,p_role:role});
  if(q.error?.code==='42501')throw new Error('access');
  if(q.error||q.data?.tenant!==tenant||q.data?.actor!==actor||q.data?.role!==role||typeof q.data?.enabled!=='boolean')throw Error();
  if(q.data.enabled&&!['entries','referrals','expenses','recommendations'].every(k=>Array.isArray(q.data[k])))throw Error();
  if(alive.current)setData(q.data as Snapshot);
 }
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setData(null);setReview(null);setSelected('');
  try{await load();}catch(e){if(alive.current)setError(e instanceof Error&&e.message==='access'?'Verify your two-step sign-in and active centre role, then refresh the workspace.':'The hosted recruitment workspace is unavailable or not verified. Existing assigned applications remain in the pipeline.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{void refresh();},[tenant,role]); // workspace key isolates identity
 async function execute(a:Attempt){
  if(lock.current)return;lock.current=true;pending.current=a;setBusy(true);setError('');setNotice('');
  try{
   const q=await db.rpc('manage_uni_agent_network',{p_tenant:tenant,p_role:role,p_request:a.id,p_action:a.action,p_payload:a.payload});
   if(q.error||q.data?.tenant!==tenant||q.data?.actor!==actor||q.data?.request!==a.id||!governanceId(q.data?.id))throw Error();
   pending.current=null;if(alive.current){setUncertain(false);setReview(null);setSelected('');setConsent(false);setChecked(false);form.current?.reset();setSource('');setNotice('Server confirmed the request.');}
   try{await load();if(alive.current&&a.action==='accept'){setReviewFilter('accepted');setReviewSearch('');setReviewPage(0);setNotice('Admissions lead creation confirmed. Open the linked application from accepted referrals to arrange contact and document review.');}}catch{if(alive.current){setData(null);setError('Request confirmed, but the workspace could not be refreshed.');}}
  }catch{if(alive.current){setUncertain(true);setError('Request not confirmed. Retry the identical request, or refresh and reconcile before starting a new request.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function send(action:string,payload:Record<string,unknown>){if(!data?.enabled||busy||uncertain)return;void execute({id:crypto.randomUUID(),action,payload});}
 async function open(id:string){
  if(lock.current||uncertain||!data?.enabled||!data.referrals.some(r=>r.id===id)||!governanceId(id))return;lock.current=true;setBusy(true);setReview(null);setSelected(id);setChecked(false);setError('');
  try{const q=await db.rpc('get_uni_agent_referral_review',{p_tenant:tenant,p_role:role,p_id:id});if(q.error||q.data?.tenant!==tenant||q.data?.actor!==actor||q.data?.id!==id)throw Error();if(alive.current)setReview(q.data as Review);}
  catch{if(alive.current)setError('Referral details could not be verified.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const disabled=busy||uncertain||!data?.enabled;
 const centreMatches=(data?.referrals||[]).filter(r=>(reviewFilter==='all'||r.state===reviewFilter)&&[r.student_name,r.programme].some(value=>String(value??'').toLowerCase().includes(reviewSearch.trim().toLowerCase())));
 const reviewPages=Math.max(1,Math.ceil(centreMatches.length/15)),currentReviewPage=Math.min(reviewPage,reviewPages-1);
 const selectedReferral=data?.referrals?.find(r=>r.id===review?.id);
 const handoff=selectedReferral?agentReferralReviewPath(role,selectedReferral):null;
 const heading=tab==='network'?'Recruitment network':tab==='finance'?'Agent financials':tab==='review'?'Agent referral review':'Student referrals';
 return <DashboardLayout title={heading} subtitle="UniPathway · authorised centre recruitment" showShortcuts={false}>
  <div className="space-y-5 min-w-0">
   {!agent&&<nav aria-label="Referral follow-up" className="flex flex-wrap gap-2">
    <Link className={linkClass} to={role==='centre_director'?'/director/admissions':'/admissions/applications'}>Admissions pipeline</Link>
    <Link className={linkClass} to="/communications">Email</Link>
    <Link className={linkClass} to="/case-files">Case files</Link>
   </nav>}
   {agent&&<nav aria-label="Recruitment workspace" className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Pipeline','/agent'],['Network','/agent/network'],['Referrals','/agent/referrals'],['Financials','/agent/financials']].filter(([,path])=>!data?.referralsOnly||['/agent','/agent/referrals'].includes(path)).map(([label,to])=><Link key={to} to={to} aria-current={(tab==='network'&&to==='/agent/network'||tab==='finance'&&to==='/agent/financials'||tab==='referrals'&&to==='/agent/referrals')?(pathname===to?'page':'location'):undefined} className={linkClass+((tab==='network'&&to==='/agent/network'||tab==='finance'&&to==='/agent/financials'||tab==='referrals'&&to==='/agent/referrals')?' bg-primary text-primary-foreground':' bg-card')}>{label}</Link>)}</nav>}
   <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Your recorded scope only. No inferred approvals or payouts.</p><Button variant="outline" onClick={()=>void refresh()} disabled={busy}>Refresh workspace</Button></div>
   {busy&&!data&&<p role="status">Checking centre access…</p>}{error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {uncertain&&<div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={()=>{if(pending.current)void execute(pending.current);}}>Retry exact request</Button><Button variant="outline" disabled={busy||!data?.enabled} onClick={()=>{if(window.confirm('Have you reconciled the recorded request and confirmed that a new request is appropriate?')){pending.current=null;setUncertain(false);setError('');}}}>Reconciled records</Button></div>}
   {data&&!data.enabled&&<p role="status" className="rounded-xl border bg-card p-5">Recruitment network is not activated for this centre. Ask the centre director to enable referrals. Existing applications remain available in the pipeline.</p>}
   {data?.enabled&&<>
    {data.referralsOnly&&agent&&tab!=='referrals'&&<section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">Direct referrals are open</h2><p className="my-3 text-sm">Referral sources and financial tools need separate approval.</p><Link className={linkClass} to="/agent/referrals">Open student referrals</Link></section>}
    {!data.referralsOnly&&tab==='network'&&<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
     <section className="rounded-xl border bg-card p-4 space-y-4"><h2 className="font-semibold">Add a recruitment source</h2>
      <form ref={form} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);send('partner',{name:f.get('name'),city:f.get('city'),kind});}} className="space-y-3">
       <fieldset disabled={disabled} className="space-y-3"><label className="block text-sm">Source type<select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(k=><option key={k} value={k}>{k.replace('_',' ')}</option>)}</select></label>
       <label className="block text-sm">Organisation or sub-agent name<Input name="name" minLength={2} maxLength={160} required/></label><label className="block text-sm">City<Input name="city" maxLength={100}/></label>
       <Button type="submit">Add source</Button></fieldset></form>
      <p className="text-xs text-muted-foreground">Sub-agent entries are source nominations, not login invitations, verified partnerships or separate commission agreements.</p><Button variant="outline" asChild><Link to="/agent/subagents">Review linked sub-agents</Link></Button>
     </section><section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Your sources</h2>{!data.entries.length&&<p>No recorded sources.</p>}{data.entries.slice(0,100).map(x=><article className="rounded-lg border p-3" key={x.id}><p className="font-medium break-words">{x.name}</p><p className="text-sm text-muted-foreground">{x.kind.replace('_',' ')} · {x.city||'City not recorded'}</p></article>)}{data.entries.length>100&&<p>Showing first 100 sources.</p>}</section></div>}
    {tab==='referrals'&&<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Introduce a prospective student</h2>
     <form ref={form} className="space-y-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);send('refer',{name:f.get('name'),email:f.get('email'),phone:f.get('phone'),programme:f.get('programme'),partner_id:source,contact_kind:contactKind,consent_reference:f.get('consent_reference'),consent});}}>
      <fieldset disabled={disabled} className="space-y-3"><label className="block text-sm">Recruitment source<select className={field} value={source} onChange={e=>setSource(e.target.value)}><option value="">Direct introduction</option>{data.entries.slice(0,100).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="block text-sm">Learner name<Input name="name" required minLength={2} maxLength={120}/></label>
      <label className="block text-sm">Course interest<Input name="programme" required minLength={2} maxLength={160}/></label>
      <label className="block text-sm">Contact relationship<select className={field} value={contactKind} onChange={e=>setContactKind(e.target.value)}><option value="adult_student">Adult learner</option><option value="parent_guardian">Parent or guardian (required for minors)</option></select></label>
      <label className="block text-sm">Permitted adult contact email<Input name="email" type="email" required maxLength={200}/></label>
      <label className="block text-sm">Permitted telephone<Input name="phone" type="tel" maxLength={40}/></label>
      <label className="block text-sm">Consent evidence reference (not a document)<Input name="consent_reference" required minLength={8} maxLength={200}/></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} onChange={e=>setConsent(e.target.checked)} required/>I have recorded permission from the adult learner or parent/guardian for UniPathway to contact them. No identity or medical documents are included.</label>
      <Button type="submit" disabled={!consent||disabled}>Send referral to admissions</Button></fieldset></form></section>
     <section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Referral pipeline</h2><div className="grid grid-cols-3 gap-2">{['submitted','accepted','declined'].map(s=><div key={s} className="rounded-lg border p-2"><p className="text-xs capitalize">{s}</p><p className="text-xl font-semibold">{data.referrals.filter(r=>r.state===s).length}{data.referrals.length>100?'+':''}</p></div>)}</div>{!data.referrals.length&&<p>No submitted referrals.</p>}{data.referrals.slice(0,100).map(r=><article className="rounded-lg border p-3" key={r.id}><p className="font-medium break-words">{r.student_name}</p><p className="text-sm">{r.programme} · {r.state}</p><p className="text-xs text-muted-foreground">{r.application_id?'Admissions lead created; see your pipeline for subsequent progress.':r.state==='declined'?'Centre declined this referral.':'Awaiting centre review.'}</p></article>)}</section>
     {!data.referralsOnly&&<section className="rounded-xl border bg-card p-4 space-y-3 lg:col-span-2"><h2 className="font-semibold">Recommend a course or partnership</h2><form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);send('recommend',{subject:f.get('subject'),detail:f.get('detail')});}}><label className="block text-sm">Subject<Input name="subject" required minLength={2} maxLength={120} disabled={disabled}/></label><label className="block text-sm">Recommendation (no personal information)<textarea name="detail" className={field} required minLength={10} maxLength={2000} disabled={disabled}/></label><Button className="w-fit" type="submit" disabled={disabled}>Send recommendation</Button></form>{data.recommendations.slice(0,20).map(r=><p className="text-sm break-words" key={r.id}>{r.subject} — {r.detail}</p>)}</section>}</div>}
    {!data.referralsOnly&&tab==='finance'&&<div className="space-y-4"><section className="rounded-xl border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Direct referral commission · 5%</h2><Button asChild variant="outline"><Link to="/agent/statement">Monthly commission statement</Link></Button></div><p className="mt-2 text-sm">500 basis points on eligible collected student fees, subject to a verified agreement, locked referral, settlement and refund reconciliation. No commission on a promised or unpaid fee.</p>{data.commissions?<div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">{[['Approved, unpaid',data.commissions.approved],['Paid / adjusted',data.commissions.paid]].map(([label,value])=><div className="rounded-lg border p-3" key={label}><p className="text-sm">{label}</p><p className="text-xl font-semibold break-words">{money(value)}</p></div>)}</div>:<p className="mt-3 text-sm">No verified 5% ledger configuration returned. Commission totals are unavailable, not zero.</p>}</section>
    <div className="grid gap-4 lg:grid-cols-2"><section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Record your own business expenses</h2><form ref={form} className="space-y-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);send('expense',{label:f.get('label'),amount:f.get('amount'),date:f.get('date')});}}><fieldset disabled={disabled} className="space-y-3"><label className="block text-sm">Expense description<Input name="label" required minLength={2} maxLength={160}/></label><label className="block text-sm">Amount (PKR)<Input name="amount" type="number" min="0.01" max="100000000" step="0.01" required/></label><label className="block text-sm">Expense date<Input name="date" type="date" required/></label><Button type="submit">Record expense</Button></fieldset></form></section><section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Expense records</h2><p className="text-xl font-semibold">{data.expense_total===null?'Unavailable':money(data.expense_total)}</p>{data.expenses.slice(0,100).map(x=><div className="rounded-lg border p-3 break-words" key={x.id}><p>{x.label}</p><p className="text-sm">{money(x.amount_pkr)} · {x.expense_date}</p></div>)}{!data.expenses.length&&<p>No recorded expenses.</p>}</section></div></div>}
    {tab==='review'&&<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><section className="rounded-xl border bg-card p-4 space-y-3 min-w-0"><h2 className="font-semibold">Centre referrals</h2>
     <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"><label className="block text-sm">Referral status<select className={field} value={reviewFilter} onChange={e=>{setReviewFilter(e.target.value);setReviewPage(0);setReview(null);setSelected('');}} disabled={disabled}><option value="submitted">Awaiting review</option><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="all">All statuses</option></select></label><label className="block text-sm">Search returned referrals<Input type="search" maxLength={120} value={reviewSearch} onChange={e=>{setReviewSearch(e.target.value);setReviewPage(0);setReview(null);setSelected('');}} disabled={disabled}/></label></div>
     <p role="status" className="text-sm">{centreMatches.length} matching returned referrals. {data.referrals.length>100?'Snapshot limited to the latest 101 referrals; not a centre-wide total.':''}</p>
     {!centreMatches.length&&<p>No referrals match this status and search.</p>}{centreMatches.slice(currentReviewPage*15,currentReviewPage*15+15).map(r=>{const path=agentReferralReviewPath(role,r);return <article className="rounded-lg border p-3 space-y-2 min-w-0" key={r.id}><p className="font-medium break-words">{r.student_name} · {r.programme}</p><p className="text-sm capitalize">{r.state}</p><div className="flex flex-wrap gap-2"><Button variant="outline" className="min-h-11 h-auto whitespace-normal" disabled={disabled} onClick={()=>void open(r.id)}>{selected===r.id?'Refresh selected referral':'Review referral'}</Button>{path&&<Link className={linkClass} to={path}>Open linked application</Link>}</div></article>;})}
     {reviewPages>1&&<nav aria-label="Referral review pages" className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={disabled||currentReviewPage===0} onClick={()=>{setReviewPage(currentReviewPage-1);setReview(null);setSelected('');}}>Previous</Button><p className="text-sm">Page {currentReviewPage+1} of {reviewPages}</p><Button variant="outline" disabled={disabled||currentReviewPage+1>=reviewPages} onClick={()=>{setReviewPage(currentReviewPage+1);setReview(null);setSelected('');}}>Next</Button></nav>}
     <div className="flex flex-wrap gap-2"><Link className={linkClass} to={(role==='centre_director'?'/director/admissions':'/admissions/applications')+'?source=agent'}>Agent admissions pipeline</Link>{role==='centre_director'&&<Link className={linkClass} to="/director/agent-governance">Review agent governance and agreements</Link>}</div></section>
     <section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Contact and review</h2>{review?<><p className="break-words font-medium">{review.name}</p><p className="break-all text-sm">{review.email}</p><p className="text-sm break-words">{review.phone}</p><p className="text-sm">Contact type: {review.contact_kind}</p><p className="text-sm break-words">Consent reference: {review.consent_reference} · {review.consent_at}</p>{handoff&&<div className="rounded-lg border p-3 space-y-2"><p className="text-sm">Review the original contact permission, arrange any interview or parent discussion, and check identity and programme documents in the linked admissions record. Nothing is booked or sent automatically.</p><Link className={linkClass} to={handoff}>Open linked application and follow-up</Link></div>}{review.state==='submitted'&&<form ref={form} className="space-y-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');if(action==='accept'||action==='decline')send(action,{id:review.id,note:f.get('note'),reviewed_consent:checked});}}><fieldset disabled={disabled} className="space-y-3"><label className="block text-sm">Decision and review reference<Input name="note" minLength={10} maxLength={500} required/></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>I reviewed contact permission and checked for duplicate applications.</label><div className="flex flex-wrap gap-2"><Button type="submit" value="accept" disabled={!checked||disabled}>Create admissions lead</Button><Button type="submit" value="decline" variant="outline" disabled={disabled}>Decline referral</Button></div></fieldset></form>}</>:<p>Select a referral to review permission and contact details.</p>}<h3 className="font-semibold">Agent recommendations</h3>{data.recommendations.slice(0,50).map(r=><article key={r.id} className="rounded border p-3 break-words"><p className="font-medium">{r.subject}</p><p className="text-sm">{r.detail}</p></article>)}</section></div>}
   </>}
  </div>
 </DashboardLayout>;
}
