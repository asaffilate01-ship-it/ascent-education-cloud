import { useWorkspacePosition } from './useWorkspacePosition';
import AcademicDesk from "@/components/AcademicDesk";
import {SubjectProvider} from '@/components/labs/SubjectDesk';
import PersonalBooks from '../tuition/PersonalBooks';
import CampusDesk from './CampusDesk';
import {caseRoles} from '@/lib/caseRoles';
import {canRequestDomainMail} from '@/lib/domainMailAccess';
import RoleRail from '@/components/school/RoleRail';
import { SectionJump } from '@/components/SectionJump';
import {workspacePath} from '@/lib/workspaceContext';
import WorkspaceShortcuts from './WorkspaceShortcuts';
import ClassroomDashboardEntry from '@/components/classroom/ClassroomDashboardEntry';
import WorkspaceOptions from './WorkspaceOptions';
import { activeRoleVerified } from '@/lib/roleMembership';
import { ReactNode } from 'react';
import DashboardSidebar from './DashboardSidebar';
import { ArrowLeft, Search, LayoutGrid, Mail, MessagesSquare, Bell, FolderOpen } from 'lucide-react';
import { useAuth, ROLE_HOME, ROLE_LABELS } from '@/contexts/AuthContext';
import { useLocation, Link } from 'react-router-dom';
import AdvancedSearch from '@/components/AdvancedSearch';
import CommsBadge from '@/components/CommsBadge';
import NotificationBell from '@/components/NotificationBell';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  showShortcuts?: boolean;
}

function jumpToPanel(id: string) {
  const panel = document.getElementById(id);
  panel?.focus({preventScroll:true});
  panel?.scrollIntoView({block:'start'});
}

