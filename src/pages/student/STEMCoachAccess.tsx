import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {useSupabaseQuery} from '@/hooks/useSupabaseQuery';
import STEMCoachLearningAccess from '@/components/student/STEMCoachLearningAccess';
export default function STEMCoachAccess(){
 const {user}=useAuth();
 const verified=!!user?.id&&!!user.tenantId&&user.role==='student'&&user.roles?.includes('student');
 const query=useSupabaseQuery('student_enrolments',{enabled:verified,select:'id,tenant_id,student_id,status',filters:[{column:'tenant_id',operator:'eq',value:user?.tenantId||''},{column:'student_id',operator:'eq',value:user?.id||''},{column:'status',operator:'eq',value:'active'}]});
 const valid=query.data.every(row=>row.tenant_id===user?.tenantId&&row.student_id===user?.id&&row.status==='active');
 return <DashboardLayout title="STEMCoach" subtitle="Optional school-level practice and revision">
  <div className="mx-auto max-w-4xl space-y-4">
   <Button variant="outline" asChild><Link to="/student">Back to Today</Link></Button>
   {!verified?<p role="alert">A verified student role and assigned centre are required.</p>:query.loading?<p role="status">Checking your current enrolments…</p>:query.error||!valid?<div className="rounded-xl border p-4 space-y-3"><p role="alert">Your current enrolments could not be verified. No STEMCoach connection has been requested.</p><Button variant="outline" onClick={()=>void query.refetch()}>Retry enrolments</Button></div>:<STEMCoachLearningAccess enrolled={query.data.length>0}/>}
  </div>
 </DashboardLayout>;
}
