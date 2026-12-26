import {OmniqoraWhatsApp} from "@/lib/OmniqoraWhatsApp";
import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {parsePrivateInbox,type InboxScope,type InboxSnapshot} from '@/lib/privateWhatsAppInbox';
export default function PrivateWhatsAppInbox(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||(user.role!=='admissions_admin'&&user.role!=='centre_director'))return null;
 if(import.meta.env.VITE_UNIPATHWAY_WHATSAPP_PRIVATE_INBOX_ENABLED!=='true'||import.meta.env.VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED!=='true')return <section className="mb-5 rounded-xl border bg-card p-4"><OmniqoraWhatsApp/><h2 className="font-semibold">WhatsApp admissions inbox</h2><p className="mt-1 text-sm text-muted-foreground">Private inbox activation is pending. Use the approved WhatsApp Business workflow. No automated messages are sent by UniPathway.</p></section>;
 return <><OmniqoraWhatsApp/><Inbox key={JSON.stringify([user.id,user.tenantId,user.role])} scope={{actor:user.id,tenant:user.tenantId,role:user.role}}/></>;
}
function Inbox({scope}:{scope:InboxScope}){
 const [snapshot,setSnapshot]=useState<InboxSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[filter,setFilter]=useState('new'),[selected,setSelected]=useState('');
 const alive=useRef(false),generation=useRef(0),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
 async function load(){
  const token=++generation.current;setSnapshot(null);setSelected('');setError('');
  try{
   const r=await db.rpc('get_uni_whatsapp_inbox',{p_tenant:scope.tenant,p_role:scope.role});
   if(!alive.current||generation.current!==token)return;
   const parsed=r.error?null:parsePrivateInbox(r.data,scope);
   if(!parsed)throw Error();
   setSnapshot(parsed);
  }catch{if(alive.current&&generation.current===token)setError('Inbox access could not be verified. Refresh or contact the centre administrator.');}
 }
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);setNotice('');
  try{await load();}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function review(){
  const item=snapshot?.items.find(r=>r.id===selected&&!r.reviewed_at);
  if(!snapshot?.enabled||!item||lock.current||!alive.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const r=await db.rpc('review_uni_whatsapp_event',{p_tenant:scope.tenant,p_role:scope.role,p_event:item.id});
   if(!alive.current)return;
   if(r.error||r.data!==item.id)throw Error();
   await load();if(alive.current)setNotice('Review receipt confirmed. No message was sent.');
  }catch{if(alive.current){setSnapshot(null);setSelected('');setError('Review could not be confirmed. Refresh the inbox before retrying.');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const items=(snapshot?.items||[]).slice(0,50).filter(r=>filter==='all'||(filter==='new'?!r.reviewed_at:filter==='reviewed'?!!r.reviewed_at:r.kind==='opt_out'));
 return <section className="mb-5 rounded-xl border bg-card p-4 sm:p-5 space-y-3" aria-label="Private WhatsApp admissions inbox">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">WhatsApp admissions inbox</h2><p className="mt-1 text-sm text-muted-foreground">Read recent consent-sensitive enquiries only when needed. Review records do not send a response, approve admission or verify a learner identity. Follow the approved manual contact policy; opt-outs must be honoured.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking inbox…':snapshot?'Refresh private inbox':'Load private inbox'}</Button></div>
  {snapshot&&<Button type="button" variant="outline" disabled={busy} onClick={()=>{generation.current++;setSnapshot(null);setSelected('');setNotice('');}}>Clear private inbox from screen</Button>}
  {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
  {snapshot&&!snapshot.enabled&&<p role="status" className="text-sm">The centre inbox is disabled. No message records are available.</p>}
  {snapshot?.enabled&&<><label className="block text-sm font-medium">Inbox view<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={filter} onChange={e=>{setFilter(e.target.value);setSelected('');}}><option value="new">Awaiting review</option><option value="reviewed">Reviewed</option><option value="optout">Opt-out requests</option><option value="all">All recent messages</option></select></label>
  <p role="status" className="text-sm text-muted-foreground">{items.length} matching displayed records. Only the latest 50 messages within the 14-day review window are shown.{snapshot.items.length===51?' More records exist; follow the approved staff inbox process.':''}</p>
  {!items.length&&<p className="rounded-lg border p-3 text-sm">No recent messages match this view.</p>}
  <div className="grid gap-3 lg:grid-cols-2">{items.map(item=><article key={item.id} className="min-w-0 space-y-2 rounded-lg border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{item.kind==='opt_out'?'Contact opt-out':'Incoming enquiry'} · {item.sender_suffix}</h3><span className="text-xs text-muted-foreground">{item.reviewed_at?'Reviewed':'Awaiting review'}</span></div><p className="text-xs text-muted-foreground">{new Date(item.received_at).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</p><p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>{item.kind==='opt_out'&&<p className="text-sm font-medium">Do not initiate automated or promotional contact.</p>}{!item.reviewed_at&&(selected===item.id?<div className="rounded-lg border p-3 space-y-2"><p className="text-sm">Confirm staff review only. No response is sent.</p><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={()=>void review()}>Confirm review</Button><Button variant="outline" disabled={busy} onClick={()=>setSelected('')}>Cancel</Button></div></div>:<Button variant="outline" disabled={busy} onClick={()=>setSelected(item.id)}>Mark reviewed</Button>)}</article>)}</div></>}
 </section>;
}
