import {internalTaskPath} from '@/lib/internalTaskPath';
import {useCallback,useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';

type Task={id:string;title:string;description:string|null;priority:string;due_at:string|null;action_url:string|null};
const open=['open','in_progress'];
export default function ActionCentre(){
  const {user,loading}=useAuth();
  return <DashboardLayout title="My Action Centre" subtitle="Your outstanding actions by due date">
    {loading?<p role="status">Checking access…</p>:user?.id && user.tenantId?
      <TaskList key={JSON.stringify([user.id,user.tenantId,user.role])} account={user.id} centre={user.tenantId}/>:
      <p role="alert">Sign in with a centre account to view your actions.</p>}
  </DashboardLayout>;
}

function TaskList({account,centre}:{account:string;centre:string}){
  const [items,setItems]=useState<Task[]|null>(null);
  const [failure,setFailure]=useState('');
  const [saving,setSaving]=useState('');
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>{setFailure('');setItems(null);setRevision(v=>v+1)},[]);
  useEffect(()=>{
    let current=true;
    async function read(){
      try{
        const {data,error}=await db.from('action_items')
          .select('id,title,description,priority,due_at,action_url')
          .eq('tenant_id',centre).eq('user_id',account).in('status',open)
          .order('due_at',{ascending:true}).order('id').limit(51);
        if(error||!Array.isArray(data))throw new Error();
        if(current)setItems(data);
      }catch{if(current)setFailure('Could not load your actions.');}
    }
    void read();
    return ()=>{current=false};
  },[centre,account,revision]);
  async function complete(id:string){
    setSaving(id);setFailure('');
    try{
      const {data,error}=await db.from('action_items').update({status:'done',completed_at:new Date().toISOString()})
        .eq('tenant_id',centre).eq('user_id',account).eq('id',id).in('status',open).select('id,status').single();
      if(error||data?.id!==id||data.status!=='done')throw new Error();
      refresh();
    }catch{setFailure('Completion was not confirmed. Refresh to check the latest status.');}
    finally{setSaving('');}
  }
  return <section className="surface-card divide-y">
    {failure&&<div role="alert" className="p-4">{failure} <Button onClick={refresh} disabled={!!saving}>Refresh</Button></div>}
    {!failure&&!items&&<p className="p-4" role="status">Loading actions…</p>}
    {items?.length===0&&<p className="p-6">No outstanding actions.</p>}
    {items&&items.length>50&&<p className="p-4">Showing the next 50 actions. Completing an action brings the next one into view.</p>}
    {items?.slice(0,50).map(i=>{
      const path=internalTaskPath(i.action_url);
      return <article key={i.id} className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1 basis-56 break-words"><h2 className="font-semibold">{i.title}</h2>
          <p className="text-sm">{i.description}</p>
          <p className="text-sm text-muted-foreground">Priority {i.priority}{i.due_at&&' · Due '+new Date(i.due_at).toLocaleString('en-GB')}</p>
        </div>
        {path&&<Link className="py-3 underline" to={path}>Open</Link>}
        <Button disabled={!!saving} onClick={()=>void complete(i.id)}>{saving===i.id?'Saving…':'Done'}</Button>
      </article>;
    })}
  </section>;
}
