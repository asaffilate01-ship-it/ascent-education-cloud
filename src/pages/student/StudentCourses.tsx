import {privateOutline,programmeSchool} from '@/lib/schoolRoutes';
import {useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, BookOpen, Code2, FlaskConical, Languages, Search} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StudentRegistrationSummary from '@/components/student/StudentRegistrationSummary';
import {moduleJourneyUrl} from '@/components/assessment/ModuleJourney';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {DashboardSkeleton} from '@/components/ui/Skeletons';
import {useAuth} from '@/contexts/AuthContext';
import {useSupabaseQuery} from '@/hooks/useSupabaseQuery';
import {matchesLocalSearch} from '@/lib/localSearch';
import type {Tables} from '@/integrations/supabase/types';
import {isIndependentPreparation,awardingBodyLabel,trackCode} from '@/lib/ieltsProgrammeSetup';

const learningTools = [
  {label: 'Open the Tech Lab', to: '/labs/tech', Icon: Code2, detail: 'Coding and technology practice'},
  {label: 'Open the Language Lab', to: '/labs/language', Icon: Languages, detail: 'Listening and speaking practice'},
  {label: 'Course practical labs', to: '/student/labs', Icon: FlaskConical, detail: 'Your course lab workspace'},
];

export default function StudentCourses() {
  const {user} = useAuth();
  return <Courses key={`${user?.id}:${user?.tenantId}:${user?.role}`}/>;
}

