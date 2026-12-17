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
  if (!guide) return null;
  return (
    <section
      className="mb-6 overflow-hidden rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
      aria-label="Dashboard next steps"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Quick access
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight">
            {guide.heading}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {guide.summary}
          </p>
        </div>
        <Link
          to="/workspace"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Grid2X2 className="size-4 shrink-0" aria-hidden="true" />
          Explore services
        </Link>
      </div>
      <nav
        aria-label="Dashboard quick actions"
        className="mt-4 grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-2"
      >
        {entries.map(({ label, to, i }) => {
          const Icon = icons[guide.icons[i] || 'grid'];
          return (
            <Link
              key={to}
              to={workspacePath(to, search)}
              className="group flex min-h-[76px] min-w-0 items-center gap-3 rounded-xl border bg-background/60 p-3 text-sm font-semibold hover:border-primary/40 hover:bg-primary/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 break-words">{label}</span>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </nav>
      {additional.length > 0 && (
        <details className="mt-3 rounded-xl border bg-secondary/20 p-3">
          <summary className="cursor-pointer py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            More quick actions ({additional.length})
          </summary>
          <nav
            aria-label="Additional dashboard quick actions"
            className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4"
          >
            {additional.map(([label, to], i) => {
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
      <details className="mt-2">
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
      <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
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
