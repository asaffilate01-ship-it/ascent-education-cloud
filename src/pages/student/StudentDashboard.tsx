import TrialAgenda from '@/components/school/TrialAgenda';
import WorkspaceShortcuts from '@/components/layout/WorkspaceShortcuts';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { BookOpen, Video, BarChart3, TrendingUp, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import { useEffect, useMemo, useState } from 'react';
import { matchesLocalSearch } from '@/lib/localSearch';
import { db } from '@/lib/db';
import StudentLearningAgenda from '@/components/student/StudentLearningAgenda';
import STEMCoachLearningAccess from '@/components/student/STEMCoachLearningAccess';
import ContinueLearning from '@/components/student/ContinueLearning';
import { rowsByIds } from '@/lib/pagedRows';
import { formatPakistanAcademicDate } from '@/lib/assessment/courseworkQueue';
import { verifiedReleasedOverview, type ReleasedOverview } from '@/lib/assessment/releasedOverview';

export default function StudentDashboard() {
  const {user} = useAuth();
  return <StudentDashboardContent key={`${user?.id}:${user?.tenantId}:${user?.role}:${user?.roles?.join(',')}`} />;
}
function StudentDashboardContent() {
  const { user } = useAuth();
  const verified=!!user?.id&&!!user.tenantId&&user.role==='student'&&user.roles?.includes('student');
  const scope = [{column: 'tenant_id', operator: 'eq' as const, value: user?.tenantId}];
  const enrolmentsQuery = useSupabaseQuery('student_enrolments', {enabled: verified, filters: [...scope, {column: 'student_id', operator: 'eq', value: user?.id}, {column: 'status', operator: 'eq', value: 'active'}]});
  const programmeIds = [...new Set(enrolmentsQuery.data.map(row => row.programme_id))];
  const programmesQuery = useSupabaseQuery('programmes', {enabled: verified && programmeIds.length > 0, filters: [...scope, {column: 'id', operator: 'in', value: programmeIds}]});
  const modulesQuery = useSupabaseQuery('modules', {enabled: verified && programmeIds.length > 0, filters: [...scope, {column: 'programme_id', operator: 'in', value: programmeIds}]});
  const moduleIds = modulesQuery.data.map(row => row.id);
  const [programmeSearch,setProgrammeSearch]=useState('');
  type ReleasedBrief={id:string;tenant_id:string;module_id:string;title:string};
  const [gradeSummary,setGradeSummary]=useState<ReleasedOverview>({average:null,results:[],total:0});
  const [gradeRefresh,setGradeRefresh]=useState(0);
  const [gradeError,setGradeError]=useState('');
  const [gradeLoading,setGradeLoading]=useState(true);
  useEffect(()=>{
   if(!verified){setGradeLoading(false);setGradeSummary({average:null,results:[],total:0});setGradeError('');return;}
   let live=true;setGradeLoading(true);setGradeError('');setGradeSummary({average:null,results:[],total:0});
   void (async()=>{
    const a=await db.from('unipathway_assessment_released_results')
      .select('attempt_id,brief_id,tenant_id,student_id,final_score,released_at')
      .eq('student_id',user.id).eq('tenant_id',user.tenantId).order('released_at',{ascending:false}).limit(100);
    if(a.error||!Array.isArray(a.data))throw Error('Released results could not be verified');
    if(!live)return;
    const ids=(a.data||[]).map((row:{attempt_id:string})=>row.attempt_id);
    const b=ids.length?await db.from('unipathway_assessment_grade_amendments')
      .select('attempt_id,brief_id,tenant_id,student_id,corrected_final_score')
      .eq('student_id',user.id).eq('tenant_id',user.tenantId).in('attempt_id',ids).limit(100):{data:[],error:null};

    if(!live)return;
    if(b.error||!Array.isArray(b.data))throw Error('Released corrections could not be verified');
    const briefs=await rowsByIds<ReleasedBrief>((a.data as {brief_id:string}[]).map(row=>row.brief_id),briefIds=>()=>
      db.from('unipathway_assessment_briefs').select('id,tenant_id,module_id,title').eq('tenant_id',user.tenantId).in('id',briefIds),()=>live);
    if(!live)return;
    const checked=verifiedReleasedOverview(a.data,b.data,briefs,user.id,user.tenantId);
    setGradeSummary(checked);setGradeLoading(false);
   })().catch(()=>{if(live){setGradeSummary({average:null,results:[],total:0});setGradeError('Secure approved grades are unavailable.');setGradeLoading(false);}});
   return()=>{live=false;};
  },[verified,user?.id,user?.tenantId,gradeRefresh]);
  const {data: modules} = modulesQuery;
  const {data: programmes} = programmesQuery;
  const queries = [enrolmentsQuery, programmesQuery, modulesQuery];
  const loading = queries.some(query => query.loading);

  const approvedAverage=gradeSummary.average;
  const modulesByProgramme=useMemo(()=>{
    const grouped=new Map<string,typeof modules>();
    for(const item of modules){const group=grouped.get(item.programme_id)||[];group.push(item);grouped.set(item.programme_id,group);}
    return grouped;
  },[modules]);
  const visibleProgrammes=programmes.filter(p=>matchesLocalSearch([p.title,p.level,p.awarding_body,...(modulesByProgramme.get(p.id)||[]).map(m=>[m.code,m.title].filter(Boolean).join(' '))].join(' '),programmeSearch));

  if (!verified) return <DashboardLayout showShortcuts={false} title="Today"><p role="alert">An active, verified Student role and assigned centre are required. No learning data is loaded.</p></DashboardLayout>;
  if (loading) return <DashboardLayout showShortcuts={false} title="Today"><DashboardSkeleton /></DashboardLayout>;
  if (queries.some(query => query.error)) return <DashboardLayout showShortcuts={false} title="Today"><p role="alert">Your learning records could not be loaded completely.</p><Button onClick={() => queries.forEach(query => void query.refetch())}>Retry learning records</Button></DashboardLayout>;

  const stats = [
    { label: 'Courses', value: String(programmes.length), icon: BookOpen },
    { label: 'Modules', value: String(modules.length), change: 'programme curriculum', changeType: 'neutral' as const, icon: Video },
    { label: 'Approved Average', value: gradeError||gradeLoading?'—':approvedAverage===null?'—':`${approvedAverage}%`, change: 'Latest 100 released attempts; not a qualification grade', changeType: 'positive' as const, icon: BarChart3 },
  ];

  return (
    <DashboardLayout showShortcuts={false} title="Today" subtitle={`Welcome back, ${user?.name || 'Student'}`}>
      <ContinueLearning modules={modules} />
      <StudentLearningAgenda tenant={user.tenantId} student={user.id} moduleIds={moduleIds} />
      <WorkspaceShortcuts />
      <section className="mb-5 rounded-xl border bg-card p-4 sm:p-5"><h2 className="font-semibold">Source-backed study tools</h2><p className="mt-1 text-sm text-muted-foreground">Check your authorised course records, published deadlines and released resources without sending them to an AI model.</p><Button className="mt-3 min-h-11" variant="outline" asChild><Link to="/student/study-tools">Open study tools</Link></Button></section>
      <section aria-labelledby="student-progress-heading" className="mb-5 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="student-progress-heading" className="text-base font-semibold">Your learning overview</h2>
          <Link to="/student/courses" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">View my courses</Link>
        </div>
        <dl className="mt-3 grid min-w-0 gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))]" aria-label="Verified student learning summary">
          {stats.map(({label,value,icon:Icon})=>(
            <div key={label} className="min-w-0 rounded-lg border bg-secondary/30 p-2.5 sm:p-3">
              <dt className="flex items-center gap-1 text-[11px] font-medium leading-4 text-muted-foreground sm:text-sm"><Icon aria-hidden="true" className="hidden size-4 shrink-0 sm:inline"/><span className="break-words">{label}</span></dt>
              <dd className="mt-2 break-words text-lg font-bold tabular-nums sm:text-2xl">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">The average, where available, covers only the latest 100 independently released attempts. It is not an official qualification grade.</p>
      </section>
      <section className="mb-5 rounded-xl border bg-primary/5 p-4 sm:p-5" aria-labelledby="student-assessment-links">
        <h2 id="student-assessment-links" className="font-semibold">Coursework and feedback</h2>
        <p className="mt-1 text-sm text-muted-foreground">Review published coursework, independently released marks and the separate appeal process.</p>
        <nav className="mt-3 flex flex-wrap gap-2" aria-label="Coursework and released results">
          <Button asChild variant="outline" size="sm"><Link to="/student/assignments">My coursework</Link></Button>
          <Button asChild variant="outline" size="sm"><Link to="/student/grades">Approved results</Link></Button>
          <Button asChild variant="outline" size="sm"><Link to="/student/appeals">Grade appeals</Link></Button>
        </nav>
      </section>

      {/* Recent Grades */}
      <div className="grid min-w-0 lg:grid-cols-2 gap-4">
        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Recent Grades
          </h3>
          <div className="space-y-3">
            {gradeError&&<div><p role="alert">{gradeError}</p><Button className="min-h-11" onClick={()=>setGradeRefresh(x=>x+1)}>Retry approved grades</Button></div>}
            {gradeLoading&&<p role="status" className="text-sm text-muted-foreground">Verifying independent marks…</p>}
            {!gradeError&&!gradeLoading&&gradeSummary.results.slice(0,5).map(g=>{
             const module=modules.find(item=>item.id===g.moduleId);
             const feedbackPath=g.moduleId?`/student/grades?${new URLSearchParams({module:g.moduleId})}`:'/student/grades';
             return <article key={g.attemptId} className="flex flex-wrap items-start justify-between gap-3 border-b border-border/30 py-2 last:border-0">
               <div className="min-w-0 flex-[1_1_14rem]"><h4 className="break-words text-sm font-medium">{g.briefTitle||'Approved coursework'}</h4>
                {module&&<p className="mt-1 break-words text-xs text-muted-foreground">{module.title}</p>}
                <p className="mt-1 text-xs text-muted-foreground">Released {formatPakistanAcademicDate(g.releasedAt)}{g.amended?' · independently amended after appeal':''}</p>
                <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" to={feedbackPath}>View approved feedback<span className="sr-only"> for {g.briefTitle||'this coursework'}</span></Link></div>
               <span className="ml-auto shrink-0 whitespace-nowrap text-sm font-bold text-primary">{g.score}/100</span>
              </article>;
            })}
            {!gradeError&&!gradeLoading&&gradeSummary.total===0&&<p className="py-4 text-center text-sm text-muted-foreground">No independently released grades yet</p>}
          </div>
        </div>

        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" /> Programme Overview
          </h3>
          {programmes.length>0&&<div className="mb-4 flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm font-medium">Find a programme or module<input type="search" maxLength={120} value={programmeSearch} onChange={e=>setProgrammeSearch(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2" placeholder="Programme, module or code"/></label>{programmeSearch&&<Button variant="outline" onClick={()=>setProgrammeSearch('')}>Clear search</Button>}</div>}
          <p role="status" className="mb-3 text-sm text-muted-foreground">{programmes.length===0?'No active programme records available. Contact admissions if you expect course access.':visibleProgrammes.length===0?'No programmes match your search.':programmeSearch?visibleProgrammes.length+' matching programmes':''}</p>
          <div className="space-y-4">
            {visibleProgrammes.map((p) => (
              <div key={p.id} className="min-w-0 rounded-xl border border-border/70 p-3 sm:p-4 [overflow-wrap:anywhere]">
                <div className="flex min-w-0 items-start justify-between mb-1.5">
                  <div>
                    <p className="text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground">{p.level} · {p.awarding_body}</p>
                    <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{(modulesByProgramme.get(p.id)||[]).length} programme {(modulesByProgramme.get(p.id)||[]).length===1?'module':'modules'}</summary><ul className="mt-2 space-y-1 text-sm">{(modulesByProgramme.get(p.id)||[]).map(m=><li key={m.id}><Link className="inline-flex min-h-11 items-center underline underline-offset-4" to={'/student/module?module='+encodeURIComponent(m.id)}>{[m.code,m.title].filter(Boolean).join(' — ')}</Link></li>)}</ul><p className="text-xs text-muted-foreground">Modules in your enrolled programme curriculum; individual elective registration is not confirmed here.</p></details>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <section aria-labelledby="student-support-heading" className="mt-6 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="student-support-heading" className="font-semibold">Support and additional services</h2>
        <p className="mt-1 text-sm text-muted-foreground">Find student services, confidential wellbeing support and other optional learning tools. Seeking support does not change your marks.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link className="inline-flex min-h-11 items-center rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent" to="/student/wellbeing">Ask the Welfare team</Link>
          <Link className="inline-flex min-h-11 items-center rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent" to="/workspace">All student services</Link>
          <Link className="inline-flex min-h-11 items-center rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent" to="/student/applications">My applications</Link>
          <Link className="inline-flex min-h-11 items-center rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent" to="/student/forums">Learning community</Link>
          <Link className="inline-flex min-h-11 items-center rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent" to="/wellbeing/anonymous">Anonymous support</Link>
        </div>
        <details className="mt-3 rounded-lg border px-3 py-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Optional revision and linked services</summary>
          <TrialAgenda/><div className="pt-3"><STEMCoachLearningAccess enrolled={enrolmentsQuery.data.length > 0} /><Link to="/student/stemcoach" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Open STEMCoach access workspace</Link></div>
        </details>
      </section>
    </DashboardLayout>
  );
}
