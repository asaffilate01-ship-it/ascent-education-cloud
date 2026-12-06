import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {activeClassroomCentre,activeClassroomTeacher} from '@/lib/classroomScope';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {deliveryLabels,studioClassPath,type StudioRole} from '@/lib/classroomStudio';
import {readIeltsAgenda,ieltsClassState,type IeltsAgendaSession} from '@/lib/ieltsLessonExperience';

export default function IELTSClassAgenda(){
 const {user}=useAuth(),centre=activeClassroomCentre(user);
 if(!centre||!user)return null;
 return <Agenda key={JSON.stringify([user.id,centre,user.role,user.roles])} centre={centre} role={user.role as StudioRole} teacher={activeClassroomTeacher(user)}/>;
}
function Agenda({centre,role,teacher}:{centre:string;role:StudioRole;teacher:boolean}){
 const [rows,setRows]=useState<IeltsAgendaSession[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{
  let current=true;setRows([]);setLoading(true);setError(false);
  const now=Date.now(),from=new Date(now).toISOString(),until=new Date(now+14*86400000).toISOString();
  void(async()=>{
   try{
    // Same invitation and module RLS as Classroom Studio. A title filter is discovery,
    // never authorisation or proof of a booking.
    const response=await db.from('live_class_sessions').select('id,tenant_id,module_id,title,starts_at,ends_at,delivery_mode,room_name,status,teams_sync_status')
     .eq('tenant_id',centre).ilike('title','%IELTS%').in('status',['scheduled','live']).gte('ends_at',from).lte('starts_at',until).order('starts_at').order('id').limit(101);
    if(response.error)throw Error('Class query failed');
    const verified=readIeltsAgenda(response.data,centre);
    if(current)setRows(verified);
   }catch{if(current)setError(true);}finally{if(current)setLoading(false);}
  })();
  return()=>{current=false;};
 },[centre,refresh]);
 return <section id="ielts-class-agenda" className="rounded-xl border bg-card p-4 sm:p-5 space-y-4 scroll-mt-24" aria-labelledby="ielts-agenda-heading">
  <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 id="ielts-agenda-heading" className="text-lg font-semibold">{teacher?'IELTS teaching timetable':'Your upcoming IELTS classes'}</h3><p className="mt-1 text-sm text-muted-foreground">Authorised lessons with IELTS in their title, over the next 14 days. Pakistan time. Bookings and provider delivery are not inferred.</p></div><Button variant="outline" disabled={loading} onClick={()=>setRefresh(n=>n+1)}>Refresh IELTS classes</Button></div>
  {loading?<p role="status">Checking class access…</p>:error?<div role="alert" className="rounded-lg border p-3 text-sm">The IELTS timetable could not be verified. Refresh or open your full classroom list.</div>:rows.length===0?<p className="rounded-lg border p-3 text-sm">No authorised upcoming IELTS-labelled lessons were returned. {teacher?'Use the scheduler and include IELTS in the class title.':'Ask your centre about your next class or use independent practice below.'}</p>:<>
   <div className="grid gap-3 lg:grid-cols-2">{rows.slice(0,6).map(s=><article key={s.id} className="min-w-0 rounded-lg border p-3 space-y-2"><p className="text-xs font-semibold text-primary">{deliveryLabels[s.delivery_mode]}</p><h4 className="font-semibold break-words">{s.title}</h4><p className="text-sm">{pakistanClassTime(s.starts_at)} PKT{s.room_name?' · '+s.room_name:''}</p><p className="text-xs text-muted-foreground">{ieltsClassState(s)}. Check the classroom for your individual access.</p><Button asChild variant="outline" className="min-h-11 w-full sm:w-auto"><Link to={studioClassPath(role,s)}>{teacher?'Open class':'View my class'}</Link></Button></article>)}</div>
   {rows.length>6&&<p className="text-xs text-muted-foreground">Showing the next six of the returned IELTS lessons. {rows.length>100?'The snapshot is limited to 100 classes. ':''}Open all classes for more.</p>}
  </>}
  <div className="flex flex-wrap gap-2"><Button asChild><Link to={teacher?'/lecturer/class-scheduler':'/student/classroom'}>{teacher?'Schedule IELTS lesson':'All my classes'}</Link></Button><Button asChild variant="outline"><Link to="/classroom/studio">Classroom Studio</Link></Button></div>
 </section>;
}
