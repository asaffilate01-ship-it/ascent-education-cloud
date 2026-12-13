import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';

// Retired local prototype. No fictitious participants, media, recording or
// screen-sharing states. Actual delivery uses the existing guarded classroom.
export default function VirtualClassroom(){
 const {user}=useAuth();const verified=!!user&&activeRoleVerified(user);
 const to=verified&&user.role==='student'?'/student/classroom':verified&&user.role==='lecturer'?'/lecturer/classroom':null;
 return <DashboardLayout title="Classroom access" subtitle="Use the current authorised teaching and learning workspace">
  <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-semibold">Legacy classroom preview retired</h2>
   <p className="text-sm text-muted-foreground">This page does not start a meeting, request camera or microphone access, show participants, or record attendance. Use your assigned classroom; actual meeting delivery requires verified provider access.</p>
   {to?<Button asChild className="min-h-11"><Link to={to}>Open my classroom</Link></Button>:<p role="status">A verified active student or lecturer role is required to open the corresponding classroom.</p>}
  </section>
 </DashboardLayout>;
}
