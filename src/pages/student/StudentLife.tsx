import {db} from '@/lib/db';
import {pagedRows} from '@/lib/pagedRows';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import {useEffect,useState} from 'react';
import {Trophy,Users,MapPin,CalendarDays} from 'lucide-react';
import {Button} from '@/components/ui/button';

type RecordRef={id:string;tenant_id:string};
type Activity=RecordRef & {name:string;description:string|null};
type Hub=RecordRef & {city:string;activity_id:string};
type Competition=RecordRef & {title:string;scope:string;competition_stage:string;starts_at:string|null;
 status:string;city:string|null;province:string|null;participant_fee:number;fee_currency:string};
type Directory={activities:Activity[];comps:Competition[];hubs:Hub[]};

export default function StudentLife(){
 const {user,loading}=useAuth();
 return <DashboardLayout title="Student Life" subtitle="Clubs, sports, competitions and regional communities across Pakistan">
   {loading?<p role="status">Checking access…</p>:user?.tenantId&&user.id?
    <DirectoryView key={JSON.stringify([user.tenantId,user.id,user.role])} tenant={user.tenantId}/>:
    <p role="alert">A centre account is required.</p>}
 </DashboardLayout>;
}

function DirectoryView({tenant}:{tenant:string}){
 const [directory,setDirectory]=useState<Directory|null>(null);
 const [failed,setFailed]=useState(false);
 const [attempt,retry]=useState(0);
 useEffect(()=>{
  let active=true;
  const current=()=>active;
  async function load(){
   try{
    const [activities,comps,hubs]=await Promise.all([
     pagedRows<Activity>(()=>db.from('student_life_activities').select('id,tenant_id,name,description').eq('tenant_id',tenant).eq('active',true),current),
     pagedRows<Competition>(()=>db.from('competitions').select('id,tenant_id,title,scope,competition_stage,starts_at,status,city,province,participant_fee,fee_currency').eq('tenant_id',tenant).in('status',['open','confirmed']),current),
     pagedRows<Hub>(()=>db.from('activity_hubs').select('id,tenant_id,activity_id,city').eq('tenant_id',tenant).eq('active',true),current)
    ]);
    if([...activities,...comps,...hubs].some(r=>r.tenant_id!==tenant||!r.id))throw Error();
    const ids=new Set(activities.map(a=>a.id));
    if(active)setDirectory({activities,comps,hubs:hubs.filter(h=>ids.has(h.activity_id))});
   }catch{if(active)setFailed(true);}
  }
  void load();
  return()=>{active=false};
 },[attempt,tenant]);
 if(failed)return <div role="alert">Could not verify activities for this centre. <Button onClick={()=>{setFailed(false);retry(n=>n+1)}}>Retry</Button></div>;
 if(!directory)return <p role="status">Checking clubs and competitions…</p>;
 const {activities,comps,hubs}=directory;
 return <>
  <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
   <StatCard label="Clubs & Societies" value={activities.length} icon={Users}/>
   <StatCard label="Competitions" value={comps.length} icon={Trophy}/>
   <StatCard label="City Hubs" value={new Set(hubs.map(h=>h.city)).size} icon={MapPin}/>
   <StatCard label="Upcoming" value={comps.filter(c=>c.starts_at&&new Date(c.starts_at)>new Date()).length} icon={CalendarDays}/>
  </div>
  {!comps.length&&!activities.length&&<p>No clubs or competitions are currently listed for this centre.</p>}
  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
   {activities.map(a=><article key={a.id} className="surface-card p-5">
    <h2 className="font-bold">{a.name}</h2><p>{a.description}</p>
    <p className="text-sm">{hubs.filter(h=>h.activity_id===a.id).map(h=>h.city).join(' · ')}</p>
   </article>)}
   {comps.map(c=><article className="surface-card p-5" key={c.id}>
    <StatusBadge status={c.status}/><p className="text-label">{c.competition_stage} · {c.scope.replace(/_/g,' ')}</p>
    <h2 className="mt-1 font-bold">{c.title}</h2>
    <p className="mt-3 text-xs text-muted-foreground">{c.city?c.city+', ':''}{c.province||'Pakistan'}</p>
    {c.starts_at&&<time dateTime={c.starts_at}>{new Date(c.starts_at).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</time>}
    {Number(c.participant_fee)>0&&<p>{c.fee_currency} {Number(c.participant_fee).toLocaleString()} student contribution</p>}
   </article>)}
  </div>
 </>;
}
