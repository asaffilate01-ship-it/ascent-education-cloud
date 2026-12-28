import {nativeTabs,nativeSection} from '@/lib/nativeTabs';
import {isNativeApp} from '@/lib/native';
import {workspacePath} from '@/lib/workspaceContext';
import {useMobileBarHeight} from '@/hooks/useMobileBarHeight';
import {activeRoleVerified} from '@/lib/roleMembership';
import { useAuth, ROLE_HOME } from '@/contexts/AuthContext';
import { Link, useLocation } from 'react-router-dom';
import {
  Home, BookOpen, ClipboardList, BarChart3, MessageSquare,
  UserPlus, CreditCard, Building2, Users, Briefcase, ShieldCheck,
  FileText, Megaphone, GraduationCap, Bell, Video, Globe2,
  Mail, HeartHandshake, CalendarDays, ClipboardCheck, Grid2X2,
} from 'lucide-react';
import { activeWorkspaceTab, isPublicMobilePath } from '@/lib/mobileTabRoutes';
import {workspaceCatalog} from '@/lib/workspaceCatalog';
import type { UserRole } from '@/types/platform';
import type { LucideIcon } from 'lucide-react';

interface BottomNavItem {
  label: string;
  icon: LucideIcon;
  shortLabel?: string;
  path: string;
}

export const PUBLIC_BOTTOM_NAV: BottomNavItem[] = [
  { label: 'Home', icon: Home, path: '/' },
  { label: 'Study', icon: BookOpen, path: '/study' },
  { label: 'Apply', icon: UserPlus, path: '/apply' },
  { label: 'Abroad', icon: Globe2, path: '/pathways' },
  { label: 'Sign in', icon: Home, path: '/login' },
];

