import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {useScheduledLectures} from '@/hooks/useScheduledLectures';
import {pakistanTeachingDate,savedTeachingWeek} from '@/lib/teachingPlan';

type AssignedModule={id:string;title:string;code:string|null};

export default function TodayTeachingPlan({modules}:{modules:AssignedModule[]}){
 const {user}=useAuth();
 const {myLectures,loading,error,refetch}=useScheduledLectures();
 const [clock,setClock]=useState(()=>Date.now());
 const [offset,setOffset]=useState(0),[dayChoice,setDayChoice]=useState('');
 useEffect(()=>{const timer=window.setInterval(()=>setClock(Date.now()),60000);return()=>window.clearInterval(timer);},[]);
 const allowed=new Map(modules.map(module=>[module.id,module]));
 const authorised=!!user?.id&&!!user.tenantId&&user.role==='lecturer'&&user.roles?.includes('lecturer');
 const candidateSlots=authorised?myLectures.filter(slot=>slot.tenant_id===user.tenantId&&slot.lecturer_id===user.id&&allowed.has(slot.module_id)):[];
 const date=pakistanTeachingDate(new Date(clock));
 let week:ReturnType<typeof savedTeachingWeek<typeof candidateSlots[number]>>=[];
 let invalid=false;
 try{if(authorised&&!loading&&!error)week=savedTeachingWeek(candidateSlots,new Date(clock),offset);}catch{invalid=true;}
 const chosen=week.find(d=>d.date===dayChoice)||week.find(d=>d.date===date)||week[0];
 const today=chosen?.slots||[];
 return <section aria-labelledby="today-plan-title" className="mb-6 rounded-xl border bg-card p-4 sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><h2 id="today-plan-title" className="text-lg font-semibold">Today's saved weekly plan · Pakistan time</h2>
    <p className="mt-1 text-sm text-muted-foreground">{date} · These are potential teaching-plan slots, not confirmed class invitations or Teams meetings.</p>
   </div>
   <Button variant="outline" size="sm" asChild><Link to="/lecturer/teaching">Full teaching timetable</Link></Button>
  </div>
  {!authorised?<p role="alert" className="mt-4 text-sm">Active lecturer and centre access are required.</p>
   :loading?<p role="status" className="mt-4 text-sm">Verifying assigned teaching-plan slots…</p>
   :error||invalid?<div className="mt-4 space-y-2"><p role="alert" className="text-sm">Teaching-plan data could not be verified. No slots are displayed.</p><Button size="sm" variant="outline" onClick={()=>void refetch()}>Retry plan</Button></div>
   :<>
   <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-sm">Week of {week[0]?.date}</h3><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" className="min-h-11" disabled={offset===-4} onClick={()=>{setOffset(v=>v-1);setDayChoice('');}}>Previous week</Button><Button type="button" variant="outline" className="min-h-11" onClick={()=>{setOffset(0);setDayChoice('');}}>This week</Button><Button type="button" variant="outline" className="min-h-11" disabled={offset===4} onClick={()=>{setOffset(v=>v+1);setDayChoice('');}}>Next week</Button></div></div>
   <div role="group" aria-label="Teaching plan days" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">{week.map(d=><button type="button" key={d.date} aria-pressed={chosen?.date===d.date} onClick={()=>setDayChoice(d.date)} className={`min-h-14 min-w-0 rounded-lg border p-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${chosen?.date===d.date?'border-primary bg-primary/5':'bg-background hover:bg-accent'}`}><span className="block font-semibold">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][d.day-1]} {d.date.slice(-2)}</span><span className="block text-xs text-muted-foreground">{d.slots.length} planned</span></button>)}</div>
   <p role="status" className="mt-3 text-xs text-muted-foreground">{week.reduce((n,d)=>n+d.slots.length,0)} potential slots · {week.reduce((n,d)=>n+d.hours,0).toFixed(1)} planned hours this week. Recurrence and actual delivery must be confirmed; these are not taught hours or payroll evidence.</p>
   <h3 className="mt-4 text-sm font-semibold">Selected day · {chosen?.date}</h3>
   {!today.length?<p className="mt-2 text-sm text-muted-foreground">{modules.length?(chosen?.date===date?'No saved weekly-plan slots match today in Pakistan. Check the full timetable for future plans.':'No saved weekly-plan slots match this day. Check the full timetable.'): 'No authorised teaching modules are currently assigned.'}</p>
   :<ol className="mt-4 space-y-3">{today.slice(0,5).map(slot=>{
     const module=allowed.get(slot.module_id)!;
     return <li key={slot.id} className="rounded-lg border bg-secondary/20 p-3">
      <div className="flex flex-wrap justify-between gap-2">
       <div><p className="text-sm font-semibold tabular-nums">{slot.start_time.slice(0,5)}–{slot.end_time.slice(0,5)} PKT</p>
        <p className="mt-1 break-words font-medium">{module.title}</p>
        <p className="text-xs text-muted-foreground">{module.code||'Module'} · {slot.room||'Room unconfirmed'} · {slot.recurrence||'Recurrence unverified'}</p>
       </div>
       <div className="flex flex-wrap items-start gap-2"><Link className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:bg-accent" to={'/lecturer/module?'+new URLSearchParams({module:module.id})}>Module</Link>
        <Link className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:bg-accent" to={'/lecturer/lessons?'+new URLSearchParams({module:module.id})}>Prepare lesson</Link>
        <Link className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:bg-accent" to={'/lecturer/classroom?'+new URLSearchParams({module:module.id})}>Check classes</Link>
        <Link className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:bg-accent" to={'/lecturer/materials?'+new URLSearchParams({module:module.id})}>Materials</Link>
       </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Plan effective {slot.effective_from} to {slot.effective_until||'open-ended'}. Verify actual session, learners and invitations before teaching.</p>
     </li>;
    })}{today.length>5&&<li className="text-sm text-muted-foreground">Showing five of {today.length} plan slots. Open the full timetable for the rest.</li>}</ol>}</>}
 </section>;
}
