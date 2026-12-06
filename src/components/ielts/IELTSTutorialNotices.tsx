import {useCallback,useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {noticeRole,readNoticeWorkspace,preferenceReceipt,noticeLabels,emailLabels,type NoticeRole,type NoticeWorkspace} from '@/lib/ieltsTutorialNotices';
export default function IELTSTutorialNotices(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!noticeRole(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:NoticeRole}){
 const [data,setData]=useState<NoticeWorkspace|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const refresh=useCallback(async()=>{
  if(lock.current)return;lock.current=true;setBusy(true);setData(null);setError('');
  try{const q=await db.rpc('get_ielts_tutorial_notices',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const w=readNoticeWorkspace(q.data,tenant,actor,role);if(active.current)setData(w);}
  catch{if(active.current)setError('Tutorial notifications could not be verified. No reminder or delivery is assumed.');}
  finally{lock.current=false;if(active.current){setBusy(false);setLoaded(true);}}
 },[tenant,actor,role]);
 async function action(on:boolean,id?:string){
  if(lock.current||!data?.eligible)return;
  if(!id&&!window.confirm(on?'Opt in to transactional tutorial emails at your current verified account address? You can withdraw at any time.':'Stop optional tutorial email notices? A message already submitted to a provider cannot be recalled.'))return;
  lock.current=true;setBusy(true);setNotice('');setError('');
  try{
   const q=id?await db.rpc('read_ielts_tutorial_notice',{p_tenant:tenant,p_role:role,p_id:id}):await db.rpc('set_ielts_notice_preference',{p_tenant:tenant,p_role:role,p_revision:data.revision,p_enabled:on});
   if(q.error||!(id?q.data===id:preferenceReceipt(q.data,tenant,actor,role,data.revision+1,on)))throw Error();
   if(active.current)setNotice(id?'Read status recorded.':on?'Email preference recorded. Future matching events may generate emails.':'Email preference withdrawn.');
  }catch{if(active.current){setData(null);setError('Action not confirmed. Refresh to reconcile the current preference or read status.');}lock.current=false;if(active.current)setBusy(false);return;}
  lock.current=false;if(active.current)await refresh();
 }
 return <section className="surface-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-notice-heading">
  <div className="flex flex-wrap justify-between items-start gap-3"><div className="min-w-0"><h3 id="ielts-notice-heading" className="text-lg font-semibold">Tutorial updates and reminders</h3><p className="mt-1 text-sm text-muted-foreground">Private booking updates and matching availability notices. Refresh to check recorded events; always verify the current timetable before attending.</p></div><Button variant="outline" type="button" disabled={busy} onClick={()=>{setNotice('');void refresh();}}>{busy?'Checking…':loaded?'Refresh tutorial updates':'Check tutorial updates'}</Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}{error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}
  {data&&!data.enabled&&<p className="rounded-lg border p-3 text-sm">Tutorial notifications are not activated for this centre.</p>}
  {data?.enabled&&!data.eligible&&<p className="text-sm">An approved tutorial participant account is required.</p>}
  {data?.eligible&&<>
   <div className="rounded-lg border p-3 space-y-2"><p className="font-semibold">Optional email updates</p><p className="text-sm text-muted-foreground">Booking, cancellation, a reminder within 24 hours of a booked tutorial, and matching availability. Only your currently verified account address is used. No marketing or paid lesson charges.</p>
    <p className="text-sm">{data.email_opt_in?'Opted in for this address':data.email_enabled?'Not opted in':'Email service is disabled'}{!data.verified_email?' · Verified email required':''}</p>
    <Button type="button" variant="outline" disabled={busy||(!data.email_opt_in&&(!data.email_enabled||!data.verified_email))} onClick={()=>void action(!data.email_opt_in)}>{data.email_opt_in?'Stop email notices':'Opt in to tutorial emails'}</Button>
    {!data.email_opt_in&&data.revision>0&&<Button className="ml-2" type="button" variant="ghost" disabled={busy} onClick={()=>void action(false)}>Clear previous email consent</Button>}
   </div>
   <div className="space-y-2"><h4 className="font-semibold">Recent updates</h4>{!data.events.length?<p className="text-sm">No recorded tutorial updates in this view.</p>:data.events.slice(0,100).map(e=><article key={e.id} className="rounded-lg border p-3 flex flex-wrap justify-between gap-2 items-start"><div className="min-w-0"><p className="font-medium text-sm">{noticeLabels[e.kind]}{e.read_at?'':' · Unread'}</p><p className="text-xs text-muted-foreground">{pakistanClassTime(e.created_at)} PKT · {emailLabels[e.email_state]}</p><p className="mt-1 text-sm">Check the latest tutorial or waiting-list status.</p></div>{!e.read_at&&<Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void action(false,e.id)}>Mark as read</Button>}</article>)}
    {data.events.length>100&&<p className="text-xs text-muted-foreground">Showing the latest 100 events.</p>}
   </div><Button asChild variant="outline"><a href="#ielts-tutorial-heading">Review current tutorial availability</a></Button>
   <p className="text-xs text-muted-foreground">A provider acceptance receipt does not prove inbox delivery. An availability notice is not a reservation. In-flight messages cannot be recalled.</p>
  </>}
 </section>;
}
