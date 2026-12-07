import {Link} from 'react-router-dom';
import {useState} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
const resources=[
 {title:'Current courses and pathways',description:'Review the public course catalogue and current launch information before discussing a programme.',to:'/study',kind:'Courses'},
 {title:'Qualification information',description:'Check the published qualification catalogue and approval-dependent course details. Do not promise an award or intake.',to:'/qualifications',kind:'Courses'},
 {title:'Published fees',description:'Use the official fee guide, not a locally invented price or discount.',to:'/fees',kind:'Finance'},
 {title:'Student introductions',description:'Submit a consent-based referral for independent admissions review. Do not send identity documents by unsecured message.',to:'/agent/referrals',kind:'Recruitment'},
 {title:'Recruitment sources',description:'Record schools, colleges, academies and sub-agent nominations in your own workspace.',to:'/agent/network',kind:'Recruitment'},
 {title:'My commission and expenses',description:'Review your verified agreement and available commission ledger; no estimates are presented as earned income.',to:'/agent/financials',kind:'Finance'},
 {title:'Application pipeline',description:'Check progress for applications assigned to you by the centre.',to:'/agent/applications',kind:'Recruitment'},
 {title:'Centre communication',description:'Use the authorised messaging workspace for guidance and approved materials.',to:'/agent/messages',kind:'Support'},
] as const;
export default function AgentResources(){
 const {user}=useAuth();
 const [query,setQuery]=useState('');
 if(!user?.id||!user.tenantId||user.role!=='agent'||!user.roles?.includes('agent'))
  return <DashboardLayout title="Agent resources"><p role="alert">Verified Agent membership is required.</p></DashboardLayout>;
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const visible=resources.filter(r=>terms.every(t=>(r.title+' '+r.description+' '+r.kind).toLowerCase().includes(t)));
 return <DashboardLayout title="Agent resources" subtitle="Approved recruitment guidance and connected services">
 <div className="space-y-5">
 <section className="rounded-xl border bg-card p-4 space-y-3"><h2 className="font-semibold">Find a recruitment resource</h2><Input aria-label="Search agent resources" type="search" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)} placeholder="Courses, fees, referrals, support"/><p role="status" className="text-sm text-muted-foreground">{visible.length} resources match.</p></section>
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map(r=><article key={r.to} className="rounded-xl border bg-card p-4 min-w-0 flex flex-col gap-3"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{r.kind}</p><h2 className="font-semibold break-words">{r.title}</h2><p className="text-sm text-muted-foreground">{r.description}</p><Button asChild variant="outline" className="mt-auto min-h-11 whitespace-normal h-auto"><Link to={r.to}>Open {r.title.toLowerCase()}</Link></Button></article>)}</div>
 {!visible.length&&<p>No resources match your search.</p>}
 <section className="rounded-xl border bg-card p-4 space-y-2"><h2 className="font-semibold">Brochures and marketing downloads</h2><p className="text-sm text-muted-foreground">Downloadable brochures, marketing packs and signed agreements are not yet connected to an approved document library. Request current, approved materials from UniPathway instead of sharing unverified or placeholder files.</p><Button asChild variant="outline"><Link to="/agent/messages">Request approved materials</Link></Button></section>
 </div></DashboardLayout>;
}
