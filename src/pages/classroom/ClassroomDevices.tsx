import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';
import ClassroomDevicesPanel from '@/components/classroom/ClassroomDevicesPanel';
export default function ClassroomDevices(){
 const {user}=useAuth();
 return <DashboardLayout title="Classroom equipment" subtitle="Centre asset inventory, maintenance and recorded readiness">
 {user?.id&&user.tenantId&&user.role==='centre_director'&&activeRoleVerified(user)?<ClassroomDevicesPanel key={JSON.stringify([user.id,user.tenantId,user.roles])} tenant={user.tenantId}/>:<p role="alert">Verified centre director and centre assignment required.</p>}
 </DashboardLayout>;
}
