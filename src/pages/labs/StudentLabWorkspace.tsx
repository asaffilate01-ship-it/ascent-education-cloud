import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';

// Retired unscoped lab prototype. Current routes retain enrolment and provider gates.
export default function StudentLabWorkspace(){
 const {user}=useAuth();const allowed=!!user?.tenantId&&activeRoleVerified(user)&&user.role==='student';
 return <DashboardLayout title="Practical lab access" subtitle="Use your assigned practical learning workspace">
  <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-semibold">Use the current lab service</h2>
   <p className="text-sm text-muted-foreground">This legacy page does not query lab sessions or provision environments. The current practical and managed lab routes check your enrolment and provider entitlement.</p>
   {allowed?<div className="flex flex-wrap gap-2"><Button asChild className="min-h-11"><Link to="/student/labs">Open course practical labs</Link></Button><Button variant="outline" asChild className="min-h-11"><Link to="/student/managed-labs">Managed lab access</Link></Button><Button variant="outline" asChild className="min-h-11"><Link to="/student/support">Contact student support</Link></Button></div>:<p role="status">An active verified student role and assigned centre are required.</p>}
  </section>
 </DashboardLayout>;
}
