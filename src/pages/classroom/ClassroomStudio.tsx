import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Archive,BookOpen,Calendar,ClipboardCheck,Code2,Headphones,Monitor,PenTool,ShieldCheck,Users,Video} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {classJoinState,pakistanClassTime} from '@/lib/classroomExperience';
import {studioRole,studioActions,deliveryLabels,verifyStudioSessions,studioVisibleSessions,studioClassPath,type StudioRole,type StudioSession,type DeliveryMode} from '@/lib/classroomStudio';
const icons={video:Video,calendar:Calendar,monitor:Monitor,pen:PenTool,headphones:Headphones,code:Code2,archive:Archive,book:BookOpen,check:ClipboardCheck,shield:ShieldCheck,users:Users};
const columns='id,tenant_id,title,module_id,starts_at,ends_at,delivery_mode,room_name,status';
export default function ClassroomStudio(){
 const {user}=useAuth(),role=studioRole(user);
 if(!role||!user?.id)return <DashboardLayout title="Classroom studio"><p role="alert">A verified learning or teaching role is required.</p></DashboardLayout>;
 return <Studio key={JSON.stringify([user.id,user.tenantId,role,user.roles])} role={role} centre={user.tenantId||null}/>;
}
function Studio({role,centre}:{role:StudioRole;centre:string|null}){
 const [rows,setRows]=useState<StudioSession[]>([]),[loading,setLoading]=useState(!!centre),[error,setError]=useState(false),[refresh,setRefresh]=useState(0),[now,setNow]=useState(Date.now()),[mode,setMode]=useState<DeliveryMode|'all'>('all');
 const student=role==='student';
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t);},[]);
 useEffect(()=>{
  let active=true;
  setRows([]);setError(false);setLoading(!!centre);
  if(!centre)return()=>{active=false;};
  const start=Date.now(),end=new Date(start+14*86400000).toISOString();
  void (async()=>{
   try{
    const r=await db.from('live_class_sessions').select(columns).eq('tenant_id',centre).in('status',['scheduled','live'])
     .gte('ends_at',new Date(start-30*60000).toISOString()).lte('starts_at',end).order('starts_at',{ascending:true}).order('id').limit(101);
    if(r.error)throw Error('Class snapshot unavailable');
    const verified=verifyStudioSessions(r.data,centre);
    if(active)setRows(verified);
   }catch{if(active)setError(true);}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;};
 },[centre,refresh]);
 const current=studioVisibleSessions(rows.slice(0,100),'all',now),visible=studioVisibleSessions(rows.slice(0,100),mode,now),actions=studioActions(role,!!centre);
 return <DashboardLayout title={student?'My learning studio':'Smart Classroom Studio'} subtitle={student?'Your invited lessons, practice tools and approved resources':'One workspace for lesson delivery, classroom tools and academic follow-up'} showShortcuts={false}>
 <div className="space-y-6">
  <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="studio-next">
   <div className="bg-primary/5 p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Classroom operations · Pakistan time</p><h2 id="studio-next" className="mt-1 text-xl font-bold">Your upcoming lessons</h2><p className="mt-2 text-sm text-muted-foreground">Authorised classes for the next 14 days. A scheduled lesson does not establish live provider readiness or attendance.</p></div>{centre&&<Button variant="outline" disabled={loading} onClick={()=>setRefresh(n=>n+1)}>Refresh lessons</Button>}</div>
   </div>
   {!centre?<div className="p-4 sm:p-6"><p role="status" className="text-sm">No verified centre is selected. Centre-specific lessons are not shown. {role==='superadmin'?'Review centre configuration using the platform tools below.':'Contact your administrator to confirm your centre assignment.'}</p></div>:<div className="p-4 sm:p-6 space-y-4">
    {loading?<p role="status">Checking your class access…</p>:error?<div role="alert" className="rounded-xl border border-destructive/50 p-4"><p>Class data could not be verified. Tools remain available; refresh or contact your centre.</p><Button className="mt-3" variant="outline" onClick={()=>setRefresh(n=>n+1)}>Retry lessons</Button></div>:<>
     <div className="grid gap-2 grid-cols-2 sm:grid-cols-4" aria-label="Upcoming class counts">
      {[['All',current.length],...Object.entries(deliveryLabels).map(([key,label])=>[label,current.filter(s=>s.delivery_mode===key).length])].map(([label,count])=><div key={label} className="rounded-xl border bg-background p-3 min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{count}</p></div>)}
     </div>
     {rows.length>100&&<p className="text-xs text-muted-foreground">Showing up to 100 earliest authorised classes; use the full classroom list for more.</p>}
     <fieldset className="flex flex-wrap gap-2"><legend className="mb-2 text-sm font-medium">Delivery mode</legend>{(['all','online','hybrid','in_class'] as const).map(m=><Button key={m} type="button" size="sm" variant={mode===m?'default':'outline'} aria-pressed={mode===m} className="min-h-10" onClick={()=>setMode(m)}>{m==='all'?'All modes':deliveryLabels[m]}</Button>)}</fieldset>
     {!visible.length?<p className="rounded-lg border p-4 text-sm text-muted-foreground">No authorised upcoming lessons match this view. {!student&&mode==='all'&&<Link className="ml-2 font-semibold underline" to="/lecturer/class-scheduler">Schedule a lesson</Link>}</p>:<div className="grid gap-3 xl:grid-cols-2">
      {visible.slice(0,6).map(s=><article key={s.id} className="min-w-0 rounded-xl border p-4 bg-background"><div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{deliveryLabels[s.delivery_mode]}</span><span className="text-xs text-muted-foreground">{classJoinState(s,now)==='open'?'Lesson access window':'Scheduled'}</span></div><h3 className="mt-3 font-semibold break-words">{s.title}</h3><p className="mt-1 text-sm text-muted-foreground">{pakistanClassTime(s.starts_at)} PKT{s.room_name?' · '+s.room_name:''}</p>
       <div className="mt-3 flex flex-wrap gap-2"><Button asChild><Link to={studioClassPath(role,s)}>{student?'View my class':'Open class'} <ArrowRight aria-hidden="true" className="ml-1 size-4"/></Link></Button><Button variant="outline" asChild><Link to={'/classroom/teaching/'+encodeURIComponent(s.id)}>{student?'Lesson resources':'Teaching desk'}</Link></Button></div>
      </article>)}
     </div>}
     {visible.length>6&&<p className="text-xs text-muted-foreground">Showing the next six matching lessons.</p>}
    </>}
    <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-sm underline" to={student?'/student/classroom':'/lecturer/classroom'}>All classes and past lessons <ArrowRight aria-hidden="true" className="size-4"/></Link>
   </div>}
  </section>
  {!student&&<section className="rounded-xl border bg-card p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold"><Video aria-hidden="true" className="size-5 text-primary"/>Media operations</h2><p className="mt-1 text-sm text-muted-foreground">Prepare classroom equipment, recording permissions and approved publication.</p></div><Button asChild variant="outline"><Link to="/classroom/media">Open media operations <ArrowRight aria-hidden="true" className="ml-2 size-4"/></Link></Button></div></section>}
  <section aria-labelledby="studio-tools"><h2 id="studio-tools" className="text-lg font-bold">Connected tools</h2><p className="mt-1 text-sm text-muted-foreground">Open the existing service in your current role. Each service checks its own access and readiness.</p>
   <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {actions.map(a=>{const Icon=icons[a.icon];return <Link key={a.to} to={a.to} className="group flex min-w-0 gap-3 rounded-xl border bg-card p-4 hover:border-primary/50 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true"/></div><div className="flex-1 min-w-0"><h3 className="font-semibold text-sm break-words">{a.label}</h3><p className="mt-1 text-sm text-muted-foreground break-words">{a.description}</p></div><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground"/></Link>;})}
   </div>
  </section>
 </div>
 </DashboardLayout>;
}
