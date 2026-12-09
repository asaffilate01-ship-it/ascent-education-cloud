import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import QSPracticeWorkbook from '@/components/construction/QSPracticeWorkbook';

export default function StudentQSLab(){
 const {user,loading}=useAuth();
 if(loading)return <DashboardLayout title="Quantity surveying lab"><p role="status">Checking learner access…</p></DashboardLayout>;
 if(!user?.id||!user.tenantId||user.role!=='student'||!user.roles?.includes('student'))return <DashboardLayout title="Quantity surveying lab"><p role="alert">Verified student access is required.</p></DashboardLayout>;
 return <DashboardLayout title="Quantity surveying lab" subtitle="Independent construction cost and commercial skills practice"><div className="min-w-0 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><Button asChild variant="outline"><Link to="/student/courses">Back to my courses</Link></Button><Button asChild variant="outline"><Link to="/quantity-surveying">Browse academy courses</Link></Button></div><QSPracticeWorkbook key={JSON.stringify([user.id,user.tenantId,user.role])}/></div></DashboardLayout>;
}
