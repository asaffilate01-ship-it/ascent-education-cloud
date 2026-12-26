import { useMenuPosition } from './useWorkspacePosition';
import {useSubjects} from '@/components/labs/SubjectDesk';
import {labVisible} from '@/lib/labs/subjectAccess';
import BrandLogo from '@/components/BrandLogo';
import {tuitionReportsEnabled} from '@/lib/tuitionReports';
import {franchiseManagementEnabled} from '@/lib/franchiseRelease';
import {matchesLocalSearch} from '@/lib/localSearch';
import {workspacePath} from '@/lib/workspaceContext';
import { toast } from 'sonner';
import { useAuth, ROLE_LABELS, ROLE_HOME } from '@/contexts/AuthContext';
import { UserRole } from '@/types/platform';
import { Link, NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, Building2, CreditCard, Shield,
  GraduationCap, BookOpen, Video, ClipboardList, ClipboardCheck, BarChart3,
  MessageSquare, Library, Briefcase, UserPlus, PieChart,
  Settings, Palette, Globe, FileCheck, LogOut,
  ChevronLeft, ChevronRight, UserCheck, Calendar,
  Award, Megaphone, FileText, AlertTriangle, FolderOpen,
  Handshake, Monitor, Clock, Cloud, Menu, X,
  Bus, Heart, Sparkles, CalendarDays, Activity, Brain, Mail, Trophy
} from 'lucide-react';
import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';

