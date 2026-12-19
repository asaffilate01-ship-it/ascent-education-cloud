import {useEffect,useState} from 'react';
import {db} from '@/lib/db';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';

type Row={id:string;subject:string;sender:string;addresses:string;occurred:string;direction:string};
type Page={items:Row[];mailbox:string;assigned:boolean};

export function DepartmentMail({centre,role}:{centre:string;role:string}){
 const [request,change]=useState({page:0,search:'',id:''});
 const [input,type]=useState('');
 const [list,setList]=useState<Page>();
 const [message,read]=useState<Row&{body:string}>();
 const [status,set]=useState('loading');
 useEffect(()=>{
  let current=true;
  set('loading');setList(undefined);read(undefined);
  async function load(){
   try{
    const {data,error}=await db.rpc('uni_department_mail',{p_centre:centre,p_role:role,p_page:request.page,p_message:request.id||null,p_search:request.search});
    if(!current)return;
    if(error||!data)throw Error();
    if(request.id){
     if(request.id!==data.id||typeof data.body!=='string')throw Error();
     read(data);
     window.dispatchEvent(new Event('uni:mail-refresh'));
    }else{
     if(data.assigned===false){set('unassigned');return}
     if(!Array.isArray(data.items))throw Error();
     setList(data);
    }
    set('ready');
   }catch{if(current)set('error')}
  }
  void load();
  return ()=>{current=false};
 },[request,centre,role]);
 return <section className="mb-5 space-y-4 rounded-2xl border bg-card p-4 [overflow-wrap:anywhere]">
 <h2 className="font-semibold">{role==='hr_officer'?'Jobs':'Admin'} · Department inbox</h2>
 <p className="text-sm text-muted-foreground">Read-only copies · Opens are logged. Only the mailbox owner can file or send.</p>
 {request.id&&<Button variant="outline" onClick={()=>change({...request,id:''})}>Back to department inbox</Button>}
 {status==='loading'&&<p role="status">Checking department access…</p>}
 {status==='error'&&<div role="alert">Department mail unavailable. <Button variant="outline" onClick={()=>change({...request})}>Retry</Button></div>}
 {status==='unassigned'&&<p>No department mailbox assigned to this account.</p>}
 {list&&<>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();change({page:0,search:input.trim(),id:''})}}>
 <Input aria-label="Search department email" placeholder="Subject or email address" className="min-w-0 flex-1" maxLength={150} value={input} onChange={e=>type(e.target.value)}/>
 <Button>Search</Button></form>
 {!list.items.length&&<p>No matching mail.</p>}
 {list.items.slice(0,20).map(m=><button className="block min-h-11 w-full border-t py-3 text-left hover:bg-muted" key={m.id} onClick={()=>change({...request,id:m.id})}>
 <span className="block text-sm">{m.direction==='inbound'?'From '+m.sender:'To '+m.addresses} · {new Date(m.occurred).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</span>
 <strong>{m.subject||'No subject'}</strong></button>)}
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!request.page} onClick={()=>change({...request,page:request.page-1})}>Previous</Button>
 <Button variant="outline" disabled={list.items.length<=20} onClick={()=>change({...request,page:request.page+1})}>Next</Button></div>
 </>}
 {message&&<article><h3 className="font-semibold">{message.subject}</h3><p>From {message.sender} · To {message.addresses}</p><p className="mt-4 whitespace-pre-wrap">{message.body}</p></article>}
 </section>
}
