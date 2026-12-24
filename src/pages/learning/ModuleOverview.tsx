import ModuleHistory from '@/components/learning/ModuleHistory';
import {useEffect, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeft, ArrowRight, BookOpen, CalendarDays, ClipboardList, FolderOpen, GraduationCap, RefreshCw, Route, type LucideIcon} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import ModuleJourney, {moduleJourneyUrl} from '@/components/assessment/ModuleJourney';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {loadModuleOverview, type OverviewModule, type OverviewPanel} from '@/lib/moduleOverview';

const panelIcons: Record<string, LucideIcon> = {
  Classes: CalendarDays,
  Coursework: ClipboardList,
  'Materials and recordings': FolderOpen,
  'Individual practice': Route,
  'Released results': GraduationCap,
};

export default function ModuleOverview({teacher = false}: {teacher?: boolean}) {
  const {user} = useAuth();
  const [params] = useSearchParams();
  const moduleId = params.get('module') || '';
  return <Workspace key={`${user?.id}:${user?.tenantId}:${moduleId}:${teacher}`} student={user?.id} tenant={user?.tenantId} moduleId={moduleId} teacher={teacher}/>;
}

function Workspace({student, tenant, moduleId, teacher}: {student?: string; tenant?: string; moduleId: string; teacher: boolean}) {
  const [state, setState] = useState<{module: OverviewModule | null; panels: OverviewPanel[]} | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let current = true;
    setLoading(true); setState(null); setError('');
    void (async () => {
      try {
        if (!student || !tenant || !moduleId) throw Error('Select a module from your courses or teaching dashboard.');
        const result = await loadModuleOverview(student, tenant, moduleId, teacher, () => current);
        if (current) setState(result);
      } catch (e) {
        if (current) setError(e instanceof Error ? e.message : 'Module could not be verified.');
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => { current = false; };
  }, [student, tenant, moduleId, teacher, refresh]);

  return <DashboardLayout title={state?.module?.title || 'Module overview'} subtitle={teacher ? 'Prepare, teach and follow up in one place' : 'Lessons, coursework and resources for your module'}>
    <div className="mb-5 flex min-w-0 flex-wrap items-center justify-between gap-3">
      <Link className="inline-flex min-h-11 min-w-0 items-center gap-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" to={teacher ? '/lecturer' : '/student/courses'}><ArrowLeft className="size-4 shrink-0" aria-hidden="true"/>{teacher ? 'Back to my teaching' : 'Back to my courses'}</Link>
      <Button variant="outline" disabled={loading} onClick={() => setRefresh(x => x + 1)}><RefreshCw aria-hidden="true"/>Refresh module</Button>
    </div>
    {loading && <p className="surface-card p-5 text-sm text-muted-foreground" role="status">Checking your module access and learning records…</p>}
    {error && <p className="rounded-xl border border-destructive bg-card p-5" role="alert">{error}</p>}
    {!loading && !error && !state?.module && <p className="surface-card p-5" role="alert">This module is unavailable or you no longer have access. Contact your centre if your enrolment or teaching assignment has changed.</p>}
    {!loading && state?.module && <>
      <section aria-label="Module workspace" className="min-w-0 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-[1_1_18rem] [overflow-wrap:anywhere]">
            {state.module.code && <p className="mb-2 text-xs font-semibold tracking-wide text-primary">{state.module.code}</p>}
            <h2 className="text-xl font-bold tracking-tight">{teacher ? 'Prepare your teaching' : 'Start with your lessons'}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{teacher ? 'Build lessons, check upcoming classes and follow up on coursework from this module workspace.' : 'Find your lessons and study materials, then return here for coursework, classes and feedback.'}</p>
          </div>
          <Button asChild className="w-full sm:w-auto"><Link to={moduleJourneyUrl(teacher ? '/lecturer/lessons' : '/student/lessons', moduleId)}><BookOpen aria-hidden="true"/>{teacher ? 'Build and publish lessons' : 'Open lessons'}<ArrowRight aria-hidden="true"/></Link></Button>
        </div>
      </section>
      <ModuleJourney moduleId={moduleId} teacher={teacher}/>
      {tenant&&student&&<ModuleHistory moduleId={moduleId} tenant={tenant} programme={state.module.programme_id} self={teacher?undefined:student}/>}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {state.panels.map(panel => {
          const Icon = panelIcons[panel.title] || BookOpen;
          return <section key={panel.title} className="surface-card flex min-w-0 flex-col p-4 sm:p-5 [overflow-wrap:anywhere]" aria-label={panel.title}>
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary"><Icon className="size-5" aria-hidden="true"/></span>
              <h2 className="text-lg font-semibold">{panel.title}</h2>
            </div>
            <p role={panel.error ? 'alert' : undefined} className={`mb-4 mt-3 text-sm leading-relaxed ${panel.error ? 'text-destructive' : 'text-muted-foreground'}`}>{panel.summary}</p>
            {panel.items.length > 0 && <ul className="mb-4 divide-y border-y">{panel.items.map(item => <li className="py-3" key={item.id}>
              <Link className="flex min-h-11 min-w-0 items-center justify-between gap-3 font-semibold underline decoration-border underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" to={item.to}><span className="min-w-0">{item.title}</span><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></Link>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
            </li>)}</ul>}
            <Button variant="outline" asChild className="mt-auto w-full self-start sm:w-auto"><Link to={panel.to}>Open {panel.title.toLowerCase()}<ArrowRight aria-hidden="true"/></Link></Button>
          </section>;
        })}
      </div>
      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Class access, resource release and submission rules are checked when you open each tool. Practice feedback is separate from released assessment results.</p>
    </>}
  </DashboardLayout>;
}