interface NavItem {
  label: string;
  icon: React.ElementType;
  path: string;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const NAV_CONFIG: Record<UserRole, NavSection[]> = {
  office_admin: [{title:'Office administration',items:[
    {label:'Office dashboard',icon:LayoutDashboard,path:'/office'},
    {label:'Communications',icon:Mail,path:'/communications'},
      {label:'Classroom host',icon:Monitor,path:'/classroom/host'},
    {label:'My approved capabilities',icon:Shield,path:'/office/compliance-preparation'},
  ]}],
  hr_officer: [{title:'People & HR',items:[
    {label:'HR dashboard',icon:Users,path:'/office'},
    {label:'Communications',icon:Mail,path:'/communications'},
    {label:'Tutor applications',icon:Users,path:'/office/recruitment'},
    {label:'Recruitment evidence',icon:Shield,path:'/office/recruitment-evidence'},
  ]}],
  secretary: [{title:'Centre secretary',items:[
    {label:'Secretary dashboard',icon:Calendar,path:'/office'},
    {label:'Communications',icon:Mail,path:'/communications'},
      {label:'Classroom host',icon:Monitor,path:'/classroom/host'},
  ]}],
  security_officer: [{title: 'Centre security',items:[
    {label:'Operations command',icon:Shield,path:'/security/operations'},
    {label:'Facilities & access cards',icon:Building2,path:'/security/facilities'},
    {label:'Gates & occupancy',icon:Users,path:'/security/centre'},
    {label:'Visitor reception',icon:UserCheck,path:'/security/visitors'},
    {label:'Emergency muster',icon:AlertTriangle,path:'/security/muster'},
    {label:'CCTV live & playback',icon:Shield,path:'/security'},
    {label:'Communications',icon:Mail,path:'/communications'},
  ]}],
  superadmin: [
    { title: 'Platform', items: [
      { label: 'Placements', icon: Briefcase, path: '/landlord/placements' },
      { label: 'Overview', icon: LayoutDashboard, path: '/landlord' },
      { label: 'Classroom Studio', icon: Video, path: '/classroom/studio' },
      { label: 'Media operations', icon: Video, path: '/classroom/media' },
      { label: 'CCTV live & playback', icon: Shield, path: '/security' },
      { label: 'Security operations', icon: Shield, path: '/security/operations' },
      { label: 'Facilities & access cards', icon: Building2, path: '/security/facilities' },
      { label: 'All Centres', icon: Building2, path: '/landlord/centres' },
      ...(franchiseManagementEnabled() ? [{ label: 'Franchise Control Centre', icon: Building2, path: '/landlord/franchises' }] : []),
      { label: 'Employer Partnerships', icon: Briefcase, path: '/landlord/employers' },
      { label: 'Global Partners', icon: Globe, path: '/landlord/global-partners' },
      { label: 'Partnership Readiness', icon: GraduationCap, path: '/landlord/education-partnerships' },
      { label: 'Application Support', icon: ClipboardList, path: '/landlord/application-support' },
      { label: 'Education Intelligence', icon: BarChart3, path: '/landlord/education-intelligence' },
      { label: 'Knowledge Library', icon: BookOpen, path: '/landlord/knowledge' },
      { label: 'Course Content Library', icon: BookOpen, path: '/landlord/course-content' },
      { label: 'Specification & rights reviews', icon: ClipboardCheck, path: '/landlord/specifications' },
      { label: 'Launch Readiness', icon: BarChart3, path: '/landlord/readiness' },
      { label: 'UniPathway Opportunity Fund', icon: Award, path: '/landlord/opportunity-fund' },
      { label: 'CIBTAC / CPD Accreditation', icon: Award, path: '/landlord/beauty-accreditation' },
      { label: 'Platform Users', icon: Users, path: '/landlord/users' },
      { label: 'Staff role and permission approvals', icon: Shield, path: '/landlord/staff-access' },
    ]},
    { title: 'Revenue', items: [
      { label: 'Finance', icon: CreditCard, path: '/landlord/finance' },
      { label: 'Subscriptions', icon: PieChart, path: '/landlord/subscriptions' },
    ]},
    { title: 'Operations', items: [
      { label: 'Compliance', icon: Shield, path: '/landlord/compliance' },
      { label: 'Onboarding', icon: UserPlus, path: '/landlord/onboarding' },
      { label: 'Audit Logs', icon: FileText, path: '/audit' },
      { label: 'Attendance corrections', icon: Calendar, path: '/landlord/attendance-corrections' },
      { label: 'Infrastructure', icon: Globe, path: '/landlord/infrastructure' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
      { label: 'Settings', icon: Settings, path: '/landlord/settings' },
    ]},
  ],
  centre_director: [
    { title: 'College', items: [
      { label: 'Placements', icon: Briefcase, path: '/director/placements' },
      { label: 'Guardian support', icon: MessageSquare, path: '/director/guardian-support' },
      { label: 'Dashboard', icon: LayoutDashboard, path: '/director' },
      ...(franchiseManagementEnabled() ? [{ label: 'My Franchise Centre', icon: Building2, path: '/director/franchise' }] : []),
      {label:'Classroom equipment',icon:Monitor,path:'/director/classroom-devices'},
      {label:'Classroom host',icon:Monitor,path:'/classroom/host'},
      { label: 'Classroom Studio', icon: Video, path: '/classroom/studio' },
      { label: 'Media operations', icon: Video, path: '/classroom/media' },
      { label: 'Managed AWS Labs', icon: Cloud, path: '/director/managed-labs' },
      { label: 'Cloud lab operations', icon: Cloud, path: '/director/cloud-lab-operations' },
      { label: 'Tech course lab permissions', icon: Shield, path: '/director/tech-lab-access' },
      { label: 'Run a live lab', icon: Monitor, path: '/labs/teach' },
      { label: 'Classroom screen', icon: Monitor, path: '/classroom-screen' },
      { label: 'Admissions', icon: UserPlus, path: '/director/admissions' },
      { label: 'Programmes', icon: BookOpen, path: '/director/programmes' },
      { label: 'Course reviews and fees', icon: ClipboardCheck, path: '/director/course-factory' },
      { label: 'Course Content Library', icon: BookOpen, path: '/director/course-content' },
      { label: 'Specification & rights reviews', icon: ClipboardCheck, path: '/director/specifications' },
      { label: 'Syllabuses & Board Readiness', icon: GraduationCap, path: '/director/syllabuses' },
      { label: 'Independent Marker Allocation', icon: ClipboardList, path: '/director/assessment-management' },
      { label: 'Grade Appeal Sign-off', icon: Shield, path: '/director/assessment-appeals' },
      { label: 'CIBTAC / CPD Accreditation', icon: Award, path: '/director/beauty-accreditation' },
      { label: 'IELTS Academy', icon: GraduationCap, path: '/director/ielts' },
      { label: 'CCTV live & playback', icon: Shield, path: '/security' },
      { label: 'Physical centre operations', icon: Shield, path: '/security/operations' },
      { label: 'Facilities & access cards', icon: Building2, path: '/security/facilities' },
      { label: 'Exam plans & approvals', icon: ClipboardCheck, path: '/director/exam-plans' },
      { label: 'Provisional exam rosters', icon: Users, path: '/director/exam-rosters' },
      { label: 'Sponsor funding', icon: Handshake, path: '/director/funding' },
      { label: 'Staff', icon: Users, path: '/director/staff' },
      { label: 'Tutor applications', icon: Users, path: '/office/recruitment' },
      { label: 'Recruitment evidence', icon: Shield, path: '/office/recruitment-evidence' },
      { label: 'Office & HR permissions', icon: Shield, path: '/director/staff-access' },
      { label: 'Students', icon: GraduationCap, path: '/director/students' },
      { label: 'Employer Partnerships', icon: Briefcase, path: '/director/employers' },
      { label: 'Public vacancy approval', icon: Briefcase, path: '/director/public-vacancies' },
    ]},
    { title: 'Operations', items: [
      { label: 'Quality', icon: FileCheck, path: '/director/quality' },
      { label: 'Attendance corrections', icon: Calendar, path: '/director/attendance-corrections' },
      { label: 'Compliance', icon: Shield, path: '/director/compliance' },
      { label: 'Finance', icon: CreditCard, path: '/director/finance' },
      { label: 'Calendar', icon: CalendarDays, path: '/calendar' },
      { label: 'Schedule', icon: Calendar, path: '/director/schedule' },
      { label: 'Tuition academy (Classes 9–12)', icon: GraduationCap, path: '/director/tuition-academy' },
      ...(tuitionReportsEnabled() ? [{ label: 'Tuition progress', icon: ClipboardCheck, path: '/director/tuition-progress' }] : []),
      { label: 'Lesson Plans', icon: BookOpen, path: '/lesson-plans' },
      { label: 'Leave', icon: Clock, path: '/leave' },
      { label: 'Transport', icon: Bus, path: '/transport' },
      { label: 'Health Records', icon: Heart, path: '/health' },
      { label: 'Academic operations review', icon: ClipboardCheck, path: '/ai-recommendations' },
      { label: 'AI Builder', icon: Brain, path: '/ai-course-builder' },
      { label: 'Predictive', icon: BarChart3, path: '/predictive-analytics' },
      { label: 'Documents', icon: FolderOpen, path: '/documents' },
      { label: 'Email Campaigns', icon: Megaphone, path: '/email-campaigns' },
      { label: 'Residential', icon: Building2, path: '/residential' },
      { label: 'Residential Planner', icon: Calendar, path: '/director/residential-planner' },
      { label: 'Agents', icon: Handshake, path: '/director/agents' },
      { label: 'Agent referral review', icon: UserPlus, path: '/director/agent-referrals' },
      { label: 'Agent governance', icon: Handshake, path: '/director/agent-governance' },
      { label: 'Agent commission review', icon: CreditCard, path: '/director/agent-commission-review' },
      { label: 'Global Partners', icon: Globe, path: '/director/global-partners' },
      { label: 'Partner Applications', icon: GraduationCap, path: '/director/education-partnerships' },
      { label: 'Workforce Projects', icon: Briefcase, path: '/director/workforce-projects' },
      { label: 'Application Support', icon: ClipboardList, path: '/director/application-support' },
      { label: 'Education Intelligence', icon: BarChart3, path: '/director/education-intelligence' },
      { label: 'Knowledge Library', icon: BookOpen, path: '/director/knowledge' },
      { label: 'Launch Readiness', icon: BarChart3, path: '/director/readiness' },
      { label: 'Opportunity Fund', icon: Award, path: '/director/opportunity-fund' },
      { label: 'Audit Logs', icon: FileText, path: '/audit' },
      { label: 'Report Cards', icon: FileText, path: '/lecturer/report-cards' },
      { label: 'Reports', icon: BarChart3, path: '/director/reports' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
      { label: 'Branding', icon: Palette, path: '/director/branding' },
      { label: 'Class resource release approvals', icon: Clock, path: '/director/class-release' },
       { label: 'Teams setup', icon: Video, path: '/director/microsoft-education' },
      { label: 'Page Builder', icon: Monitor, path: '/director/page-builder' },
      { label: 'Domains & Email', icon: Globe, path: '/director/domains' },
      { label: 'Settings', icon: Settings, path: '/director/settings' },
    ]},
  ],
  admissions_admin: [
    { items: [
      { label: 'Guardian support', icon: MessageSquare, path: '/admissions/guardian-support' },
      { label: 'Pipeline', icon: LayoutDashboard, path: '/admissions' },
      { label: 'Applications', icon: FolderOpen, path: '/admissions/applications' },
      { label: 'Agent referral review', icon: UserPlus, path: '/admissions/agent-referrals' },
      { label: 'Employer Partnerships', icon: Briefcase, path: '/admissions/employers' },
      { label: 'Documents', icon: FileText, path: '/admissions/documents' },
      { label: 'Eligibility', icon: UserCheck, path: '/admissions/eligibility' },
      { label: 'Enrolment, modules & dates', icon: Calendar, path: '/admissions/allocations' },
      { label: 'Global Partners', icon: Globe, path: '/admissions/global-partners' },
      { label: 'Partner Applications', icon: GraduationCap, path: '/admissions/education-partnerships' },
      { label: 'Workforce Projects', icon: Briefcase, path: '/admissions/workforce-projects' },
      { label: 'Application Support', icon: ClipboardList, path: '/admissions/application-support' },
      { label: 'Offers', icon: Award, path: '/admissions/offers' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Counselling', icon: MessageSquare, path: '/admissions/counselling' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
      { label: 'Reports', icon: BarChart3, path: '/admissions/reports' },
    ]},
  ],
  lecturer: [
    { items: [
      { label: 'Placements', icon: Briefcase, path: '/lecturer/placements' },
      { label: 'Guardian support', icon: MessageSquare, path: '/lecturer/guardian-support' },
      { label: 'Dashboard', icon: LayoutDashboard, path: '/lecturer' },
      {label:'Classroom host',icon:Monitor,path:'/classroom/host'},
      { label: 'Classroom Studio', icon: Video, path: '/classroom/studio' },
      { label: 'Media operations', icon: Video, path: '/classroom/media' },
      { label: 'Managed AWS Labs', icon: Cloud, path: '/lecturer/managed-labs' },
      { label: 'Teaching', icon: BookOpen, path: '/lecturer/teaching' },
      { label: 'Teams, labs & teaching readiness', icon: Shield, path: '/lecturer/delivery-readiness' },
       { label: 'Confirm class end & resource release', icon: Clock, path: '/lecturer/class-release' },
      { label: 'Tuition academy (Classes 9–12)', icon: GraduationCap, path: '/lecturer/tuition-academy' },
      { label: 'Tuition Learning Plans', icon: ClipboardCheck, path: '/lecturer/learning-plans' },
      { label: 'Coursework Briefs & Rubrics', icon: ClipboardCheck, path: '/lecturer/assessments' },
      { label: 'IELTS Academy', icon: GraduationCap, path: '/lecturer/ielts' },
      { label: 'Live Classroom', icon: Video, path: '/lecturer/classroom' },
    { label: 'Class Scheduler & Invites', icon: Calendar, path: '/lecturer/class-scheduler' },
    { label: 'Private Course Materials', icon: BookOpen, path: '/lecturer/materials' },
    { label: 'Course Content Library', icon: BookOpen, path: '/lecturer/course-content' },
    { label: 'Recorded Lesson Archive', icon: Video, path: '/lecturer/lesson-archive' },
    { label: 'Whiteboards', icon: FileText, path: '/lecturer/whiteboards' },
      { label: 'Run a live lab', icon: Monitor, path: '/labs/teach' },
      { label: 'Classroom screen', icon: Monitor, path: '/classroom-screen' },
      { label: 'Tech Lab', icon: Monitor, path: '/labs/tech' },
      { label: 'Language Lab', icon: GraduationCap, path: '/labs/language' },
      { label: 'Practical Labs & Cloud', icon: Cloud, path: '/lecturer/labs' },
      { label: 'Lesson Plans', icon: BookOpen, path: '/lesson-plans' },
      { label: 'AI Builder', icon: Brain, path: '/ai-course-builder' },
      { label: 'Quizzes', icon: ClipboardList, path: '/lecturer/quizzes' },
      { label: 'Forums', icon: BookOpen, path: '/lecturer/forums' },
      { label: 'Teaching Rubrics (not marking)', icon: ClipboardCheck, path: '/lecturer/gradebook' },

      { label: 'Report Cards', icon: FileText, path: '/lecturer/report-cards' },
      { label: 'Attendance', icon: Calendar, path: '/lecturer/attendance' },
      { label: 'Attendance corrections', icon: Calendar, path: '/lecturer/attendance-corrections' },
      { label: 'Calendar', icon: CalendarDays, path: '/calendar' },
      { label: 'Leave', icon: Clock, path: '/leave' },
      { label: 'Timeline', icon: Clock, path: '/lecturer/timeline' },
      { label: 'Students', icon: GraduationCap, path: '/lecturer/students' },
      { label: 'Onboarding', icon: UserCheck, path: '/onboarding/lecturer' },
      { label: 'Analytics', icon: BarChart3, path: '/lecturer/analytics' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  assessor: [
    { items: [
      { label: 'Independent Marking & Omniqora', icon: ClipboardList, path: '/assessor' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
    ]},
  ],
  awarding_body_eqa: [
    { items: [
      { label: 'Evidence Portal', icon: Shield, path: '/eqa' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
    ]},
  ],
  welfare_officer: [
    { items: [
      { label: 'Welfare & Health', icon: Heart, path: '/health' },
      { label: 'Counselling & wellbeing requests', icon: Heart, path: '/welfare/support' },
      { label: 'Residential', icon: Building2, path: '/residential' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  programme_leader: [
    { items: [
      { label: 'Placements', icon: Briefcase, path: '/programme/placements' },
      { label: 'Dashboard', icon: LayoutDashboard, path: '/programme' },
      {label:'Classroom host',icon:Monitor,path:'/classroom/host'},
      { label: 'Classroom Studio', icon: Video, path: '/classroom/studio' },
      { label: 'Media operations', icon: Video, path: '/classroom/media' },
      { label: 'Managed AWS Labs', icon: Cloud, path: '/programme/managed-labs' },
      { label: 'Run a live lab', icon: Monitor, path: '/labs/teach' },
      { label: 'Classroom screen', icon: Monitor, path: '/classroom-screen' },
      { label: 'Modules', icon: BookOpen, path: '/programme/modules' },
      { label: 'IELTS Academy', icon: GraduationCap, path: '/programme/ielts' },
       { label: 'Class resource release', icon: Clock, path: '/programme/class-release' },
      { label: 'Curriculum & Accreditation', icon: Award, path: '/programme/beauty-accreditation' },
      { label: 'Knowledge Library', icon: BookOpen, path: '/programme/knowledge' },
      { label: 'Course Content Library', icon: BookOpen, path: '/programme/course-content' },
      { label: 'Specification & rights reviews', icon: ClipboardCheck, path: '/programme/specifications' },
      { label: 'Lecturers', icon: Users, path: '/programme/lecturers' },
      { label: 'Students', icon: GraduationCap, path: '/programme/students' },
      { label: 'Marker Allocation & Brief Approval', icon: ClipboardList, path: '/programme/assessments' },
      { label: 'Appeal Rules & Allocation', icon: ClipboardCheck, path: '/programme/appeals' },
      { label: 'Syllabuses & Mock Exams', icon: GraduationCap, path: '/programme/syllabuses' },
      { label: 'Tuition academy (Classes 9–12)', icon: GraduationCap, path: '/programme/tuition-academy' },
      { label: 'Schedule', icon: Calendar, path: '/programme/schedule' },
      { label: 'Moderation', icon: FileCheck, path: '/programme/moderation' },
      { label: 'Analytics', icon: BarChart3, path: '/programme/analytics' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  iqa_officer: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/qa' },
      { label: 'Moderation', icon: FileCheck, path: '/qa/moderation' },
      { label: 'Independent Coursework IQA', icon: ClipboardCheck, path: '/qa/assessment-approval' },
      { label: 'Sampling', icon: ClipboardList, path: '/qa/sampling' },
      { label: 'Plagiarism', icon: AlertTriangle, path: '/qa/plagiarism' },
      { label: 'Malpractice', icon: Shield, path: '/qa/malpractice' },
      { label: 'Assigned Appeal Reviews', icon: ClipboardCheck, path: '/qa/appeals' },
      { label: 'Audit Trail', icon: FileText, path: '/qa/audit' },
      { label: 'EV Packs', icon: FolderOpen, path: '/qa/evidence' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  exams_officer: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/exams' },
      { label: 'Exam session plans', icon: ClipboardCheck, path: '/exams/session-plans' },
      { label: 'Candidates & provisional seats', icon: Users, path: '/exams/candidate-seating' },
      { label: 'Schedule', icon: Calendar, path: '/exams/schedule' },
       { label: 'IELTS Mocks', icon: GraduationCap, path: '/exams/ielts' },
      { label: 'Rooms', icon: Monitor, path: '/exams/rooms' },
      { label: 'Seating', icon: Users, path: '/exams/seating' },
      { label: 'Entry Log', icon: UserCheck, path: '/exams/entry' },
      { label: 'Incidents', icon: AlertTriangle, path: '/exams/incidents' },
      { label: 'Results', icon: BarChart3, path: '/exams/results' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  finance_officer: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/finance' },
      { label: 'Invoices', icon: FileText, path: '/finance/invoices' },
      { label: 'Sponsor funding', icon: Handshake, path: '/finance/funding' },
      { label: 'Payments', icon: CreditCard, path: '/finance/payments' },
      { label: 'Instalments', icon: Clock, path: '/finance/instalments' },
      { label: 'Commissions', icon: Handshake, path: '/finance/commissions' },
      { label: 'Agent fee attribution', icon: Handshake, path: '/finance/agent-referrals' },
      { label: 'Agent statements', icon: CreditCard, path: '/finance/agent-statements' },
      { label: 'Scholarships', icon: Award, path: '/finance/scholarships' },
      { label: 'Reports', icon: BarChart3, path: '/finance/reports' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  marketing_officer: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/marketing' },
      { label: 'Campaigns', icon: Megaphone, path: '/marketing/campaigns' },
      { label: 'Email Campaigns', icon: Mail, path: '/marketing/email-campaigns' },
      { label: 'Leads', icon: UserPlus, path: '/marketing/leads' },
      { label: 'Webinars', icon: Video, path: '/marketing/webinars' },
      { label: 'Analytics', icon: BarChart3, path: '/marketing/analytics' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  agent: [
    { items: [
      { label: 'Pipeline', icon: LayoutDashboard, path: '/agent' },
      { label: 'Leads', icon: UserPlus, path: '/agent/leads' },
      { label: 'Recruitment network', icon: Users, path: '/agent/network' },
      { label: 'Linked sub-agents', icon: Users, path: '/agent/subagents' },
      { label: 'Student referrals', icon: UserPlus, path: '/agent/referrals' },
      { label: 'Agent financials', icon: CreditCard, path: '/agent/financials' },
      { label: 'Commission statement', icon: CreditCard, path: '/agent/statement' },
      { label: 'Applications', icon: FolderOpen, path: '/agent/applications' },
      { label: 'Commissions', icon: CreditCard, path: '/agent/commissions' },
      { label: 'Onboarding', icon: Briefcase, path: '/agent/onboarding' },
      { label: 'Resources', icon: Library, path: '/agent/resources' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  student: [
    { title: 'Learning', items: [
      { label: 'Placements', icon: Briefcase, path: '/student/placements' },
      { label: 'Dashboard', icon: LayoutDashboard, path: '/student' },
      { label: 'Classroom Studio', icon: Video, path: '/classroom/studio' },
      { label: 'Managed AWS Labs', icon: Cloud, path: '/student/managed-labs' },
      { label: 'Courses', icon: BookOpen, path: '/student/courses' },
      { label: 'Tech Lab', icon: Monitor, path: '/labs/tech' },
      { label: 'Language Lab', icon: GraduationCap, path: '/labs/language' },
      { label: 'IELTS Preparation', icon: GraduationCap, path: '/student/ielts' },
      { label: 'Live Classroom', icon: Video, path: '/student/classroom' },
      { label: 'Lesson Archive', icon: Library, path: '/student/lesson-archive' },
    { label: 'Module Materials', icon: BookOpen, path: '/student/materials' },
      { label: 'Microsoft 365', icon: Mail, path: '/student/microsoft' },
      { label: 'My Labs & Self Study', icon: Cloud, path: '/student/labs' },
      { label: 'Family sharing', icon: Users, path: '/student/family-sharing' },
      { label: 'My Learning Plan', icon: ClipboardList, path: '/student/learning-plan' },
      { label: 'My Coursework & Resubmissions', icon: ClipboardList, path: '/student/assignments' },
      { label: 'Approved Results Only', icon: BarChart3, path: '/student/grades' },
      { label: 'My Grade Appeals', icon: Shield, path: '/student/appeals' },
      { label: 'Attendance', icon: Calendar, path: '/student/attendance' },
      { label: 'Calendar', icon: CalendarDays, path: '/calendar' },
      { label: 'Timeline', icon: Clock, path: '/student/timeline' },
      { label: 'Library', icon: Library, path: '/student/library' },
      { label: 'Source-backed study tools', icon: BookOpen, path: '/student/study-tools' },
      { label: 'Financial trading lab', icon: BookOpen, path: '/student/trading-lab' },
      { label: 'Quantity surveying lab', icon: BookOpen, path: '/student/quantity-surveying-lab' },
      { label: 'Quizzes', icon: ClipboardList, path: '/student/quizzes' },
      { label: 'Forums', icon: BookOpen, path: '/student/forums' },
      { label: 'Gradebook', icon: BarChart3, path: '/student/gradebook' },
      { label: 'Code Lab', icon: Monitor, path: '/coding' },

    ]},
    { title: 'Services', items: [
      { label: 'My Applications', icon: FileText, path: '/student/applications' },
      { label: 'Fees & Payments', icon: CreditCard, path: '/student/finance' },
      { label: 'Progression', icon: GraduationCap, path: '/student/progression' },
      { label: 'Knowledge Library', icon: BookOpen, path: '/student/knowledge' },
      { label: 'University Applications', icon: Globe, path: '/student/international-applications' },
      { label: 'Careers & Internships', icon: Briefcase, path: '/student/career' },
      { label: 'Jobs & Applications', icon: Briefcase, path: '/student/opportunities' },
      { label: 'Universities Abroad', icon: GraduationCap, path: '/student/global-progression' },
      { label: 'Health', icon: Heart, path: '/health' },
      { label: 'Mental health & counselling help', icon: Heart, path: '/student/wellbeing' },
      { label: 'Transport', icon: Bus, path: '/transport' },
      { label: 'Residential', icon: Building2, path: '/residential' },
      { label: 'Onboarding', icon: UserCheck, path: '/onboarding' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  university_partner: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/partner' },
      { label: 'Referrals', icon: Users, path: '/partner/referrals' },
      { label: 'Applications', icon: FolderOpen, path: '/partner/applications' },
      { label: 'Offers', icon: Award, path: '/partner/offers' },
      { label: 'Commissions', icon: CreditCard, path: '/partner/commissions' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  employer_partner: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/employer' },
      { label: 'Job Posts', icon: Briefcase, path: '/employer/jobs' },
      { label: 'Candidates', icon: Users, path: '/employer/candidates' },
      { label: 'Internships', icon: GraduationCap, path: '/employer/internships' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/messaging' },
    ]},
  ],
  parent_guardian: [
    { items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/parent' },
      { label: 'Attendance', icon: Calendar, path: '/parent/attendance' },
      { label: 'Schedule', icon: CalendarDays, path: '/parent/schedule' },
      { label: 'Shared Learning', icon: BarChart3, path: '/parent/learning' },
      { label: 'Progress', icon: BarChart3, path: '/parent/progress' },
      { label: 'Activity Log', icon: Activity, path: '/my-activity' },
      { label: 'Communications', icon: Mail, path: '/communications' },
      { label: 'Messages', icon: MessageSquare, path: '/parent/messages' },
    ]},
  ],
};

const dailyPaths: Partial<Record<UserRole, string[]>> = {
  student: ['/student', '/student/courses', '/student/classroom', '/student/assignments', '/student/grades'],
  lecturer: ['/lecturer', '/lecturer/teaching', '/lecturer/classroom', '/lecturer/attendance', '/lecturer/assessments'],
  centre_director: ['/director', '/director/admissions', '/director/students', '/director/schedule', '/director/finance'],
  superadmin: ['/landlord', '/landlord/centres', '/landlord/users', '/landlord/readiness', '/landlord/finance'],
  iqa_officer: ['/qa', '/qa/assessment-approval', '/qa/appeals', '/qa/moderation'],
  assessor: ['/assessor'],
};
const conciseLabels: Record<string, string> = {
  'Dashboard': 'Overview', 'My Coursework & Resubmissions': 'Assignments', 'Approved Results Only': 'Results',
  'My Grade Appeals': 'Appeals', 'Class Scheduler & Invites': 'Schedule', 'Private Course Materials': 'Materials',
  'Recorded Lesson Archive': 'Recordings', 'Coursework Briefs & Rubrics': 'Assignment briefs',
  'Teaching Rubrics (not marking)': 'Teaching rubrics', 'Managed AWS Labs': 'Managed labs',
};
/** Task-first grouping is presentation-only. Every role-authorised destination stays in
 * NAV_CONFIG and in the local workspace search; no permissions are granted here.
 * Unknown/new paths appear under Other services until deliberately classified.
 */
const TASK_GROUPS: Partial<Record<UserRole, ReadonlyArray<{title:string;paths:readonly string[]}>>> = {
  centre_director: [
    {title:'Admissions & learners',paths:[
      '/director/guardian-support','/director/programmes','/director/students',
      '/director/agents','/director/application-support','/director/ielts',
      '/director/syllabuses','/director/opportunity-fund',
    ]},
    {title:'Teaching & quality',paths:[
      '/classroom/studio',
      '/director/course-content','/director/tuition-academy','/director/tuition-progress','/director/specifications','/director/assessment-management',
      '/director/assessment-appeals','/director/quality','/director/attendance-corrections',
      '/director/class-release','/director/exam-plans','/director/exam-rosters',
      '/director/beauty-accreditation','/lesson-plans','/ai-recommendations',
    ]},
    {title:'Staff & centre operations',paths:[
      '/director/staff','/director/staff-access','/director/compliance',
      '/calendar','/leave','/transport','/health','/residential',
      '/director/residential-planner','/security','/security/operations',
      '/director/reports','/audit',
    ]},
    {title:'Partners & funding',paths:[
      '/director/placements','/director/employers','/director/education-partnerships',
      '/director/global-partners','/director/education-intelligence',
      '/director/funding','/director/finance',
    ]},
    {title:'Systems & communications',paths:[
      '/labs/teach','/classroom-screen','/director/managed-labs','/director/cloud-lab-operations','/director/tech-lab-access','/director/microsoft-education',
      '/director/knowledge','/ai-course-builder','/predictive-analytics',
      '/documents','/email-campaigns','/director/domains','/director/page-builder',
      '/director/branding','/director/settings','/communications','/messaging',
    ]},
  ],
  student: [
    {title:'Learn',paths:[
      '/classroom/studio',
      '/labs/tech','/labs/language',
      '/student/classroom','/student/lesson-archive','/student/materials','/student/library','/student/study-tools','/student/trading-lab','/student/quantity-surveying-lab',
      '/student/quizzes','/student/forums','/student/ielts','/student/labs',
      '/student/managed-labs','/student/microsoft','/student/knowledge','/coding',
    ]},
    {title:'Assessments',paths:['/student/appeals','/student/gradebook']},
    {title:'Progress',paths:[
      '/student/learning-plan','/student/attendance','/calendar','/student/timeline',
      '/student/progression','/student/family-sharing',
    ]},
    {title:'Support',paths:[
      '/student/finance','/student/applications','/student/wellbeing','/health',
      '/student/career','/student/placements','/student/opportunities',
      '/student/global-progression','/student/international-applications',
      '/transport','/residential','/onboarding','/my-activity','/communications','/messaging',
    ]},
  ],
  lecturer: [
    {title:'Plan & teach',paths:[
      '/classroom/studio',
      '/labs/teach','/classroom-screen','/labs/tech','/labs/language',
      '/lecturer/class-scheduler','/lecturer/delivery-readiness','/lecturer/class-release',
      '/lecturer/tuition-academy','/lecturer/learning-plans','/lecturer/materials','/lecturer/course-content',
      '/lecturer/lesson-archive','/lecturer/whiteboards','/lecturer/labs',
      '/lecturer/managed-labs','/lecturer/ielts','/lecturer/quizzes','/lecturer/forums',
      '/lesson-plans','/calendar',
    ]},
    {title:'Assess & feedback',paths:[
      '/lecturer/marking','/lecturer/gradebook','/lecturer/report-cards',
      '/lecturer/attendance-corrections','/lecturer/assessment-appeals',
    ]},
    {title:'Students & communication',paths:[
      '/lecturer/students','/lecturer/guardian-support','/lecturer/placements',
      '/lecturer/analytics','/communications','/messaging','/my-activity',
      '/onboarding/lecturer',
    ]},
  ],
};

function groupedSpecialistSections(role:UserRole,items:NavItem[]):NavSection[]|null{
  const groups=TASK_GROUPS[role];
  if(!groups)return null;
  const remaining=new Map(items.map(item=>[item.path,item]));
  const result:NavSection[]=groups.map(group=>{
    const ordered:NavItem[]=[];
    for(const path of group.paths){
      const item=remaining.get(path);
      if(item){ordered.push(item);remaining.delete(path);}
    }
    return {title:group.title,items:ordered};
  }).filter(section=>section.items.length>0);
  if(remaining.size)result.push({title:'Other services',items:[...remaining.values()]});
  return result;
}

export function getNavigationSections(role: UserRole, search = ''): NavSection[] {
  const original = NAV_CONFIG[role] || [];
  const items = original.flatMap(s => s.items).map(item => ({ ...item, label: conciseLabels[item.label] || item.label }));
  if (search.trim()) return [{ title: 'Search results', items: items.filter(i => matchesLocalSearch(`${i.label} ${i.path.replace(/[^a-z0-9]+/gi,' ')}`,search)) }];
  const paths = dailyPaths[role] || [ROLE_HOME[role], ...items.filter(i=>i.path!==ROLE_HOME[role]).slice(0,4).map(i=>i.path)];
  const everyday=paths.flatMap(path=>items.filter(i=>i.path===path)).map(item=>({...item,label:role==='student'&&item.path==='/student'?'Today':item.label}));
  const focused:NavSection={title:role==='student'?'Today':'Everyday',items:[...everyday,{label:'My workspace',icon:FolderOpen,path:'/workspace'}]};
  const additional=items.filter(item=>!paths.includes(item.path));
  const grouped=groupedSpecialistSections(role,additional);
  if(grouped)return [focused,...grouped];
  return [focused,...original.map(section=>({
    title:section.title||'Specialist tools',
    items:section.items.filter(i=>!paths.includes(i.path)).map(i=>({...i,label:conciseLabels[i.label]||i.label})),
  })).filter(section=>section.items.length)];
}

export { NAV_CONFIG };

export default function DashboardSidebar({collapsed: collapsedProp, onCollapsedChange}: {collapsed?:boolean;onCollapsedChange?:(value:boolean)=>void} = {}) {
  const { user, setRole, logout } = useAuth();
  const access=useSubjects();
  const [localCollapsed, setLocalCollapsed] = useState(false);
  const collapsed=collapsedProp??localCollapsed;
  const setCollapsed=(value:boolean)=>{setLocalCollapsed(value);onCollapsedChange?.(value);};
  const [navSearch, setNavSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Same-URL role switches (e.g. /office shared by secretary and HR) must not
  // preserve a previous role's search, open drawer or keyboard focus.
  useEffect(() => {
    setMobileOpen(false); setNavSearch('');
  }, [location.key, user?.id, user?.tenantId, user?.role, user?.roles?.join(',')]);

  useLayoutEffect(() => {
    const panel=drawerRef.current;
    if (!mobileOpen||!panel) return;
    const trigger=triggerRef.current;
    const overflow=document.body.style.overflow;
    const background: Array<{node:HTMLElement;inert:boolean}>=[];
    // The native dialog lives outside the application root. Its top layer
    // handles modality even if a workspace dropdown is still tearing down.
    // Explicit inert attributes also cover application-wide mobile tabs.
    panel.showModal();
    for(const node of Array.from(document.body.children)){
      if(node===panel||!(node instanceof HTMLElement)||node.tagName==='SCRIPT'||node.tagName==='STYLE')continue;
      background.push({node,inert:node.inert});node.inert=true;
    }
    document.body.style.overflow='hidden';
    document.documentElement.dataset.workspaceDrawer='open';
    const controls=()=>Array.from(panel.querySelectorAll<HTMLElement>('a[href],button,input,select,summary,[tabindex]:not([tabindex="-1"])'))
      .filter(el=>el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible'&&!el.hasAttribute('disabled')&&el.tabIndex>=0&&!el.closest('[inert]'));
    const focusEntry=()=>closeRef.current?.focus({preventScroll:true});
    focusEntry();
    const frame=requestAnimationFrame(()=>{if(!panel.contains(document.activeElement)||document.activeElement===panel)focusEntry();});
    const onKey=(event:KeyboardEvent)=>{
      if(event.key!=='Tab')return;
      const items=controls(),first=items[0],last=items[items.length-1];
      if(!first||!last){event.preventDefault();return;}
      if(!panel.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first).focus();}
      else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    panel.addEventListener('keydown',onKey);
    return ()=>{
      cancelAnimationFrame(frame);
      panel.removeEventListener('keydown',onKey);
      background.forEach(({node,inert})=>{node.inert=inert});
      if(panel.open)panel.close();
      document.body.style.overflow=overflow;
      delete document.documentElement.dataset.workspaceDrawer;
      if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
    };
  },[mobileOpen]);

  // A tablet rotation or enlarged desktop window must release the drawer's
  // scroll lock and focus trap as soon as the persistent sidebar is visible.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) setMobileOpen(false); };
    closeOnDesktop();
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  // Only a predominantly horizontal left swipe on the drawer closes it.
  // Vertical list scrolling and gestures outside the panel stay unaffected.
  useEffect(()=>{
    const panel=drawerRef.current;if(!mobileOpen||!panel)return;
    let start:{x:number;y:number}|null=null;
    const touchStart=(e:TouchEvent)=>{start=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null};
    const touchEnd=(e:TouchEvent)=>{if(!start)return;const t=e.changedTouches[0],dx=start.x-t.clientX,dy=Math.abs(start.y-t.clientY);start=null;if(dx>72&&dx>dy*1.5)setMobileOpen(false)};
    const cancel=()=>{start=null};
    panel.addEventListener('touchstart',touchStart,{passive:true});panel.addEventListener('touchend',touchEnd,{passive:true});panel.addEventListener('touchcancel',cancel,{passive:true});
    return()=>{panel.removeEventListener('touchstart',touchStart);panel.removeEventListener('touchend',touchEnd);panel.removeEventListener('touchcancel',cancel)};
  },[mobileOpen]);

  const sections = user && Array.isArray(user.roles) && user.roles.includes(user.role) ? getNavigationSections(user.role, navSearch).map(section=>({...section,items:section.items.filter(item=>labVisible(item.path,access.allowed,user.role))})).filter(section=>section.items.length) : [];
  const navRef = useMenuPosition(JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles]), mobileOpen, collapsed, navSearch, sections.map(s=>[s.title,s.items.length].join(':')).join('|'));
  if (!user || !Array.isArray(user.roles) || !user.roles.includes(user.role)) return null;

  const isLandlord = user.role === 'superadmin';

  const sidebarContent = (
    <>
      {/* Brand */}
      <div className={`flex min-h-16 items-center gap-2 py-2 border-b border-sidebar-border ${collapsed?'justify-center px-1':'px-3'}`}>
        <div className={collapsed?'shrink-0':'min-w-0 flex-1 space-y-1'}>
          <Link to={ROLE_HOME[user.role]} aria-label="UniPathway dashboard home" className="flex min-w-0 items-center rounded-lg bg-white p-1.5 focus-visible:ring-2 focus-visible:ring-sidebar-ring">
            <BrandLogo compact={collapsed} className={collapsed?'size-8':'h-9 max-w-full'}/>
          </Link>
          {!collapsed&&<p className="min-w-0 break-words px-1 text-xs leading-tight text-sidebar-foreground/80 font-medium">{isLandlord?'Platform Owner':ROLE_LABELS[user.role]}</p>}
        </div>
        {/* Mobile close */}
        <button
          ref={closeRef} type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-sidebar-accent text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav */}
      <nav ref={navRef} aria-label="Workspace navigation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 px-2.5">
        {!collapsed && <input type="search" ref={searchRef} maxLength={120} aria-label="Find a page" aria-describedby="sidebar-search-count" placeholder="Find a page…" value={navSearch} onChange={e => setNavSearch(e.target.value)} className="mb-3 w-full rounded-lg border border-sidebar-border bg-sidebar-accent px-3 py-2 text-sm text-sidebar-foreground" />}
        <p id="sidebar-search-count" role="status" className={navSearch.trim()?'mb-2 px-3 text-xs text-sidebar-foreground/90':'sr-only'}>{navSearch.trim()? `${sections.reduce((count,section)=>count+section.items.length,0)} matching pages`:'Search your authorised workspace pages by keyword.'}</p>
        {navSearch && <button type="button" onClick={() => { setNavSearch(''); searchRef.current?.focus(); }} className="mb-2 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-sidebar-foreground underline underline-offset-4 hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring">Clear page search</button>}
        {navSearch && !sections.some(s => s.items.length) && <p className="px-3 text-sm">No matching pages. Try another name.</p>}
        {sections.map((section, si) => (
          <details data-group={section.title || String(si)} key={`${user.role}-${si}-${navSearch}`} open={collapsed || si === 0 || !!navSearch || section.items.some(i => i.path === location.pathname)} className={si > 0 ? (collapsed ? 'mt-2 border-t border-sidebar-border pt-2' : 'mt-5') : ''}>
            {(

              <summary className={collapsed ? "sr-only" : "min-h-11 cursor-pointer rounded-lg px-3 py-3 text-xs font-semibold text-sidebar-foreground/90 hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"}>
                {section.title || 'Navigation'}
              </summary>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={workspacePath(item.path,location.search)}
                  end
                  title={item.label}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-2 px-2 py-1.5 rounded-xl text-sm font-medium transition-default ${
                      isActive
                        ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-sm'
                        : 'text-sidebar-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent'
                    } ${collapsed ? 'justify-center' : ''}`
                  }
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10"><item.icon aria-hidden="true" className="size-[18px]" /></span>
                  {!collapsed && <span className="min-w-0 break-words leading-snug">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </details>
        ))}
      </nav>

      {/* Multi-role members may only switch between current, verified roles. */}
      {!collapsed && (user.roles?.length || 0)>1 && (
        <div className="px-3 py-3 border-t border-sidebar-border">
          <label htmlFor="unipathway-active-role" className="block px-1 mb-2 text-xs font-semibold text-sidebar-foreground">
            Active workspace role
          </label>
          <select
            id="unipathway-active-role"
            value={user.role}
            onChange={event=>{
              const next=event.target.value as UserRole;
              if(!user.roles.includes(next))return;
              setRole(next);
              setMobileOpen(false);
              navigate(ROLE_HOME[next],{replace:true});
            }}
            className="w-full min-h-11 rounded-lg border border-sidebar-border bg-sidebar-accent px-3 py-2 text-sm text-sidebar-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring"
          >
            {user.roles.map(role=><option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
          <p className="mt-2 text-xs text-sidebar-foreground/90">Only roles assigned to your account appear here. Switching changes your active workspace, not your database permissions.</p>
        </div>
      )}

      {/* Footer */}
      <div className="px-2 py-2 border-t border-sidebar-border flex items-center gap-2">
        <button
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          onClick={() => setCollapsed(!collapsed)}
          aria-expanded={!collapsed}
          className="hidden lg:inline-flex min-h-11 min-w-11 items-center justify-center p-2 rounded-lg hover:bg-sidebar-accent transition-default text-sidebar-foreground/50"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        {!collapsed && (
          <button
            onClick={()=>void logout().catch(error=>toast.error(error instanceof Error?error.message:'Sign-out failed. Please retry.'))}
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-default ml-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        )}
      </div>
    </>
  );


  return (
    <>
      {/* Mobile hamburger button */}
      <button
        ref={triggerRef} type="button"
        aria-label="Open navigation"
        aria-expanded={mobileOpen}
        aria-controls="unipathway-dashboard-nav"
        onClick={() => { setCollapsed(false); setMobileOpen(true); }}
        className="lg:hidden fixed top-[calc(12px+env(safe-area-inset-top,0px))] left-[max(12px,env(safe-area-inset-left))] z-50 inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-[8px] rounded-lg bg-card/90 backdrop-blur-sm shadow-surface-md border border-border/50 hover:bg-card transition-default"
      >
        <Menu className="size-[20px] text-foreground" />
      </button>

      {mobileOpen ? createPortal(
        <dialog id="unipathway-dashboard-nav" ref={drawerRef} aria-label="Dashboard navigation" aria-modal="true"
          onCancel={event=>{event.preventDefault();setMobileOpen(false);}}
          onClick={event=>{if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)setMobileOpen(false);}}
          className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(21rem,calc(100vw-1rem))] max-w-none overflow-hidden border-0 bg-sidebar p-0 text-sidebar-foreground shadow-2xl backdrop:bg-foreground/50 backdrop:backdrop-blur-sm">
          <div className="flex h-full min-h-0 flex-col pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            {sidebarContent}
          </div>
        </dialog>,document.body
      ) : (
        <aside id="unipathway-dashboard-nav" aria-label="Dashboard navigation"
          className={`fixed left-0 top-0 hidden h-dvh flex-col bg-sidebar text-sidebar-foreground lg:z-50 lg:flex pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] transition-[width] duration-300 ease-in-out motion-reduce:transition-none ${collapsed?'w-16':'w-60'}`}>
          {sidebarContent}
        </aside>
      )}
    </>
  );
}
