import {useSubjects} from '@/components/labs/SubjectDesk';
import {labVisible} from '@/lib/labs/subjectAccess';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  CreditCard,
  FileText,
  Grid2X2,
  MessageSquare,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react';
import { useAuth, ROLE_HOME } from '@/contexts/AuthContext';
import { workspacePath } from '@/lib/workspaceContext';
import {
  dashboardShortcutsFor,
  dashboardMoreShortcutsFor,
} from '@/lib/dashboardNavigation';
import {
  roleDashboardGuide,
  moreDashboardIcons,
} from '@/lib/dashboardRoleExperience';
const icons = {
  video: Video,
  book: BookOpen,
  calendar: CalendarDays,
  clipboard: ClipboardCheck,
  shield: ShieldCheck,
  people: Users,
  finance: CreditCard,
  message: MessageSquare,
  document: FileText,
  building: Building2,
  chart: ChartNoAxesCombined,
  briefcase: Briefcase,
  grid: Grid2X2,
};
export default function WorkspaceShortcuts() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const shortcuts = dashboardShortcutsFor(user, pathname, ROLE_HOME);
  const additional = dashboardMoreShortcutsFor(user, pathname, ROLE_HOME);
  if (!shortcuts.length || !user) return null;
  return (
    <RoleActions
      key={JSON.stringify([user.id, user.tenantId, user.role])}
      role={user.role}
      storageKey={JSON.stringify([
        'up-first-task',
        user.id,
        user.tenantId,
        user.role,
      ])}
      {...{ shortcuts, additional, search }}
    />
  );
}
function RoleActions({
  role,
  storageKey,
  shortcuts,
  additional,
  search,
}: {
  role: keyof typeof roleDashboardGuide;
  storageKey: string;
  shortcuts: ReturnType<typeof dashboardShortcutsFor>;
  additional: ReturnType<typeof dashboardMoreShortcutsFor>;
  search: string;
}) {
  const guide = roleDashboardGuide[role];
  const access = useSubjects();
  const visibleMore = additional.map(([label,to],i)=>({label,to,i})).filter(({to})=>labVisible(to,access.allowed,role));
  const [first, choose] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey) || '';
    } catch {
      return '';
    }
  });
  const [notice, say] = useState('');
  const valid = shortcuts.some(([, path]) => path === first) ? first : '';
  const entries = shortcuts
    .map(([label, to], i) => ({ label, to, i }))
    .sort((a, b) => Number(b.to === valid) - Number(a.to === valid));
  const [term,find]=useState('');
  const query=term.trim().toLocaleLowerCase();
  const matches=[...entries,...visibleMore].filter(({label})=>query.split(/\s+/).every(word=>label.toLocaleLowerCase().includes(word)));
  if (!guide) return null;
  return (
    <section
      className="mb-5 min-w-0 rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/5 via-card to-card p-3 shadow-sm sm:p-5"
      aria-label="Dashboard next steps"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <div className="min-w-0 max-w-2xl">
          <p className="sr-only">
            Quick access
          </p>
          <h2 className="text-lg font-bold tracking-tight">
            {guide.heading}
          </h2>
          <p className="mt-1 hidden text-sm leading-relaxed text-muted-foreground md:block">
            {guide.summary}
          </p>
        </div>
        <Link
          to={workspacePath("/workspace", search)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Grid2X2 className="size-4 shrink-0" aria-hidden="true" />
          Explore services
        </Link>
      </div>
      <div className="my-3">
        <input type="search" aria-label="Find a dashboard action" placeholder="Find a dashboard action" value={term} onChange={e=>find(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')find('')}} className="min-h-11 w-full rounded-xl border bg-background px-4 text-base focus-visible:ring-2 focus-visible:ring-primary sm:max-w-sm"/>
        {query&&<div className="mt-2 flex flex-wrap items-center gap-2">
          <span role="status" className="text-sm text-muted-foreground">{matches.length?matches.length+' matching actions':'No matching actions. Try another keyword.'}</span>
          {matches.map(({label,to},i)=><Link className="inline-flex min-h-11 items-center rounded-xl border bg-card px-3 text-sm font-semibold text-primary hover:bg-accent" key={to+i} to={workspacePath(to,search)}>{label}</Link>)}
        </div>}
      </div>
      <nav
        aria-label="Dashboard quick actions"
        className="mt-1 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))] md:[grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr))]"
      >
        {entries.map(({ label, to, i }) => {
          const Icon = icons[guide.icons[i] || 'grid'];
          return (
            <Link
              key={to}
              to={workspacePath(to, search)}
              className="group relative flex min-h-24 min-w-0 flex-col items-start gap-2 rounded-2xl border bg-background p-3 shadow-sm hover:shadow-md motion-safe:hover:-translate-y-0.5 sm:p-4 text-sm font-semibold first:border-primary first:bg-primary first:text-primary-foreground hover:border-primary/40 hover:bg-secondary first:hover:bg-primary/90 motion-safe:transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary group-first:bg-white/20 group-first:text-primary-foreground">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="w-full min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
              <ArrowUpRight
                className="absolute right-3 top-3 size-4 text-muted-foreground group-first:text-primary-foreground"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </nav>
      {visibleMore.length > 0 && (
        <details className="mt-1 rounded-lg px-1">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            More quick actions ({visibleMore.length})
          </summary>
          <nav
            aria-label="Additional dashboard quick actions"
            className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4"
          >
            {visibleMore.map(({label,to,i}) => {
              const Icon = icons[moreDashboardIcons[role]?.[i] || 'grid'];
              return (
                <Link
                  key={to}
                  to={workspacePath(to, search)}
                  className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  <span className="min-w-0 flex-1 break-words">{label}</span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              );
            })}
          </nav>
        </details>
      )}
      <details className="mt-1">
        <summary className="cursor-pointer py-3 text-sm font-semibold">
          Customise quick access
        </summary>
        <label className="block text-sm">
          First action for this tab
          <select
            className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 sm:max-w-sm"
            value={valid}
            onChange={(e) => {
              const value = e.target.value;
              choose(value);
              try {
                if (value) sessionStorage.setItem(storageKey, value);
                else sessionStorage.removeItem(storageKey);
                say(
                  value
                    ? 'First action updated for this role.'
                    : 'Default order restored.',
                );
              } catch {
                say('Order changed for this page only.');
              }
            }}
          >
            <option value="">Default order</option>
            {shortcuts.map(([label, to]) => (
              <option key={to} value={to}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <span role="status" className="text-sm">
          {notice}
        </span>
      </details>
      <p className="mb-1 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{guide.scope}</span>
        {role === 'student' && (
          <Link
            className="inline-flex min-h-11 shrink-0 items-center font-semibold underline"
            to="/student/downloads"
          >
            Saved learning
          </Link>
        )}
      </p>
    </section>
  );
}
