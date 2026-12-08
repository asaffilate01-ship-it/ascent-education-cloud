import {useState} from 'react';
import {useLocation} from 'react-router-dom';
import {Link} from 'react-router-dom';
import {Search,Users,UserCheck,ShieldCheck,ClipboardList} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {DashboardSkeleton} from '@/components/ui/Skeletons';
import {useSupabaseQuery} from '@/hooks/useSupabaseQuery';
import {useAuth} from '@/contexts/AuthContext';

const stages=[
 {key:'lead',label:'New leads'},
 {key:'contacted',label:'Contacted'},
 {key:'qualified',label:'Qualified'},
 {key:'applied',label:'Applied'},
 {key:'under_review',label:'Under review'},
 {key:'conditional_offer',label:'Conditional offer'},
 {key:'unconditional_offer',label:'Unconditional offer'},
 {key:'deposit_paid',label:'Deposit recorded'},
 {key:'enrolled',label:'Enrolled'},
 {key:'deferred',label:'Deferred'},
 {key:'lost',label:'Closed / lost'},
] as const;

export default function AgentDashboard(){
 const {user}=useAuth();
 const {pathname}=useLocation();
 return <AgentWorkspace key={[user?.id,user?.tenantId,user?.role,pathname].join(':')} initialStage={pathname==='/agent/leads'?'lead':'all'}/>;
}
function AgentWorkspace({initialStage}:{initialStage:string}){
 const {user}=useAuth();
 const verified=!!user?.id&&!!user.tenantId&&user.role==='agent'&&user.roles?.includes('agent');
 const [query,setQuery]=useState(''),[selected,setSelected]=useState(''),[stageFilter,setStageFilter]=useState(initialStage),[page,setPage]=useState(0);
 const [view,setView]=useState<'board'|'list'>('board'),[onlyOccupied,setOnlyOccupied]=useState(false);
 // An agent must never read an entire centre's applications or invoices.
 // Both identity/centre and agent ownership require independent database RLS.
 const {data:applications,loading,error,refetch}=useSupabaseQuery('applications',{
  enabled:verified,
  select:'id,tenant_id,agent_id,student_name,email,phone,programme_name,stage,updated_at',
  filters:[
   {column:'tenant_id',operator:'eq',value:user?.tenantId||''},
   {column:'agent_id',operator:'eq',value:user?.id||''},
  ],
  orderBy:{column:'updated_at',ascending:false},
 });
 const mine=verified?applications.filter(a=>a.tenant_id===user!.tenantId&&a.agent_id===user!.id):[];
 const normalise=(value:string|null|undefined)=>(value||'').toLowerCase();
 const filtered=mine.filter(a=>(stageFilter==='all'||a.stage===stageFilter)&&[a.student_name,a.email,a.programme_name,a.phone].some(value=>normalise(value).includes(query.toLowerCase().trim())));
 const pages=Math.max(1,Math.ceil(filtered.length/25)),safePage=Math.min(page,pages-1);
 const visible=filtered.slice(safePage*25,(safePage+1)*25);
 const current=filtered.find(a=>a.id===selected);
 const enrolled=mine.filter(a=>a.stage==='enrolled').length;
 const pending=mine.filter(a=>a.stage!=='enrolled'&&a.stage!=='lost'&&a.stage!=='deferred').length;
 return <DashboardLayout title="Agent recruitment" subtitle="Only applications explicitly assigned to you within your verified centre"
  actions={verified?<Button asChild variant="outline"><Link to="/agent/resources">Agent guidance</Link></Button>:undefined}>
  {!verified?<p role="alert" className="rounded-xl border bg-card p-5">Select an active, verified Agent role with a centre assignment. Director or platform access alone cannot impersonate an agent.</p>:
   loading?<DashboardSkeleton/>:
   error?<section role="alert" className="rounded-xl border bg-card p-5 space-y-3">
    <p>The server could not confirm your assigned applications. No partial pipeline or financial totals are shown.</p>
    <Button variant="outline" onClick={()=>void refetch()}>Retry secure pipeline</Button>
   </section>:<div className="space-y-5">
    <nav aria-label="Agent business tools" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">{[['Recruitment network','/agent/network'],['Send student referral','/agent/referrals'],['Agent financials','/agent/financials'],['Commission statement','/agent/statement']].map(([label,to])=><Button key={to} asChild variant="outline" className="min-h-11 h-auto whitespace-normal"><Link to={to}>{label}</Link></Button>)}</nav>
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="Assigned application summary">
     <StatCard label="Assigned enquiries" value={mine.length} icon={Users}/>
     <StatCard label="Open cases" value={pending} icon={ClipboardList}/>
     <StatCard label="Recorded enrolments" value={enrolled} icon={UserCheck}/>
    </section>
    <section className="rounded-xl border bg-card p-4 space-y-3">
     <h2 className="font-semibold">Find an assigned learner</h2>
     <div className="relative max-w-lg"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/>
      <Input aria-label="Search your assigned applications" className="pl-9 min-h-11" type="search" value={query} maxLength={120} onChange={e=>{setQuery(e.target.value);setSelected('');setPage(0);}} placeholder="Name, programme, email or telephone"/>
     </div>
     <label className="block max-w-sm text-sm font-medium">Application stage<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-3 text-sm" value={stageFilter} onChange={e=>{setStageFilter(e.target.value);setSelected('');setPage(0);}}><option value="all">All stages</option>{stages.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
     <div className="flex flex-wrap items-center gap-2">
      <Button variant={view==='board'?'default':'outline'} aria-pressed={view==='board'} onClick={()=>setView('board')}>Stage board</Button>
      <Button variant={view==='list'?'default':'outline'} aria-pressed={view==='list'} onClick={()=>setView('list')}>Compact list</Button>
      <Button variant="outline" onClick={()=>{setQuery('');setStageFilter('all');setSelected('');setPage(0);}}>Reset filters</Button>
      {view==='board'&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={onlyOccupied} onChange={e=>setOnlyOccupied(e.target.checked)}/> Hide empty stages</label>}
     </div>
     <p role="status" className="text-sm text-muted-foreground">{filtered.length} assigned applications match. Introduce prospective students through the student referral workspace for independently authorised admissions review; the agent account cannot issue an offer, change enrolment or invent a payment.</p>
    </section>
    <section aria-label="Agent application pipeline">
     {view==='list'?<div className="rounded-xl border bg-card divide-y">
      {!visible.length&&<p className="p-4 text-sm text-muted-foreground">No assigned applications match these filters.</p>}
      {visible.map(a=><button type="button" key={a.id} aria-pressed={selected===a.id} onClick={()=>setSelected(prev=>prev===a.id?'':a.id)} className="flex min-h-16 w-full min-w-0 flex-wrap items-center gap-3 p-4 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary">
       <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{a.student_name}</span><span className="block break-words text-xs text-muted-foreground">{a.programme_name||'Programme to be confirmed'}</span></span><StatusBadge status={a.stage}/>
      </button>)}
     </div>:<><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{stages.filter(stage=>(stageFilter==='all'||stage.key===stageFilter)&&(!onlyOccupied||visible.some(a=>a.stage===stage.key))).map(stage=>{
      const rows=visible.filter(a=>a.stage===stage.key);
      return <article key={stage.key} className="rounded-xl border bg-card p-4">
       <h3 className="flex justify-between gap-2 font-semibold text-sm"><span>{stage.label}</span><span>{filtered.filter(a=>a.stage===stage.key).length}</span></h3>
       <div className="mt-3 space-y-2">{rows.map(a=><button key={a.id} type="button" aria-pressed={selected===a.id}
        className="w-full rounded-lg border p-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        onClick={()=>setSelected(prev=>prev===a.id?'':a.id)}>
        <span className="block font-medium text-sm">{a.student_name}</span>
        <span className="block text-xs text-muted-foreground">{a.programme_name||'Programme to be confirmed'}</span>
       </button>)}
       {!rows.length&&<p className="text-xs text-muted-foreground">No matching enquiries on this page.</p>}
       </div>
      </article>;
     })}</div>
     {!visible.length&&onlyOccupied&&<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">No matching applications on this page.</p>}
     {visible.some(a=>!stages.some(stage=>stage.key===a.stage))&&<section className="mt-3 rounded-lg border p-3"><h3 className="font-semibold">Other recorded stages</h3>{visible.filter(a=>!stages.some(stage=>stage.key===a.stage)).map(a=><button key={a.id} type="button" className="mt-2 block min-h-11 w-full rounded border p-2 text-left" onClick={()=>setSelected(a.id)}>{a.student_name} · {a.stage}</button>)}</section>}</>}
     {pages>1&&<nav aria-label="Agent pipeline pages" className="mt-4 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={safePage===0} onClick={()=>{setPage(safePage-1);setSelected('');}}>Previous</Button><p className="text-sm">Page {safePage+1} of {pages}</p><Button variant="outline" disabled={safePage+1>=pages} onClick={()=>{setPage(safePage+1);setSelected('');}}>Next</Button></nav>}
    </section>
    {current&&<section aria-label="Selected assigned application" className="rounded-xl border bg-card p-5 space-y-2">
     <h2 className="font-semibold">{current.student_name}</h2>
     <p className="text-sm">Programme: {current.programme_name||'Not confirmed'}</p>
     <p className="text-sm">Stage: <StatusBadge status={current.stage}/></p>
     {current.email&&<p className="text-sm">Email: <a className="underline break-all" href={`mailto:${current.email}`}>{current.email}</a></p>}
     {current.phone&&<p className="text-sm">Telephone: {current.phone}</p>}
     <p className="text-xs text-muted-foreground">Read-only assigned contact. Academic offer, KYC, fees and enrolment are handled through approved centre workflows.</p>
    </section>}
    <section className="rounded-xl border bg-card p-5 space-y-2">
     <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4"/>Commission statements and reconciliation</h2>
     <p className="text-sm text-muted-foreground">Agent-specific approved agreements, earned commissions, outstanding claims and paid settlements require a separate verified agent-to-payment ledger. They cannot be calculated from centre-wide invoice records. This dashboard never estimates commission from invoice totals. The separately gated statement service displays verified entries when authorised.</p><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/agent/financials">Open agent financials</Link></Button><Button asChild><Link to="/agent/statement">View monthly statement</Link></Button></div>
    </section>
   </div>}
 </DashboardLayout>;
}