export const BOTTOM_NAV: Record<UserRole, BottomNavItem[]> = {
  office_admin: [
    {label:'Office',icon:Home,path:'/office'},
    {label:'Guidance',icon:ClipboardCheck,path:'/office/compliance-preparation'},
    {label:'Workspace',icon:BookOpen,path:'/workspace'},
  ],
  hr_officer: [
    {label:'HR',icon:Home,path:'/office'},
    {label:'Tutors',icon:Users,path:'/office/recruitment'},
    {label:'Workspace',icon:BookOpen,path:'/workspace'},
    {label:'Alerts',icon:Bell,path:'/notifications'},
  ],
  secretary: [
    {label:'Office',icon:Home,path:'/office'},
    {label:'Guidance',icon:ClipboardCheck,path:'/office/compliance-preparation'},
    {label:'Workspace',icon:BookOpen,path:'/workspace'},
  ],
  security_officer: [
    {label:'Operations',icon:Home,path:'/security/operations'},
    {label:'Visitors',icon:Users,path:'/security/visitors'},
    {label:'Muster',icon:ShieldCheck,path:'/security/muster'},
    {label:'CCTV',icon:Video,path:'/security'},
  ],
  student: [
    { label: 'Home', icon: Home, path: '/student' },
    { label: 'Courses', icon: BookOpen, path: '/student/courses' },
    { label: 'Tasks', icon: ClipboardList, path: '/student/assignments' },
    { label: 'Grades', icon: BarChart3, path: '/student/grades' },
    { label: 'Help', icon: HeartHandshake, path: '/student/wellbeing' },
  ],
  lecturer: [
    { label: 'Home', icon: Home, path: '/lecturer' },
    { label: 'Teaching', icon: BookOpen, path: '/lecturer/teaching' },
    { label: 'Live', icon: Video, path: '/lecturer/classroom' },
    { label: 'Students', icon: Users, path: '/lecturer/students' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  centre_director: [
    { label: 'Home', icon: Home, path: '/director' },
    { label: 'Admissions', icon: UserPlus, path: '/director/admissions' },
    { label: 'Finance', icon: CreditCard, path: '/director/finance' },
    { label: 'Staff', icon: Users, path: '/director/staff' },
    { label: 'Programmes', shortLabel: 'Courses', icon: GraduationCap, path: '/director/programmes' },
  ],
  superadmin: [
    { label: 'Home', icon: Home, path: '/landlord' },
    { label: 'Centres', icon: Building2, path: '/landlord/centres' },
    { label: 'Finance', icon: CreditCard, path: '/landlord/finance' },
    { label: 'Users', icon: Users, path: '/landlord/users' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  agent: [
    { label: 'Pipeline', icon: Home, path: '/agent' },
    { label: 'Referrals', icon: UserPlus, path: '/agent/referrals' },
    { label: 'Network', icon: Users, path: '/agent/network' },
    { label: 'Financials', icon: CreditCard, path: '/agent/financials' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  parent_guardian: [
    { label: 'Home', icon: Home, path: '/parent' },
    { label: 'Schedule', icon: CalendarDays, path: '/parent/schedule' },
    { label: 'Learning', icon: BookOpen, path: '/parent/learning' },
    { label: 'Progress', icon: BarChart3, path: '/parent/progress' },
    { label: 'Chat', icon: MessageSquare, path: '/parent/messages' },
  ],
  admissions_admin: [
    { label: 'Home', icon: Home, path: '/admissions' },
    { label: 'Pipeline', icon: UserPlus, path: '/admissions/applications' },
    { label: 'Offers', icon: ClipboardCheck, path: '/admissions/offers' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  finance_officer: [
    { label: 'Home', icon: Home, path: '/finance' },
    { label: 'Invoices', icon: CreditCard, path: '/finance/invoices' },
    { label: 'Reports', icon: BarChart3, path: '/finance/reports' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  programme_leader: [
    { label: 'Home', icon: Home, path: '/programme' },
    { label: 'Modules', icon: GraduationCap, path: '/programme/modules' },
    { label: 'Schedule', icon: CalendarDays, path: '/programme/schedule' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  iqa_officer: [
    { label: 'Home', icon: Home, path: '/qa' },
    { label: 'IQA queue', icon: ClipboardCheck, path: '/qa/assessment-approval' },
    { label: 'Compliance', icon: ShieldCheck, path: '/compliance' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  exams_officer: [
    { label: 'Home', icon: Home, path: '/exams' },
    { label: 'Exam plans', icon: ClipboardCheck, path: '/exams/session-plans' },
    { label: 'Seating', icon: Users, path: '/exams/candidate-seating' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  marketing_officer: [
    { label: 'Home', icon: Home, path: '/marketing' },
    { label: 'Campaigns', icon: Megaphone, path: '/marketing/campaigns' },
    { label: 'Analytics', icon: BarChart3, path: '/marketing/analytics' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  university_partner: [
    { label: 'Home', icon: Home, path: '/partner' },
    { label: 'Applications', icon: Users, path: '/partner/applications' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  employer_partner: [
    { label: 'Home', icon: Home, path: '/employer' },
    { label: 'Roles', icon: Briefcase, path: '/employer/jobs' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
  assessor: [
    { label: 'Queue', icon: ClipboardCheck, path: '/assessor' },
    { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
  ],
  awarding_body_eqa: [
    { label: 'Evidence', icon: ClipboardCheck, path: '/eqa' },
    { label: 'Activity', icon: FileText, path: '/my-activity' },
    { label: 'Alerts', icon: Bell, path: '/notifications' },
  ],
  welfare_officer: [
    { label: 'Welfare', icon: HeartHandshake, path: '/health' },
    { label: 'Requests', icon: ClipboardList, path: '/welfare/support' },
    { label: 'Residential', icon: Building2, path: '/residential' },
    { label: 'Chat', icon: MessageSquare, path: '/messaging' },
  ],
};

export { isMobileTabActive, isPublicMobilePath } from '@/lib/mobileTabRoutes';

export function getBottomNavItems(role: UserRole | null, path: string): BottomNavItem[] {
  if (!role || isPublicMobilePath(path)) return PUBLIC_BOTTOM_NAV;
  const primary=BOTTOM_NAV[role] || [{label:'Home',icon:Home,path:ROLE_HOME[role]}];
  // Preserve daily destinations (including wellbeing) and offer the complete
  // verified service directory from every role. At enlarged text tabs wrap.
  return primary.some(item=>item.path==='/workspace')?primary:[...primary,{label:'Services',icon:Grid2X2,path:'/workspace'}];
}

export default function MobileBottomNav() {
  const { user, loading } = useAuth();
  const { pathname, search } = useLocation();
  // Public pages use Lovable's newer PublicBottomNav. Never render two fixed bars.
  const visible=!loading&&!!user&&activeRoleVerified(user)&&!isPublicMobilePath(pathname);
  const bar=useMobileBarHeight(visible);
  if (!visible||!user) return null;
  const regular=getBottomNavItems(user.role,pathname);
  const native=isNativeApp();
  const items:BottomNavItem[]=native?nativeTabs(user.role,regular):regular;

  const services=(workspaceCatalog[user.role]||[]).flatMap(group=>group.items.map(item=>item.to));
  const active=(native?nativeSection(user.role,pathname):undefined)??activeWorkspaceTab(user.role,items.map(item=>item.path),pathname,services);
  return (
    <nav ref={bar} aria-label="Dashboard mobile tabs" className="mobile-tab-bar fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-white/95 shadow-[0_-8px_28px_rgba(11,45,91,0.08)] backdrop-blur-xl dark:bg-card/95 lg:hidden">
      <div className="mobile-tab-items mx-auto max-w-2xl items-stretch gap-[2px] pl-[max(4px,env(safe-area-inset-left))] pr-[max(4px,env(safe-area-inset-right))] pt-[4px] pb-[max(6px,env(safe-area-inset-bottom))]">
        {items.map(({ label, shortLabel, icon: Icon, path }) => (
          <Link key={path} to={workspacePath(path,search)} aria-current={active===path?(pathname===path?'page':'location'):undefined} aria-label={label} className={`flex min-h-[55px] min-w-0 flex-1 flex-col items-center justify-center gap-[2px] rounded-xl px-[2px] py-[4px] text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active===path ? 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/15' : 'text-muted-foreground hover:bg-secondary'}`}>
            <Icon aria-hidden={true} className="size-[21px] shrink-0" />
            <span className="max-w-full text-xs font-semibold leading-tight">{shortLabel || label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