export default function DashboardLayout({ children, title, subtitle, actions, showShortcuts = true }: DashboardLayoutProps) {
  const { user } = useAuth();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);
  useEffect(()=>{setNavCollapsed(false);setCmdOpen(false);},[user?.id,user?.tenantId,user?.role]);

  const verified = !!user && activeRoleVerified(user);
  const homePath = verified ? ROLE_HOME[user.role] : undefined;
  useWorkspacePosition(verified ? JSON.stringify([user.id,user.tenantId,user.role,user.roles]) : '', homePath === location.pathname);
  const roleLabel = verified ? (user.role === 'superadmin' ? 'Platform Owner' : ROLE_LABELS[user.role]) : 'Your workspace';
  const showBreadcrumb = !!homePath && location.pathname.replace(/\/+$/, '') !== homePath;

  const workspaceLinks = verified && user?.role === 'student' && ['/student/library','/student/materials','/student/lesson-archive','/student/classroom'].includes(location.pathname)
    ? [['Library','/student/library'],['Materials','/student/materials'],['Recordings','/student/lesson-archive'],['Classes','/student/classroom']]
    : verified && user?.role === 'lecturer' && ['/lecturer/classroom','/lecturer/class-scheduler','/lecturer/materials','/lecturer/lesson-archive','/lecturer/whiteboards','/lecturer/attendance'].includes(location.pathname)
    ? [['Classes','/lecturer/classroom'],['Schedule','/lecturer/class-scheduler'],['Attendance','/lecturer/attendance'],['Materials','/lecturer/materials'],['Recordings','/lecturer/lesson-archive'],['Whiteboards','/lecturer/whiteboards']] : [];
  return (
    <SubjectProvider><div className="min-h-dvh bg-secondary/40">
      <a href="#dashboard-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-card focus:p-3">Skip to dashboard content</a>
      <DashboardSidebar collapsed={navCollapsed} onCollapsedChange={setNavCollapsed} />
      <div className={`min-w-0 pl-0 transition-[padding] duration-300 motion-reduce:transition-none ${navCollapsed ? 'lg:pl-16' : 'lg:pl-60'}`}>
        {/* Premium Top Bar */}
        <header className="sticky top-0 z-40 min-h-14 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:gap-x-3 py-1.5 sm:py-2 px-3 sm:px-4 lg:px-6 border-b border-border/40 bg-card/95 backdrop-blur-xl shadow-sm workspace-topbar">
          <div className="ml-[48px] flex min-h-[44px] min-w-0 flex-[1_1_4rem] flex-col justify-center lg:ml-0">
            {showBreadcrumb && (
              <nav aria-label="Breadcrumb" className="mb-0.5 hidden min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground md:flex">
                <Link to={homePath} className="rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">{roleLabel} dashboard</Link>
                <span aria-hidden="true" className="text-muted-foreground/60">/</span>
                <span aria-current="page" className="min-w-0 break-words font-medium text-foreground">{title}</span>
              </nav>
            )}
            <p className="truncate text-sm font-semibold text-foreground">UniPathway <span className="hidden font-normal text-muted-foreground lg:inline">/ {roleLabel}</span></p>
          </div>
          <div role="group" aria-label="Workspace actions" className="workspace-header-actions ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1 lg:gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Search workspace"
              aria-keyshortcuts="Control+k Meta+k"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-border/60 bg-background px-[8px] py-[6px] text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search className="size-[18px] shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Search workspace</span>
              <kbd className="hidden rounded border border-border/60 bg-muted px-1.5 py-0.5 font-mono text-xs xl:inline" aria-hidden="true">Ctrl K</kbd>
            </button>
            <CommsBadge showFollowUps={verified && [homePath,'/communications','/case-files','/notifications','/messaging'].includes(location.pathname)} />
            <NotificationBell />
            <WorkspaceOptions />
          </div>
        </header>

        {/* Content with page transition */}
        <motion.main
          id="dashboard-content" tabIndex={-1}
          key={location.pathname}
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.25, 0.1, 0.25, 1] }}
          className="min-w-0 px-3 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pt-8 pb-8 lg:pb-10"
        >
          <div className="page-shell min-w-0 [overflow-wrap:anywhere]">{showBreadcrumb&&<Link to={homePath} aria-label={`Return to ${roleLabel} dashboard`} className="mb-3 inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"><ArrowLeft className="size-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">Back to dashboard</span></Link>}<div data-home={verified&&!showBreadcrumb} className="workspace-mast mb-5 rounded-2xl border bg-gradient-to-r from-card to-primary/5 px-4 pt-4 shadow-sm sm:px-6 flex flex-wrap items-center justify-between gap-2 border-b pb-3 sm:pb-4"><div className="min-w-0 flex-[1_1_24rem]">{verified && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">{roleLabel} workspace</p>}<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl [overflow-wrap:anywhere]">{title}</h1>{subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}</div>{(actions || (verified&&!showBreadcrumb)) && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}
            {verified&&!showBreadcrumb&&<Link to={workspacePath('/workspace',location.search)} className="hidden min-h-11 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold shadow-sm transition-colors hover:bg-accent md:inline-flex"><LayoutGrid className="size-4 text-primary" aria-hidden="true"/>All services</Link>}
            </div>}</div>{showShortcuts && <WorkspaceShortcuts />}{!!workspaceLinks.length && <nav aria-label="Learning workspace" className="mb-5 flex flex-wrap gap-2">{workspaceLinks.map(([label,to])=><Link key={to} to={workspacePath(to,location.search)} aria-current={location.pathname===to?'page':undefined} className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-medium ${location.pathname===to?'bg-primary text-primary-foreground':'bg-card hover:bg-accent'}`}>{label}</Link>)}</nav>}
            {verified&&homePath&&<RoleRail role={user.role} home={homePath} search={()=>setCmdOpen(true)}/>}
            {verified && user && (homePath === location.pathname ||
              ['/communications','/case-files','/messaging','/notifications'].includes(location.pathname)) && (
              <nav aria-label="Dashboard tools" className="mb-5 rounded-2xl border bg-card p-1.5 shadow-sm">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]">
                  {[
                    {to:'/communications',label:canRequestDomainMail(user)?'Email':'Communications',Icon:Mail},
                    ...(caseRoles.includes(user.role) && user.tenantId
                      ? [{to:'/case-files',label:'Case files & tasks',Icon:FolderOpen}] : []),
                    {to:'/messaging',label:'Internal chat',Icon:MessagesSquare},
                    {to:'/notifications',label:'Notifications',Icon:Bell},
                  ].map(({to,label,Icon}) => (
                    <Link key={to} to={to} aria-current={location.pathname===to?'page':undefined}
                      className="group last:odd:col-span-2 sm:last:odd:col-span-1 flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-border/60 bg-background p-2 text-center text-xs font-semibold shadow-sm motion-safe:transition hover:border-primary/30 hover:shadow-md sm:flex-row sm:justify-start sm:gap-3 sm:text-left sm:text-sm focus-visible:ring-2 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground sm:px-4">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-900 group-even:bg-sky-100 group-even:text-sky-900 dark:bg-teal-950 dark:text-teal-200 dark:group-even:bg-sky-950 dark:group-even:text-sky-200"><Icon aria-hidden className="size-5"/></span><span className="min-w-0 break-words">{label}</span>
                    </Link>
                  ))}
                </div>
                {homePath===location.pathname && <div className="mt-1 flex flex-wrap items-center gap-x-5 border-t px-2 text-sm">
                  <Link className="inline-flex min-h-11 items-center hover:underline" to="/workspace">Workspace &amp; roles</Link>
                  <button type="button" className="min-h-11 font-semibold text-primary hover:underline" onClick={()=>jumpToPanel('campus-services')}>Campus services ↓</button>
                  {user.role==='superadmin'&&user.roles.includes('admissions_admin')&&<Link className="inline-flex min-h-11 items-center hover:underline" to="/admissions">Admissions workspace</Link>}
                  {user.role==='admissions_admin'&&<Link className="inline-flex min-h-11 items-center hover:underline" to="/admissions/agent-referrals">Agent referrals</Link>}
                </div>}
              </nav>
            )}
            {verified && user && user.tenantId && (user.role==='student'||user.role==='lecturer') && <PersonalBooks key={"notes-"+JSON.stringify([user.id,user.tenantId,user.role])} role={user.role}/>}
            <SectionJump key={location.pathname} />
            <div id="workspace-overview" tabIndex={-1} className="min-w-0 scroll-mt-24">{verified && <AcademicDesk centre={user?.tenantId ?? undefined} />}{children}</div>
            {verified && user && homePath===location.pathname && (
              <section id="campus-services" tabIndex={-1} aria-label="Campus services" className="mt-6 scroll-mt-24 border-t pt-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">Campus services</h2>
                  <button type="button" className="min-h-11 text-sm font-semibold text-primary hover:underline" onClick={()=>jumpToPanel('workspace-overview')}>Back to overview ↑</button>
                </div>
                <CampusDesk key={"desk-"+JSON.stringify([user.id,user.tenantId,user.role])} role={user.role}/>
              </section>
            )}
            <ClassroomDashboardEntry /></div>
        </motion.main>
      </div>

      <AdvancedSearch open={cmdOpen} onOpenChange={setCmdOpen} />
    </div></SubjectProvider>
  );
}


