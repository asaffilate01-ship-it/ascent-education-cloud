import {Link,useLocation} from 'react-router-dom';
import {ArrowRight,Video,Monitor,Headphones,PenTool} from 'lucide-react';
import {useAuth,ROLE_HOME} from '@/contexts/AuthContext';
import {studioRole} from '@/lib/classroomStudio';
export default function ClassroomDashboardEntry(){
 const {user}=useAuth(),{pathname}=useLocation();
 const role=studioRole(user);
 if(!user?.id||!role||pathname!==ROLE_HOME[role]||(!user.tenantId&&role!=='superadmin'))return null;
 const student=role==='student';
 return <section aria-labelledby="classroom-dashboard-entry" className="mt-5 mb-5 rounded-2xl border border-primary/20 bg-card p-4 sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div className="flex min-w-0 gap-3"><div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Video aria-hidden="true" className="size-5"/></div><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-primary">{student?'Learning experience':'Teaching operations'}</p><h2 id="classroom-dashboard-entry" className="mt-1 text-lg font-bold">{student?'My learning studio':'Smart Classroom Studio'}</h2><p className="mt-1 text-sm text-muted-foreground">{student?'Find your next class, lab practice, attendance and released lessons.':'Manage online, hybrid and in-class delivery, interactive boards, labs and recordings.'}</p></div></div>
   <Link to="/classroom/studio" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring">Open classroom studio <ArrowRight aria-hidden="true" className="size-4"/></Link>
  </div>
  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 text-xs font-medium text-muted-foreground">
   <span className="flex items-center gap-2 rounded-lg border p-2"><Video aria-hidden="true" className="size-4 shrink-0"/>Teams classes</span>
   <span className="flex items-center gap-2 rounded-lg border p-2"><Headphones aria-hidden="true" className="size-4 shrink-0"/>Virtual labs</span>
   <span className="flex items-center gap-2 rounded-lg border p-2">{student?<Monitor aria-hidden="true" className="size-4 shrink-0"/>:<PenTool aria-hidden="true" className="size-4 shrink-0"/>}{student?'Lesson resources':'Smart boards'}</span>
  </div>
 </section>;
}
