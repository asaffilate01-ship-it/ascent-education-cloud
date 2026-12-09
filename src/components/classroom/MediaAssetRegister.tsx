import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {MEDIA_SESSION_COLUMNS,MEDIA_ARTIFACT_COLUMNS,MEDIA_JOB_COLUMNS,verifyMediaSessions,verifyMediaRegister,type MediaScope,type MediaSession,type MediaArtifact,type MediaJob} from '@/lib/mediaRegister';
type Snapshot={sessions:MediaSession[];artifacts:MediaArtifact[];jobs:MediaJob[];moreSessions:boolean;moreArtifacts:boolean};
export default function MediaAssetRegister(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||(user.role!=='lecturer'&&user.role!=='centre_director'))return null;
 return <Register key={JSON.stringify([user.id,user.tenantId,user.role])} scope={{tenant:user.tenantId,actor:user.id,role:user.role}}/>;
}
function Register({scope}:{scope:MediaScope}){
 const [data,setData]=useState<Snapshot|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const active=useRef(false),generation=useRef(0),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;};},[]);
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);setData(null);setError('');const token=++generation.current;
  const current=()=>active.current&&token===generation.current;
  try{
   let request=db.from('live_class_sessions').select(MEDIA_SESSION_COLUMNS).eq('tenant_id',scope.tenant);
   if(scope.role==='lecturer')request=request.eq('organiser_user_id',scope.actor);
   const result=await request.order('starts_at',{ascending:false}).order('id').limit(51);
   if(!current())return;if(result.error)throw Error();
   const all=verifyMediaSessions(result.data,scope),sessions=all.slice(0,50),ids=sessions.map(s=>s.id);
   if(!ids.length){setData({sessions:[],artifacts:[],jobs:[],moreSessions:false,moreArtifacts:false});return;}
   const [a,j]=await Promise.all([
    db.from('live_class_artifacts').select(MEDIA_ARTIFACT_COLUMNS).eq('tenant_id',scope.tenant).in('session_id',ids).order('created_at',{ascending:false}).order('id').limit(101),
    db.from('unipathway_recording_jobs').select(MEDIA_JOB_COLUMNS).in('session_id',ids).limit(51)
   ]);
   if(!current())return;if(a.error||j.error)throw Error();
   const verified=verifyMediaRegister(a.data,j.data,sessions,scope);
   setData({sessions,artifacts:verified.artifacts.slice(0,100),jobs:verified.jobs,moreSessions:all.length>50,moreArtifacts:verified.artifacts.length>100});
  }catch{if(current())setError('Media register could not be verified. No partial or previous-centre records are displayed.');}
  finally{lock.current=false;if(current())setBusy(false);}
 }
 const items=(data?.artifacts||[]).filter(a=>(filter==='all'||a.publication_status===filter)&&[a.artifact_type,data?.sessions.find(s=>s.id===a.session_id)?.title||''].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const jobs=data?.jobs||[];
 return <section aria-labelledby="media-register-title" className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="media-register-title" className="text-lg font-semibold">Teaching media asset register</h2><p className="mt-2 text-sm text-muted-foreground">Recorded metadata for {scope.role==='lecturer'?'sessions you organise':'your assigned centre'}. Use existing protected archive and release controls for actual media access. No file links or private provider metadata are retrieved here.</p></div><Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking register…':'Refresh media register'}</Button></div>
  {error&&<p role="alert" className="rounded-lg border p-3 text-sm text-destructive">{error}</p>}
  {data&&<><dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Sessions in sample',data.sessions.length],['Assets in sample',data.artifacts.length],['Draft / approved',data.artifacts.filter(a=>a.publication_status==='draft'||a.publication_status==='approved').length],['Failed job records',jobs.filter(j=>j.status==='failed').length]].map(([label,value])=><div className="rounded-lg border p-3" key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold text-lg tabular-nums">{value}</dd></div>)}</dl>
  {(data.moreSessions||data.moreArtifacts)&&<p className="rounded-lg border p-3 text-sm">Bounded view: latest 50 visible sessions and up to 100 artifacts. Further records are not included in these totals.</p>}
  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Find teaching media<Input type="search" value={query} maxLength={120} className="mt-1 min-h-11" onChange={e=>setQuery(e.target.value)} placeholder="Session or asset type"/></label><label className="block text-sm font-medium">Publication status<select value={filter} onChange={e=>setFilter(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All statuses</option>{['draft','approved','published','withdrawn'].map(s=><option key={s}>{s}</option>)}</select></label></div>
  <p role="status" className="text-sm text-muted-foreground">{items.length} matching artifact records. Publication labels are recorded status, not playable-file or provider health verification.</p>
  {!items.length&&<p className="rounded-lg border p-3 text-sm">No matching media assets in the current sample.</p>}
  <div className="grid gap-3 md:grid-cols-2">{items.map(a=><article key={a.id} className="rounded-lg border p-3 min-w-0 break-words"><h3 className="font-semibold">{data.sessions.find(s=>s.id===a.session_id)?.title}</h3><p className="mt-1 text-sm capitalize">{a.artifact_type.replace(/_/g,' ')} · {a.publication_status}</p><p className="mt-2 text-xs text-muted-foreground">Recorded {new Date(a.created_at).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</p>{a.available_at&&<p className="text-xs text-muted-foreground">Availability record {new Date(a.available_at).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</p>}</article>)}</div>
  <details className="rounded-lg border p-3"><summary className="cursor-pointer min-h-11 font-semibold">Recording transfer records ({jobs.length})</summary>{!jobs.length&&<p className="text-sm">No transfer jobs in this sample.</p>}<div className="divide-y">{jobs.map(j=><div key={j.session_id} className="py-2 text-sm"><p className="font-medium break-words">{data.sessions.find(s=>s.id===j.session_id)?.title}</p><p className="text-xs capitalize text-muted-foreground">{j.status}{j.result_count!==null?' · '+j.result_count+' recorded results':''}</p></div>)}</div></details>
  </>}
  <Button asChild variant="outline"><Link to={scope.role==='lecturer'?'/lecturer/lesson-archive':'/director/class-release'}>{scope.role==='lecturer'?'Open private lesson archive':'Open release approval workspace'}</Link></Button>
 </section>;
}
