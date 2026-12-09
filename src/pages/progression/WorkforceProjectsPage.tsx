import {Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import WorkforceProjectRegister from '@/components/progression/WorkforceProjectRegister';
import {Button} from '@/components/ui/button';
export default function WorkforceProjectsPage(){
 const {user,loading}=useAuth();
 const allowed=!loading&&!!user?.id&&!!user.tenantId&&user.roles?.includes(user.role)&&(user.role==='centre_director'||user.role==='admissions_admin');
 return <DashboardLayout title="Workforce projects" subtitle="Institutional project pipeline, planning evidence and review">
 {loading?<p role="status">Checking assigned centre access…</p>:!allowed||!user?.tenantId||(user.role!=='centre_director'&&user.role!=='admissions_admin')?<p role="alert">Verified centre director or admissions membership required.</p>:<div className="min-w-0 space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><Button asChild variant="outline"><Link to={user.role==='centre_director'?'/director/education-partnerships':'/admissions/education-partnerships'}>Back to education partnerships</Link></Button><p className="text-xs text-muted-foreground">{user.role==='centre_director'?'Centre review workspace':'Read-only admissions workspace'}</p></div>
 <WorkforceProjectRegister key={JSON.stringify([user.id,user.tenantId,user.role])} scope={{tenant:user.tenantId,actor:user.id,role:user.role}}/>
 </div>}
 </DashboardLayout>;
}
