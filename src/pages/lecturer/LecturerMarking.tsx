import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';

// Retired direct-grade prototype. Only current independent marking/review
// workflows may access submissions or release academic decisions.
export default function LecturerMarking(){
 const {user}=useAuth();const verified=!!user?.tenantId&&activeRoleVerified(user);
 const to=verified&&user.role==='lecturer'?'/lecturer/assessments':verified&&user.role==='assessor'?'/assessor/queue':null;
 return <DashboardLayout title="Assessment workflow" subtitle="Use reviewed coursework and independent marking">
  <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-semibold">Legacy direct grading retired</h2>
   <p className="text-sm text-muted-foreground">This page does not load learner submissions, fabricate attachment links or write marks. Lecturers prepare assessment briefs; allocated assessors record independent marks through the approved workflow.</p>
   {to?<Button asChild className="min-h-11"><Link to={to}>{user?.role==='assessor'?'Open independent marking queue':'Open assessment briefs'}</Link></Button>:<p role="status">A verified active lecturer or assessor role and assigned centre are required.</p>}
  </section>
 </DashboardLayout>;
}
