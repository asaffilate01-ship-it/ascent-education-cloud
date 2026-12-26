import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BriefcaseBusiness, CheckCircle2, GraduationCap, Search, ShieldCheck } from 'lucide-react';
import { selectedSchool } from '@/lib/schoolRoutes';
import { Link, useSearchParams } from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import {employerPrivacyReady} from '@/lib/employerPrivacyRelease';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';

type Opportunity = { id: string; tenant_id: string; employer_display_name: string; title: string; opportunity_type: string; city: string | null; country: string; remote: boolean; role_description: string; safety_requirements: string | null; stipend_details: string | null; application_deadline: string | null; status: string };
type Application = { id: string; opportunity_id: string; status: string; created_at: string; tenant_id: string; student_id: string };
const readable = (value: string) => value.replace(/_/g, ' ');
const closed = (deadline: string | null) => {
  if (!deadline) return false;
  const end = /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? Date.parse(deadline + 'T23:59:59.999+05:00') : Date.parse(deadline);
  return !Number.isFinite(end) || end < Date.now();
};

export default function CareerMarketplace() {
  const { user } = useAuth();
  if (!user?.id || !user.tenantId || user.role !== 'student' || !user.roles?.includes('student')) {
    return <DashboardLayout title="Jobs & applications"><p role="alert">A verified student role and centre assignment are required. Staff manage vacancies through the employer partnerships workspace.</p></DashboardLayout>;
  }
  return <StudentJobs key={JSON.stringify([user.id, user.tenantId, user.role])} student={user.id} tenant={user.tenantId}/>;
}

