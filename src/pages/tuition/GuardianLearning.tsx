import {Link,useSearchParams} from 'react-router-dom';
import {formatPakistanAcademicDate} from '@/lib/assessment/courseworkQueue';
import ParentNavigation from '@/components/guardian/ParentNavigation';
import {useCallback,useEffect,useState} from 'react';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import TuitionReports from '@/components/tuition/TuitionReports';
import {learningLabels} from '@/lib/tuitionLearning';
import {tuitionReportsEnabled} from '@/lib/tuitionReports';
type Summary={link_id?:string;id:string;student_name:string;module_title:string;goal:string;skills:Array<{skill:string;baseline:string;outcome:string|null;reviewed_at:string|null}>};
export default function GuardianLearning(){const {user,loading}=useAuth();const [params]=useSearchParams();const learner=params.get("learner");if(loading||!user)return <p role="status">Checking your account…</p>;return <Workspace learner={learner} key={JSON.stringify([learner,user?.id,user?.tenantId,user?.role,user?.roles,loading])}/>;}
function Workspace({learner}:{learner:string|null}){const [rows,setRows]=useState<Summary[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
 const reload=useCallback(()=>{setRows([]);setLoading(true);setError('');setRefresh(v=>v+1);},[]);
 useEffect(()=>{
  let generation=0;
  let timer:ReturnType<typeof setTimeout>;
  function clear(){
   generation++;
   clearTimeout(timer);
   setRows([]);setError('');setLoading(true);
  }
  async function check(){
   clear();
   if(document.visibilityState!=='visible')return;
   const request=generation;
   try{
    const result=await db.rpc('get_unipathway_guardian_learning');
    if(request!==generation)return;
    if(result.error||!Array.isArray(result.data))throw Error();
    setRows(result.data);
   }catch{
    if(request===generation)setError('Shared learning progress could not be verified. Please retry.');
   }finally{
    if(request===generation){setLoading(false);timer=setTimeout(check,60000);}
   }
  }
  const restore=(event:PageTransitionEvent)=>{if(event.persisted)void check()};
  document.addEventListener('visibilitychange',check);
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',restore);
  void check();
  return ()=>{
   generation++;clearTimeout(timer);
   document.removeEventListener('visibilitychange',check);
   window.removeEventListener('pagehide',clear);
   window.removeEventListener('pageshow',restore);
  };
 },[refresh,learner]);
 const visible=[...new Map(rows.filter(p=>learner===null||(!!learner&&p.link_id===learner)).map(p=>[p.id,p])).values()];
 return <DashboardLayout showShortcuts={false} title="Shared learning progress" subtitle="Tutor-reviewed practice shared by your linked learner"><div className="text-sm"><ParentNavigation/><p className="mb-4 text-sm">Each learning plan needs the learner's separate permission and a verified guardian link. Practice progress is not an official grade.</p><Button variant="outline" disabled={loading} onClick={reload}>Refresh shared progress</Button>{loading&&<p role="status">Checking sharing permissions…</p>}{error&&<p role="alert">{error}</p>}{!loading&&!error&&!visible.length&&<div className="mt-4 rounded-xl border bg-card p-4"><p>No learning plans are currently shared with you.</p>{learner!==null&&<><p className="mt-2 text-sm text-muted-foreground">No shared plan could be verified for the requested learner. Check the selected learner and their sharing permission.</p><Link className="mt-3 inline-flex min-h-11 items-center font-semibold underline" to="/parent">Choose a linked learner</Link></>}</div>}{!loading&&!error&&visible.map(p=><section key={`${p.id}:${p.link_id||''}`} className="my-4 rounded-xl border p-5"><h2 className="font-bold">{p.student_name} · {p.module_title}</h2><p className="my-3 whitespace-pre-wrap">{p.goal}</p><ul className="space-y-3">{p.skills.map((s,i)=><li key={i}><strong>{s.skill}</strong><p className="text-sm">Starting point: {learningLabels[s.baseline]} · Last reviewed: {s.outcome?learningLabels[s.outcome]:'Not reviewed yet'}</p>{s.reviewed_at&&<p className="text-xs">{formatPakistanAcademicDate(s.reviewed_at)}</p>}</li>)}</ul>{tuitionReportsEnabled()&&<TuitionReports plan={p.id} view="guardian"/>}</section>)}</div></DashboardLayout>;
}