function Courses() {
  const {user} = useAuth();
  const ready = !!user?.id && !!user?.tenantId;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [view,setView]=useState<'cards'|'compact'>('cards');
  const search = useRef<HTMLInputElement>(null);
  const enrolments = useSupabaseQuery('student_enrolments', {filters: [{column: 'student_id', operator: 'eq', value: user?.id || ''}, {column: 'tenant_id', operator: 'eq', value: user?.tenantId || ''}, {column: 'status', operator: 'eq', value: 'active'}], enabled: ready});
  const ids = [...new Set(enrolments.data.map(e => e.programme_id))];
  const enabled = ready && !enrolments.loading && !enrolments.error && ids.length > 0;
  const programmes = useSupabaseQuery('programmes', {filters: [{column: 'id', operator: 'in', value: ids}, {column: 'tenant_id', operator: 'eq', value: user?.tenantId || ''}], orderBy: {column: 'title', ascending: true}, enabled});
  const modules = useSupabaseQuery('modules', {filters: [{column: 'programme_id', operator: 'in', value: ids}, {column: 'tenant_id', operator: 'eq', value: user?.tenantId || ''}], orderBy: {column: 'title', ascending: true}, enabled});
  const loading = enrolments.loading || programmes.loading || modules.loading;
  const error = enrolments.error || programmes.error || modules.error;
  const enrolled = new Set(ids);
  const courses = programmes.data.filter(p => enrolled.has(p.id) && !privateOutline(p));
  const incomplete = ids.some(id => !courses.some(c=>c.id===id));
  const term = query.trim();
  const matches = courses.map(programme => {
    const all = modules.data.filter(m => m.programme_id === programme.id && m.status!=='draft');
    const programmeText = [programme.title, programme.awarding_body, programme.level, programmeSchool(programme.course_number)?.title].filter(Boolean).join(' ');
    const courseMatch = matchesLocalSearch(programmeText, term);
    return {
      programme,
      total: all.length,
      modules: !term || courseMatch ? all : all.filter(m => matchesLocalSearch([programmeText, m.title, m.code].filter(Boolean).join(' '), term)),
      courseMatch,
    };
  }).filter(row => !term || row.courseMatch || row.modules.length > 0);
  const pages = Math.max(1, Math.ceil(matches.length / 5));
  const current = Math.min(page, pages - 1);
  const clear = () => { setQuery(''); setPage(0); search.current?.focus(); };

  return <DashboardLayout title="My courses" subtitle="Find your module, then open lessons, coursework and feedback">
    <div className="min-w-0 space-y-6 [&_button]:max-w-full [&_button]:whitespace-normal">
      {loading ? <DashboardSkeleton/> : error ? <div role="alert" className="space-y-3 rounded-xl border border-destructive bg-card p-4 sm:p-5">
        <p>Your courses could not be verified. Retry or contact your centre.</p>
        <Button variant="outline" onClick={() => { void enrolments.refetch(); void programmes.refetch(); void modules.refetch(); }}>Retry my courses</Button>
      </div> : <>
        {incomplete&&<section role="alert" className="surface-card space-y-3 p-5">
          <h2 className="font-semibold">Course access needs checking</h2>
          <p>We found an enrolment but could not match every course. Check with your centre before applying again.</p>
          <Button asChild variant="outline"><Link to="/student/support">Ask about course access</Link></Button>
        </section>}
        {!courses.length ? incomplete ? null : <section className="surface-card p-5 sm:p-6" aria-labelledby="empty-courses-heading">
          <BookOpen className="mb-3 size-6 text-primary" aria-hidden="true"/>
          <h2 id="empty-courses-heading" className="text-lg font-semibold">Your courses will appear here</h2>
          <p className="mt-2 text-sm text-muted-foreground">No active enrolments yet. Contact your centre to complete enrolment.</p>
          <nav aria-label="Enrolment help" className="mt-4 flex flex-wrap gap-2">
            <Button asChild><Link to="/student/applications">Check my applications</Link></Button>
            <Button asChild variant="outline"><Link to="/schools">Browse schools</Link></Button>
            <Button asChild variant="outline"><Link to="/student/support">Message my centre</Link></Button>
          </nav>
        </section> : <>
          <section aria-label="Find enrolled learning" className="surface-card space-y-3 p-4 sm:p-5">
            <label className="block font-semibold" htmlFor="my-courses-search">Find my course or module</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted-foreground" aria-hidden="true"/>
              <Input id="my-courses-search" ref={search} type="search" maxLength={120} value={query} className="min-h-12 pl-10" aria-describedby="my-courses-count" placeholder="Course, awarding body, module title or code" onChange={e => { setQuery(e.target.value); setPage(0); }}/>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p id="my-courses-count" role="status" aria-atomic="true" className="text-sm text-muted-foreground">{matches.length} of {courses.length} enrolled programmes · {matches.reduce((sum, row) => sum + row.modules.length, 0)} matching modules</p>
              {query && <Button variant="ghost" onClick={clear}>Clear my course search</Button>}
              <div role="group" aria-label="Course display" className="flex flex-wrap gap-1"><Button size="sm" className="min-h-11" variant={view==='cards'?'default':'outline'} aria-pressed={view==='cards'} onClick={()=>setView('cards')}>Cards</Button><Button size="sm" className="min-h-11" variant={view==='compact'?'default':'outline'} aria-pressed={view==='compact'} onClick={()=>setView('compact')}>Compact list</Button></div>
            </div>
          </section>
          {!matches.length && <p className="rounded-xl border bg-card p-4">No enrolled courses or modules match. Try another title or code, or clear the search.</p>}
          <div className="space-y-6">
            {matches.slice(current * 5, current * 5 + 5).map(row => <CourseModules key={`${row.programme.id}:${term}`} programme={row.programme} modules={row.modules} total={row.total} compact={view==='compact'}/>)}
          </div>
          {matches.length > 5 && <nav aria-label="My course pages" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
            <Button variant="outline" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous courses</Button>
            <span className="text-sm text-muted-foreground">Page {current + 1} of {pages}</span>
            <Button variant="outline" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Next courses</Button>
          </nav>}
        </>}
        {user?.tenantId && user.role === 'student' && user.roles?.includes('student') && <StudentRegistrationSummary tenantId={user.tenantId} enrolmentIds={enrolments.data.map(e => e.id)} modules={modules.data}/>}
      </>}
      {!loading && !error && user?.role === 'student' && <section aria-labelledby="finance-academy-heading" className="surface-card min-w-0 space-y-3 p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Specialist academic practicals</p>
        <h2 id="finance-academy-heading" className="text-lg font-semibold">UniPathway Trading Academy</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Practise investment banking, corporate finance, M&amp;A, valuation, risk and fictional multi-asset trading. Use the education-only practice laboratory and explore proposed specialist programmes. Independent practice is not programme credit or an accredited qualification.</p>
        <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/student/trading-lab">Open trading practice lab</Link></Button><Button asChild variant="outline"><Link to="/trading-academy">Browse trading courses</Link></Button></div><p role="status" className="text-xs text-muted-foreground">External academy entitlements require separate authorised release.</p>
        <p className="text-xs text-muted-foreground">No learner data, enrolment or marks are transferred automatically. Submit practice evidence only through your tutor’s approved assessment process.</p>
      </section>}
      {!loading && !error && user?.id && user.tenantId && user.role === 'student' && user.roles?.includes('student') && <section aria-label="Quantity surveying and construction skills" className="surface-card min-w-0 space-y-3 p-4 sm:p-5"><h2 className="text-lg font-semibold">Quantity Surveying &amp; Construction Academy</h2><p className="text-sm text-muted-foreground">Independent fictional cost-planning and measurement exercises. Separate from your enrolled course assessments.</p><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/student/quantity-surveying-lab">Open quantity surveying lab</Link></Button><Button asChild variant="outline"><Link to="/quantity-surveying">Browse construction courses</Link></Button></div></section>}
      {!loading && <section aria-label="Learning tools" className="border-t pt-5">
        <h2 className="font-semibold">Practice tools</h2>
        <p className="mt-1 text-sm text-muted-foreground">Additional spaces for independent study and course practicals.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">{learningTools.map(({label, to, Icon, detail}) => <Link key={to} to={to} aria-label={label} className="flex min-h-14 min-w-0 items-start gap-3 rounded-xl p-3 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true"/>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-muted-foreground">{detail}</span></span>
          <ArrowRight className="mt-1 size-4 shrink-0" aria-hidden="true"/>
        </Link>)}</div>
      </section>}
    </div>
  </DashboardLayout>;
}