function StudentJobs({ student, tenant }: { student: string; tenant: string }) {
  const [params] = useSearchParams();
  const [jobs, setJobs] = useState<Opportunity[]>([]), [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState(''), [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false), [refresh, setRefresh] = useState(0), [search, setSearch] = useState<string>(()=>selectedSchool(params)?.job ?? '');
  const [kind, setKind] = useState('all'), [workMode, setWorkMode] = useState('all'), [view, setView] = useState<'jobs' | 'applications'>('jobs');
  const [selected, setSelected] = useState(''), [statement, setStatement] = useState(''), [consent, setConsent] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [withdrawId, setWithdrawId] = useState('');
  const [privacyReady,setPrivacyReady]=useState(false);
  const generation = useRef(0), active = useRef(false), writing = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const load = useCallback(async () => {
    const token = ++generation.current;
    const current = () => active.current && token === generation.current;
    setLoading(true); setError(''); setJobs([]); setApplications([]); setPrivacyReady(false);
    try {
      const [o, a, ready] = await Promise.all([
        db.from('unipathway_employer_opportunities').select('id,tenant_id,employer_display_name,title,opportunity_type,city,country,remote,role_description,safety_requirements,stipend_details,application_deadline,status').eq('tenant_id', tenant).eq('status', 'published').order('created_at', { ascending: false }),
        db.from('unipathway_employer_applications').select('id,opportunity_id,status,created_at,tenant_id,student_id').eq('tenant_id', tenant).eq('student_id', student).order('created_at', { ascending: false }),
        employerPrivacyReady(tenant,student,'student'),
      ]);
      if (!current()) return;
      if (o.error || a.error || !Array.isArray(o.data) || !Array.isArray(a.data)) throw Error('Vacancies or applications could not be verified.');
      const opportunities = o.data as Opportunity[], records = a.data as Application[];
      if (opportunities.some(j => j.tenant_id !== tenant || j.status !== 'published') || records.some(r => r.tenant_id !== tenant || r.student_id !== student)) throw Error('Career records failed account or centre verification.');
      setJobs(opportunities); setApplications(records); setPrivacyReady(ready); setUncertain(false);
    } catch {
      if (current()) setError('Career records could not be verified. Refresh or contact admissions for support.');
    } finally { if (current()) setLoading(false); }
  }, [student, tenant]);
  useEffect(() => { void load(); return () => { generation.current++; }; }, [load, refresh]);

  const existing = useMemo(() => new Set(applications.map(a => a.opportunity_id)), [applications]);
  const filtered = useMemo(() => jobs.filter(o =>
    (kind === 'all' || o.opportunity_type === kind) &&
    (workMode === 'all' || (workMode === 'remote' ? o.remote : !o.remote)) &&
    `${o.title} ${o.employer_display_name} ${o.city || ''} ${o.country} ${o.opportunity_type} ${o.opportunity_type==='workplace_learning'?'work experience workplace learning':''}`.toLowerCase().includes(search.trim().toLowerCase())
  ), [jobs, kind, workMode, search]);
  const chosen = jobs.find(j => j.id === selected);
  function clearSelection() { setSelected(''); setStatement(''); setConsent(false); }
  async function apply() {
    if (!privacyReady || writing.current || loading || error || uncertain) return;
    if (!chosen || closed(chosen.application_deadline) || existing.has(chosen.id) || !consent || statement.trim().length < 20 || statement.trim().length > 2000) {
      setActionError('Choose an open opportunity, explain your interest in 20–2000 characters and confirm consent.'); return;
    }
    writing.current = true; setBusy(true); setActionError(''); setNotice('');
    try {
      if(!await employerPrivacyReady(tenant,student,'student')||!active.current){if(active.current){setPrivacyReady(false);setActionError('Applicant privacy release could not be verified. Contact admissions before submitting personal information.');}return;}
      const r = await db.from('unipathway_employer_applications').insert({
        tenant_id: tenant, opportunity_id: chosen.id, student_id: student,
        applicant_consent_at: new Date().toISOString(), statement: statement.trim(), status: 'submitted',
      }).select('id,tenant_id,student_id,opportunity_id,status').single();
      if (r.error || !r.data || r.data.tenant_id !== tenant || r.data.student_id !== student || r.data.opportunity_id !== chosen.id || r.data.status !== 'submitted' || typeof r.data.id !== 'string') throw Error('Unverified application receipt');
      if (active.current) { clearSelection(); setNotice('Application submitted for centre-controlled review.'); setView('applications'); await load(); }
    } catch {
      if (active.current) { setUncertain(true); setActionError('Submission could not be confirmed. Refresh and check your applications before retrying.'); }
    } finally { writing.current = false; if (active.current) setBusy(false); }
  }

  async function withdraw() {
    if (!privacyReady || writing.current || loading || error || uncertain) return;
    const a=applications.find(row=>row.id===withdrawId && row.student_id===student && row.tenant_id===tenant && ['submitted','screening'].includes(row.status));
    if (!a) {setActionError('Refresh your application before recording a withdrawal.');return;}
    writing.current=true;setBusy(true);setActionError('');setNotice('');
    try {
      if(!await employerPrivacyReady(tenant,student,'student')||!active.current){if(active.current){setPrivacyReady(false);setActionError('Please contact admissions to record your withdrawal securely.');}return;}
      const r=await db.from('unipathway_employer_applications').update({status:'withdrawn'})
        .eq('id',a.id).eq('tenant_id',tenant).eq('student_id',student).eq('status',a.status)
        .select('id,tenant_id,student_id,opportunity_id,status').single();
      if (r.error || !r.data || r.data.id!==a.id || r.data.tenant_id!==tenant || r.data.student_id!==student || r.data.opportunity_id!==a.opportunity_id || r.data.status!=='withdrawn') throw Error('Unverified withdrawal receipt');
      if(active.current){setWithdrawId('');setNotice('Withdrawal recorded. Your application history is retained.');await load();}
    }catch{
      if(active.current){setUncertain(true);setActionError('Withdrawal could not be confirmed. Refresh your applications before retrying, or ask admissions for help.');}
    }finally{writing.current=false;if(active.current)setBusy(false);}
  }

  return <DashboardLayout title="Jobs & applications" subtitle="Verified careers, internships and workplace learning">
    <div className="min-w-0 space-y-5">
      <section className="rounded-xl border bg-card p-4 sm:p-6">
        <ShieldCheck aria-hidden="true" className="size-7 text-success"/>
        <h2 className="mt-3 text-xl font-bold">Your next career step</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Browse centre-approved vacancies. Your full student record is not shared with recruiters. Submit only the information you want considered for a specific role.</p>
        <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" disabled={busy || loading} onClick={() => {setActionError('');setWithdrawId('');setRefresh(n => n + 1);}}>Refresh records</Button><Button variant="outline" asChild><Link to="/student/placements">My work experience</Link></Button><Button variant="outline" asChild><Link to="/student/career">Career preparation</Link></Button><Button variant="outline" asChild><a href="https://xpertjobs.co.uk/sectors" target="_blank" rel="noopener noreferrer">Explore XpertJobs specialist sectors</a></Button></div>
        {loading && <p className="mt-3 text-sm" role="status">Checking your career records…</p>}
        {!loading&&!error&&!privacyReady&&<p className="mt-3 rounded-lg border p-3 text-sm" role="status">Online applicant actions are paused until the protected recruitment service is verified. Browse roles and contact admissions for applications or withdrawals.</p>}
        {error && <p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}
        {actionError && <p className="mt-3 text-sm text-destructive" role="alert">{actionError}</p>}
        {notice && <p className="mt-3 text-sm text-success" role="status">{notice}</p>}
      </section>
      {!loading && !error && <>
        <section className="grid gap-3 sm:grid-cols-3">
          {[{label:'Published roles',value:jobs.length},{label:'Internships',value:jobs.filter(j=>j.opportunity_type==='internship').length},{label:'My applications',value:applications.length}].map(x=><article key={x.label} className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{x.label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{x.value}</p></article>)}
        </section>
        <nav aria-label="Jobs dashboard views" className="flex flex-wrap gap-2">
          <Button aria-pressed={view==='jobs'} variant={view==='jobs'?'default':'outline'} disabled={busy} onClick={()=>setView('jobs')}>Browse vacancies</Button>
          <Button aria-pressed={view==='applications'} variant={view==='applications'?'default':'outline'} disabled={busy} onClick={()=>setView('applications')}>My applications ({applications.length})</Button>
        </nav>
        {view==='jobs' ? <>
          <section aria-label="Filter vacancies" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3">
            <label htmlFor="opportunity-search" className="min-w-0 text-sm font-semibold"><Search aria-hidden="true" className="mr-1 inline size-4"/>Search<Input id="opportunity-search" className="mt-1 min-h-11" type="search" maxLength={120} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Role, employer or city"/></label>
            <label className="text-sm font-semibold">Opportunity type<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-2" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All types</option><option value="job">Jobs</option><option value="internship">Internships</option><option value="workplace_learning">Workplace learning</option></select></label>
            <label className="text-sm font-semibold">Work arrangement<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-2" value={workMode} onChange={e=>setWorkMode(e.target.value)}><option value="all">All arrangements</option><option value="remote">Remote</option><option value="onsite">Not marked remote</option></select></label>
          </section>
          <p role="status" className="text-sm text-muted-foreground">{filtered.length} of {jobs.length} published opportunities</p>
          {!filtered.length && <section className="rounded-xl border bg-secondary/40 p-6"><BriefcaseBusiness aria-hidden="true" className="size-7 text-success"/><h3 className="mt-2 font-bold">{jobs.length?'No roles match these filters':'No verified vacancies are published yet'}</h3><p className="mt-2 text-sm text-muted-foreground">{jobs.length?'Change your search or work arrangement.':'Roles appear only after employer and centre approval.'}</p><Button variant="outline" className="mt-3" onClick={()=>{setSearch('');setKind('all');setWorkMode('all');}}>Clear filters</Button></section>}
          <div className="grid gap-4 lg:grid-cols-2">{filtered.map(o=><article key={o.id} className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]"><p className="text-xs font-bold uppercase text-success">{readable(o.opportunity_type)}</p><h3 className="mt-2 text-lg font-bold">{o.title}</h3><p className="mt-2 text-sm text-muted-foreground">{o.employer_display_name||'Verified employer'} · {o.city||o.country}{o.remote?' · Remote':''}</p><p className="mt-3 whitespace-pre-wrap text-sm">{o.role_description}</p>{o.safety_requirements&&<p className="mt-3 text-xs text-muted-foreground">Requirements: {o.safety_requirements}</p>}{o.stipend_details&&<p className="mt-2 text-xs text-muted-foreground">Pay information: {o.stipend_details}</p>}{o.application_deadline&&<p className="mt-2 text-xs text-muted-foreground">Advertised deadline: {o.application_deadline}</p>}{existing.has(o.id)?<p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 aria-hidden="true" className="size-4"/>Application recorded</p>:closed(o.application_deadline)?<p className="mt-4 text-sm font-semibold">Applications closed or deadline unavailable</p>:<Button className="mt-4 min-h-11" variant="outline" disabled={busy||uncertain||!privacyReady} onClick={()=>{setSelected(o.id);setStatement('');setConsent(false);setActionError('');}}>Apply with consent</Button>}</article>)}</div>
          {privacyReady && chosen && !existing.has(chosen.id) && <section className="rounded-xl border bg-secondary/40 p-5"><GraduationCap aria-hidden="true" className="size-7 text-success"/><h2 className="mt-3 text-xl font-bold">Apply: {chosen.title}</h2><p className="mt-2 text-sm text-muted-foreground">Your applicant identifier and statement are shared for this opportunity only. Do not include unnecessary identity, health or financial information.</p><label className="mt-4 block text-sm font-semibold">Why are you suitable?<Textarea className="mt-1" maxLength={2000} disabled={busy} value={statement} onChange={e=>setStatement(e.target.value)} placeholder="Skills, availability and learning goals…"/></label><p className="mt-1 text-xs text-muted-foreground">{statement.length} / 2000 characters</p><label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/><span>I agree to share this statement and my applicant identifier with the verified employer for this vacancy.</span></label><div className="mt-4 flex flex-wrap gap-2"><Button disabled={!privacyReady||busy||uncertain||!consent||statement.trim().length<20||closed(chosen.application_deadline)} onClick={()=>void apply()}>{busy?'Submitting…':'Submit application'}</Button><Button variant="outline" disabled={busy} onClick={clearSelection}>Cancel</Button></div></section>}
        </> : <section className="rounded-xl border bg-card p-4 sm:p-6"><h2 className="text-xl font-bold">Application history</h2><p className="mt-2 text-sm text-muted-foreground">Statuses reflect recorded centre recruitment decisions. An application does not guarantee a placement.</p>{!applications.length?<p className="mt-4 text-sm">No applications recorded.</p>:<div className="mt-4 divide-y">{applications.map(a=><article key={a.id} className="min-w-0 py-3 [overflow-wrap:anywhere]"><p className="font-semibold">{jobs.find(j=>j.id===a.opportunity_id)?.title||'Previously submitted opportunity'}</p><p className="mt-1 text-sm capitalize text-muted-foreground">{readable(a.status)}</p><p className="mt-1 text-xs text-muted-foreground">Recorded: {new Date(a.created_at).toLocaleDateString('en-GB',{timeZone:'Asia/Karachi'})}</p>
          {['submitted','screening'].includes(a.status)&&<div className="mt-3">{withdrawId===a.id?<div className="rounded-lg border p-3"><p className="text-sm">Withdraw this application? It cannot be reopened from your dashboard. Contact admissions if you change your mind.</p><div className="mt-3 flex flex-wrap gap-2"><Button variant="destructive" disabled={busy||uncertain||!privacyReady} onClick={()=>void withdraw()}>Confirm withdrawal</Button><Button variant="outline" disabled={busy} onClick={()=>setWithdrawId('')}>Keep application</Button></div></div>:<Button variant="outline" disabled={busy||uncertain||!privacyReady} onClick={()=>{setWithdrawId(a.id);setNotice('');setActionError('');}}>Withdraw application</Button>}</div>}
          </article>)}</div>}<Button variant="outline" asChild className="mt-4"><Link to="/contact">Ask about your application or withdrawal rights</Link></Button></section>}
      </>}
    </div>
  </DashboardLayout>;
}
