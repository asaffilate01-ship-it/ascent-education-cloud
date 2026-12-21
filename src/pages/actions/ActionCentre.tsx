import {Link} from 'react-router-dom';
import {ArrowUpRight} from 'lucide-react';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StaffTaskBoard from '@/components/StaffTaskBoard';
import WorkspaceActions from '@/components/WorkspaceActions';
import {activeRoleVerified} from '@/lib/roleMembership';
import {caseRoles} from '@/lib/caseRoles';

// Use the same authorised queues as the workspace. Opening a link never
// completes a task or grants permission to the destination.
export default function ActionCentre(){
  const {user}=useAuth();
  const verified=!!user?.id&&activeRoleVerified(user);
  const links=[['Notifications','/notifications'],['All services','/workspace']];
  if(verified&&user.tenantId){
    if(caseRoles.includes(user.role))links.unshift(['Assigned case tasks','/case-files?view=tasks']);
    if(user.role==='student')links.unshift(['Coursework','/student/assignments'],['Study deadlines','/student/study-tools']);
    if(user.role==='parent_guardian')links.unshift(['Shared schedule','/parent/schedule']);
    if(user.role==='admissions_admin'||user.role==='centre_director')links.unshift(['Family requests','/admissions/trial-requests']);
    if(user.role==='hr_officer')links.unshift(['Tutor applications','/office/recruitment']);
  }
  return <DashboardLayout title="My Action Centre" subtitle="Review follow-ups and open the original record to take action." showShortcuts={false}>
    {verified?<div className="space-y-5" key={JSON.stringify([user.id,user.tenantId,user.role])}>
      <nav aria-label="Task destinations" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {links.map(([label,to])=><Link key={to} to={to} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm font-semibold hover:bg-muted">
          {label}<ArrowUpRight aria-hidden className="size-4 shrink-0"/>
        </Link>)}
      </nav>
      <WorkspaceActions/>
      <StaffTaskBoard/>
    </div>:<p role="alert">Choose a verified workspace role to see your tasks.</p>}
  </DashboardLayout>;
}
