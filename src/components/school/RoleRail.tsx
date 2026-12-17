import { workspacePath } from '@/lib/workspaceContext';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  House,
  Search,
  ClipboardList,
  MessageCircle,
  Video,
} from 'lucide-react';
import type { UserRole } from '@/types/platform';
import type { LucideIcon } from 'lucide-react';
const menus: Partial<Record<UserRole, [string, string, LucideIcon][]>> = {
  student: [
    ['Learn', '/student/study-tools', BookOpen],
    ['Classes', '/student/classroom', Video],
    ['Progress', '/student/grades', ChartNoAxesCombined],
  ],
  lecturer: [
    ['Teaching', '/lecturer/teaching', BookOpen],
    ['Classes', '/lecturer/classroom', Video],
    ['Marking', '/lecturer/marking', ClipboardList],
  ],
  parent_guardian: [
    ['Classes', '/parent/schedule', CalendarDays],
    ['Results', '/parent/progress', ChartNoAxesCombined],
    ['Messages', '/parent/messages', MessageCircle],
  ],
};
export default function RoleRail({
  role,
  home,
  search,
}: {
  role: UserRole;
  home: string;
  search: () => void;
}) {
  const { pathname, search: query } = useLocation();
  const items = menus[role];
  if (!items) return null;
  const links: [string, string, LucideIcon][] = [
    ['Home', home, House],
    ...items,
  ];
  return (
    <details className="mb-4 lg:hidden print:hidden">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
        Quick workspace actions
      </summary>
      <nav
        aria-label="Quick workspace navigation"
        className="role-rail mb-4 grid gap-1 rounded-2xl border bg-card p-1 text-xs font-semibold lg:hidden print:hidden"
      >
        {links.map(([label, path, Icon]) => (
          <Link
            key={path}
            aria-label={'Quick access to ' + label}
            to={workspacePath(path, query)}
            aria-current={path === pathname ? 'page' : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl py-2 text-center hover:bg-secondary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ))}
        <button
          type="button"
          aria-label="Find more workspace pages"
          className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl hover:bg-secondary"
          onClick={search}
        >
          <Search className="size-5" aria-hidden />
          More
        </button>
      </nav>
    </details>
  );
}