function CourseModules({programme: p, modules, total,compact}: {programme: Tables<'programmes'>; modules: Tables<'modules'>[]; total: number;compact:boolean}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(modules.length / 6));
  const current = Math.min(page, pages - 1);
  const metadata = isIndependentPreparation(p.awarding_body)?awardingBodyLabel(p.awarding_body):[p.awarding_body, p.level ? `Level ${p.level}` : ''].filter(Boolean).join(' · ');
  const ieltsPreparation=isIndependentPreparation(p.awarding_body)&&[trackCode('academic'),trackCode('general')].includes(p.course_number||'');
  return <section className="surface-card min-w-0 p-3 sm:p-5 [overflow-wrap:anywhere]" aria-label={`Enrolled programme ${p.title}`}>
    <div className="border-b pb-4">
      {metadata && <p className="mb-1 text-sm font-medium text-muted-foreground">{metadata}</p>}
      <h2 className="text-xl font-bold tracking-tight">{p.title}</h2>
      {ieltsPreparation&&<Button className="mt-3" asChild variant="outline"><Link to="/student/ielts">Open IELTS preparation academy</Link></Button>}
      {total > 0 && <p className="mt-2 text-sm text-muted-foreground">Showing {modules.length ? current * 6 + 1 : 0}–{Math.min((current + 1) * 6, modules.length)} of {modules.length} matching modules · {total} in this programme</p>}
    </div>
    <div className={`mt-4 grid gap-3 ${compact?'grid-cols-1':'2xl:grid-cols-2'}`}>{modules.slice(current * 6, current * 6 + 6).map(m => <article key={m.id} className={`min-w-0 rounded-xl border bg-background/50 ${compact?'p-3 md:flex md:flex-wrap md:items-center md:gap-3':'p-3 sm:p-4'}`}>
      <p className="text-xs font-medium text-muted-foreground">{m.code ? `${m.code} · ` : ''}Module status: {m.status}</p>
      <h3 className="mt-1 text-lg font-semibold"><Link className="inline-flex min-h-11 items-center underline decoration-border underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" to={moduleJourneyUrl('/student/module', m.id)}>{m.title}</Link></h3>
      <div className={`flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 ${compact?'mt-2 border-t pt-2 md:ml-auto md:mt-0 md:border-0 md:pt-0':'mt-3 border-t pt-3'}`}>
        <Button asChild className="w-full sm:w-auto"><Link to={moduleJourneyUrl('/student/module', m.id)}>Open module<span className="sr-only"> for {m.title}</span><ArrowRight aria-hidden="true"/></Link></Button>
        <nav aria-label={`Learning actions for ${m.title}`} className="flex min-w-0 flex-wrap gap-x-4 gap-y-1">
          {([['Lessons', '/student/lessons'], ['Coursework', '/student/assignments'], ['Feedback', '/student/grades']] as const).map(([label, path]) => <Link key={path} className="inline-flex min-h-11 min-w-0 items-center text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" to={moduleJourneyUrl(path, m.id)}>{label}<span className="sr-only"> for {m.title}</span></Link>)}
        </nav>
      </div>
    </article>)}</div>
    {!total && <p className="mt-4 text-sm text-muted-foreground">Your centre has not added modules yet.</p>}
    {modules.length > 6 && <nav aria-label={`Module pages for ${p.title}`} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
      <Button aria-label={`Previous modules for ${p.title}`} variant="outline" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous modules</Button>
      <span className="text-sm text-muted-foreground">Page {current + 1} of {pages}</span>
      <Button aria-label={`Next modules for ${p.title}`} variant="outline" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Next modules</Button>
    </nav>}
  </section>;
}
