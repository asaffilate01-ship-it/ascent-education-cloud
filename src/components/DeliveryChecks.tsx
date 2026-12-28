import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';

const checks=[
 ['Draft courses','course_catalogue','approval_status','draft','/director/course-factory'],
 ['Pending checks','production_readiness_checks','status','pending','/director/readiness'],
 ['Teaching proposals','uni_teaching_review_queue','','','/director/schedule'],
 ['Active modules without a lecturer','modules','status','active','/director/allocations'],
 ['Published lessons','unipathway_lessons','status','published','/director/course-content'],
 ['Active enrolments','student_enrolments','status','active','/director/students'],
] as const;

export default function DeliveryChecks(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||user.role!=='centre_director'||!user.roles.includes('centre_director'))return null;
 return <CentreCounts tenant={user.tenantId} key={JSON.stringify([user.id,user.tenantId])}/>;
}
function CentreCounts({tenant}:{tenant:string}){
 const [attempt,reload]=useState(0);
 const [values,set]=useState<(number|null)[]>();
 useEffect(()=>{
  if(!attempt)return;
  const controller=new AbortController();
  let current=true;
  const timeout=setTimeout(()=>controller.abort(),15000);
  void Promise.all(checks.map(async ([,table,column,value])=>{
   try{
    let query=db.from(table).select('tenant_id',{head:true,count:'exact'}).eq('tenant_id',tenant);
    if(column)query=query.eq(column,value);
    if(table==='modules')query=query.is('lecturer_id',null);
    const result=await query.abortSignal(controller.signal);
    return !result.error&&Number.isSafeInteger(result.count)&&result.count>=0?Number(result.count):null;
   }catch{return null;}
  })).then(counts=>{clearTimeout(timeout);if(current)set(counts);});
  return ()=>{current=false;clearTimeout(timeout);controller.abort();};
 },[attempt,tenant]);
 const loading=!!attempt&&!values;
 return <section className="surface-card mb-6 space-y-3 p-4" aria-label="Teaching and admissions checks">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <h2 className="text-lg font-bold">Centre delivery</h2>
   <Button variant="outline" className="min-h-11" disabled={loading} onClick={()=>{set(undefined);reload(n=>n+1);}}>{attempt?'Refresh delivery checks':'Check delivery records'}</Button>
  </div>
  {loading&&<p role="status">Checking records visible to your centre account…</p>}
  {values&&<>
   <p className="text-sm text-muted-foreground">Visible records only. A zero may reflect restricted visibility. Confirm teaching approval and each booking separately.</p>
   {values.includes(null)&&<p role="alert">Some counts are unavailable. Check centre access and refresh.</p>}
   <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{checks.map(([label,,,,path],i)=>
    <Link className="flex min-h-14 items-center justify-between gap-2 rounded-xl border p-3 hover:bg-secondary" key={path} to={path}>
     <span className="text-sm font-medium">{label}</span><strong className="text-primary">{values[i]??'Unavailable'}</strong>
    </Link>)}</div>
  </>}
 </section>;
}
