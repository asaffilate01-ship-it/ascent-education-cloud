import {useSubjects} from '@/components/labs/SubjectDesk';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {activeClassroomCentre,activeClassroomTeacher} from '@/lib/classroomScope';
import {Headphones,Code2} from 'lucide-react';
type Kind='tech'|'language';
type Lab={id:string;kind:Kind;title:string;status:'live'|'ended';locked:boolean;code:string|null};
type Snapshot={can_manage:boolean;can_open:boolean;allocation:'in_class'|'remote'|null;rows:Lab[]};
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function validate(value:unknown,teacher:boolean):Snapshot{
 const s=value as Snapshot;
 if(!s||typeof s.can_manage!=='boolean'||typeof s.can_open!=='boolean'||s.can_manage&&!teacher||s.can_open&&!s.can_manage||!Array.isArray(s.rows)||s.rows.length>2||new Set(s.rows.map(r=>r.kind)).size!==s.rows.length||s.rows.some(r=>!r||!uuid.test(r.id)||!['tech','language'].includes(r.kind)||typeof r.title!=='string'||!['live','ended'].includes(r.status)||typeof r.locked!=='boolean'||(r.code!==null&&!/^[A-Z0-9]{6}$/.test(r.code)))||(!s.can_manage&&!['in_class','remote'].includes(s.allocation||'')))throw Error('Invalid lesson lab projection');
 return s;
}
export default function LessonLabs({sessionId,title}:{sessionId:string;title:string}){
 const {user}=useAuth(),centre=activeClassroomCentre(user),teacher=activeClassroomTeacher(user);
 return centre?<Panel key={JSON.stringify([sessionId,user?.id,centre,user?.role,user?.roles])} sessionId={sessionId} title={title} teacher={teacher}/>:null;
}
function Panel({sessionId,title,teacher}:{sessionId:string;title:string;teacher:boolean}){
 const access=useSubjects();
 const [data,setData]=useState<Snapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const mounted=useRef(true),lock=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function run(kind?:Kind){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');setData(null);
  try{
   let expected:string|null=null;
   if(kind){
    const r=await db.rpc('open_uni_lesson_lab',{p_lesson:sessionId,p_kind:kind,p_title:(title+' · '+(kind==='tech'?'Technology lab':'Language lab')).slice(0,140)});
    if(r.error||typeof r.data!=='string'||!uuid.test(r.data))throw Error('Unconfirmed lab creation');
    expected=r.data;
   }
   const r=await db.rpc('get_uni_lesson_labs',{p_lesson:sessionId});
   if(r.error)throw Error('Labs unavailable');
   const next=validate(r.data,teacher);
   if(expected&&!next.rows.some(row=>row.id===expected&&row.kind===kind))throw Error('Unconfirmed lab association');
   if(mounted.current){setData(next);if(expected)setNotice('Lesson lab confirmed. Open its instructor console.');}
  }catch{if(mounted.current)setError('Lesson labs could not be verified. Refresh before retrying; check centre access and database activation.');}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 return <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3" aria-labelledby="lesson-labs-heading">
  <div className="flex flex-wrap justify-between gap-2"><div><h2 id="lesson-labs-heading" className="font-semibold">Connected lesson labs</h2><p className="text-sm text-muted-foreground">Technology and language practice linked to this class invitation.</p></div><Button variant="outline" disabled={busy} onClick={()=>void run()}>{busy?'Checking…':'Check lesson labs'}</Button></div>
  {error&&<p role="alert" className="text-sm">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
  {data&&!access.allowed.length&&<p role="status">No verified lab assignment for this role. Check with your centre director.</p>}
  {data&&<div className="grid gap-3 sm:grid-cols-2">{access.allowed.map(kind=>{const lab=data.rows.find(r=>r.kind===kind),Icon=kind==='tech'?Code2:Headphones;
   return <article key={kind} className="rounded-lg border p-3 space-y-2"><h3 className="flex items-center gap-2 font-medium"><Icon aria-hidden="true" className="size-4"/>{kind==='tech'?'Technology lab':'Language lab'}</h3>
    {lab?<><p className="text-sm break-words">{lab.title} · {lab.status}{lab.locked?' · joining closed':''}</p>
     {data.can_manage?<Button asChild variant="outline"><Link to={'/labs/teach/'+lab.id}>Open instructor console</Link></Button>:lab.code&&lab.status==='live'?<Button asChild><Link to={'/labs/'+kind+'?'+new URLSearchParams({code:lab.code,location:data.allocation||'remote'})}>Open invited lab</Link></Button>:<p className="text-sm text-muted-foreground">No active joining window. You can practise independently.</p>}</>:
     data.can_manage?<Button disabled={busy||!data.can_open} onClick={()=>void run(kind)}>Open {kind==='tech'?'technology':'language'} lab</Button>:<p className="text-sm">Your tutor has not opened this lab.</p>}
    {!data.can_manage&&<Link className="block min-h-10 py-2 text-sm underline" to={'/labs/'+kind}>Independent practice</Link>}
   </article>;})}</div>}
  <p className="text-xs text-muted-foreground">Joining uses your verified centre account and current invitation. Lab presence is not an attendance mark. Opening a lab does not provision AWS or other external provider resources.</p>
 </section>;
}
