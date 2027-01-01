import TrialAgenda from '@/components/school/TrialAgenda';
import ParentWeeklyOverview from '@/components/guardian/ParentWeeklyOverview';
import {validResults,type Student} from '@/lib/guardianResults';
import ParentNavigation from '@/components/guardian/ParentNavigation';
import {parentPages} from '@/lib/parentNavigation';
import {useLocation} from 'react-router-dom';
import {GuardianActivity} from '@/components/guardian/GuardianAccess';
import {matchesLocalSearch} from '@/lib/localSearch';
import {useEffect,useRef,useState} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {Button} from '@/components/ui/button';
import {ShieldCheck,Users} from 'lucide-react';
import {useGuardianLearner} from '@/hooks/useGuardianLearner';
import {formatPakistanAcademicDate} from '@/lib/assessment/courseworkQueue';
export default function ParentDashboard(){
 const {user}=useAuth();const {pathname}=useLocation();
 const verified=!!user?.id&&!!user.tenantId&&user.role==='parent_guardian'&&user.roles?.includes('parent_guardian');
 if(!verified)return <DashboardLayout title="Parent & Guardian Portal" showShortcuts={false}><p role="alert">An active, verified Guardian role and centre are required. No shared learner data has been loaded.</p></DashboardLayout>;
 const identity=`${user?.id}:${user?.tenantId}:${user?.roles?.join(',')||user?.role}`;
 if(pathname==='/parent/progress')return <ParentResults key={identity}/>;
 const view=pathname==='/parent/messages'?'communication':pathname==='/parent/attendance'?'attendance':pathname==='/parent/schedule'?'schedule':'all';
 return <DashboardLayout title={parentPages.find(p=>p[1]===pathname)?.[0]||'Parent portal'} subtitle="Your learner’s shared updates"><div className="text-sm"><ParentNavigation/><a href="/january" className="inline-flex min-h-11 items-center font-bold underline">Family fees and trial requests</a>
 {view==='all'&&<section className="my-4 grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2" aria-label="Family tuition planning">
 <a href="/tuition/plan" className="block rounded-xl bg-secondary p-4"><strong className="underline">Plan subjects and fees</strong><p className="mt-2">Compare weekly hours and ask for a trial in Jhelum or online.</p></a>
 <a href="/scholarships" className="block rounded-xl bg-secondary p-4"><strong className="underline">Explore funding support</strong><p className="mt-2">Review eligibility and the application process before committing.</p></a>
 </section>}{view==='all'&&<TrialAgenda key={identity}/>}{view==='all'?<ParentWeeklyOverview key={identity}/>:<GuardianActivity key={`${identity}:${view}`} view={view}/>}
 </div></DashboardLayout>;
}
function ParentResults(){
 const {user}=useAuth();const [students,setStudents]=useState<Student[]>([]);
 const searchInput=useRef<HTMLInputElement>(null);
 const [search,setSearch]=useState(''),[page,setPage]=useState(0);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError('');setStudents([]);setPage(0);
  if(!user?.id||!user.tenantId||user.role!=='parent_guardian'||!user.roles?.includes('parent_guardian')){setLoading(false);setError('Verified Guardian access is required to view shared results.');return;}
  void (async()=>{try{const r=await db.rpc('get_unipathway_guardian_results');if(r.error||!validResults(r.data))throw Error('Unverified results');
   if(active)setStudents(r.data);
  }catch{if(active)setError('Shared results could not be verified. No results are shown until verification succeeds.');}finally{if(active)setLoading(false);}})();
  return()=>{active=false;};
 },[user?.id,user?.tenantId,user?.role,user?.roles?.includes('parent_guardian'),refresh]);
 const {selected,selectLearner,unavailable}=useGuardianLearner(students,!loading&&!error);
 const current=students.find(s=>s.id===selected);
 useEffect(()=>{setSearch('');setPage(0);},[selected]);
 const results=current?.results.filter(r=>matchesLocalSearch(r.title,search))||[];
 const pageCount=Math.max(1,Math.ceil(results.length/20));
 const currentPage=Math.min(page,pageCount-1);
 return <DashboardLayout title="Parent & Guardian Portal" subtitle="Released coursework results shared by your linked learner" showShortcuts={false}><div className="text-sm">
  <ParentNavigation /><a href="/january" className="inline-flex min-h-11 items-center font-bold underline">Family fees and trial requests</a>
  <section className="mb-5 rounded-xl border bg-primary/5 p-4">
   <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5"/>Verified, learner-approved access</h2>
   <p className="mt-2 text-sm text-muted-foreground">Your centre must verify the link and the learner must choose to share. Only independently marked, quality-approved released coursework results appear here. These are internal assessment points, not external examination grades or certificates.</p>
  </section>
  <Button variant="outline" disabled={loading} onClick={()=>setRefresh(x=>x+1)}>Refresh results</Button>
  {loading&&<p role="status" className="mt-5">Checking shared results…</p>}
  {error&&<p role="alert" className="mt-5 rounded-xl border border-destructive p-4">{error}</p>}
  {unavailable&&<p role="alert" className="mt-5 rounded-xl border border-destructive p-4">The requested learner could not be verified. Choose a linked learner or refresh the shared records.</p>}
  {!loading&&!error&&!students.length&&!unavailable&&<div className="mt-5 rounded-xl border p-8 text-center"><Users className="mx-auto size-8 text-muted-foreground"/><h2 className="mt-3 font-semibold">No linked learners</h2><p className="mt-2 text-sm text-muted-foreground">Contact admissions to arrange a verified parent or guardian link.</p></div>}
  {!loading&&!error&&students.length>0&&<>
   <div className="my-5"><label htmlFor="guardian-results-learner" className="mb-2 block text-sm font-medium">Learner</label><select id="guardian-results-learner" value={selected} onChange={e=>selectLearner(e.target.value)} className="min-h-11 w-full rounded-lg border bg-background p-3 text-sm sm:max-w-sm">{!selected&&<option value="" disabled>Choose a learner</option>}{students.map((s,i)=><option key={s.id} value={s.id}>{s.student_name||`Pending link ${i+1}`}</option>)}</select></div>
   {current&&!current.sharing&&<section className="rounded-xl border p-6"><h2 className="font-semibold">{current.verified?'Awaiting learner permission':'Awaiting centre verification'}</h2><p className="mt-2 text-sm text-muted-foreground">Results remain private until centre verification and learner permission are both in place.</p></section>}
   {current?.sharing&&<section><h2 className="text-xl font-semibold">{current.student_name}</h2><p className="mt-1 text-sm text-muted-foreground">Showing {current.results.length} of up to 250 latest released results · each scored out of 100</p>
    {!current.results.length&&<p className="mt-4 rounded-xl border p-6">No released coursework results yet. Pending marking is not a zero score.</p>}
    <label className="mt-4 block">Search released results<input ref={searchInput} type="search" maxLength={120} className="mt-1 block min-h-11 w-full max-w-xl rounded-lg border bg-background p-3" value={search} onChange={e=>{setSearch(e.target.value.slice(0,120));setPage(0);}}/></label>{search&&<Button variant="ghost" onClick={()=>{setSearch('');setPage(0);searchInput.current?.focus();}}>Clear search</Button>}{search&&!results.length&&<p>No released results match this search.</p>}<div className="mt-4 space-y-4">{results.slice(currentPage*20,currentPage*20+20).map(r=><article key={r.attempt_id} className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]">
     <h3 className="font-semibold">{r.title}</h3><p className="mt-2 text-2xl font-bold">{r.final_score}/100</p>
     <p className="mt-1 text-sm text-muted-foreground">Released {formatPakistanAcademicDate(r.released_at)}{r.amended?' · Includes an approved correction':''}</p>
     <h4 className="mt-4 text-sm font-semibold">Approved feedback</h4><p className="mt-2 whitespace-pre-wrap text-sm">{r.feedback}</p>
    </article>)}</div>{results.length>20&&<nav aria-label="Shared results pages" className="mt-4 flex flex-wrap items-center gap-3"><Button disabled={!currentPage} onClick={()=>setPage(currentPage-1)}>Previous results</Button><span>Page {currentPage+1} of {pageCount}</span><Button disabled={currentPage+1>=pageCount} onClick={()=>setPage(currentPage+1)}>Next results</Button></nav>}
   </section>}
  </>}
 </div></DashboardLayout>;
}
