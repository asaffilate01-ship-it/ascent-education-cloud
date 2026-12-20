import {caseRoles} from '@/lib/caseRoles';
import {canRequestDomainMail} from '@/lib/domainMailAccess';
import {domainMailEnabled} from './DomainMail';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Mail} from 'lucide-react';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';

type AlertCount = {scope:string; count:number|null; failed:boolean};

export default function CommsBadge({showFollowUps=false}:{showFollowUps?:boolean}){
 const {user}=useAuth();
 const scope=user?.id ? JSON.stringify([user.id,user.tenantId,user.role]) : '';
 const [follow,setFollow]=useState({scope:'',count:0});
 useEffect(()=>{
  if(!showFollowUps||!user?.tenantId||!user.roles?.includes(user.role)||!caseRoles.includes(user.role))return;
  let active=true;
  async function check(){
   try{
    const {data,error}=await (db as unknown as {rpc:(name:string,args:Record<string,unknown>,options:{get:true})=>Promise<{data:number;error:unknown}>}).rpc('uni_overdue_count',{p_centre:user?.tenantId,p_role:user?.role},{get:true});
    if(active)setFollow({scope,count:!error&&Number.isSafeInteger(data)?data:0});
   }catch{if(active)setFollow({scope,count:0})}
  }
  void check();
  const refresh=()=>void check();
  const timer=setInterval(refresh,60000);
  window.addEventListener('uni:tasks',refresh);
  return ()=>{active=false;clearInterval(timer);window.removeEventListener('uni:tasks',refresh)};
 },[showFollowUps,scope,user?.tenantId,user?.role,user?.roles]);
 const [result,setResult]=useState<AlertCount>({scope:'',count:null,failed:false});
 useEffect(()=>{
  if(!user?.id)return;
  let alive=true, busy=false;
  const refresh=async()=>{
   if(busy)return;
   busy=true;
   try{
    const r=await db.from('uni_mail_alerts').select('id',{count:'exact',head:true}).eq('user_id',user.id).is('read_at',null);
    const archive=domainMailEnabled&&canRequestDomainMail(user)?await db.rpc("uni_email_history",{p_centre:user.tenantId,p_folder:"count"}):null;
    const extra=archive?.data?.unread??0;
    if(archive?.error&&archive.error.code!=="42501")throw Error();
    if(alive)setResult({scope,count:!r.error&&typeof r.count==='number'?r.count+extra:null,failed:!!r.error||typeof r.count!=='number'});
   }catch{if(alive)setResult({scope,count:null,failed:true});}
   finally{busy=false;}
  };
  void refresh();
  const timer=setInterval(()=>void refresh(),60000);
  const onFocus=()=>void refresh();
  window.addEventListener('focus',onFocus);window.addEventListener('uni:mail-refresh',onFocus);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',onFocus);window.removeEventListener('uni:mail-refresh',onFocus);};
 },[scope,user?.id,user?.tenantId,user?.email,user?.roles]);
 const count=result.scope===scope?result.count:null;
 const failed=result.scope===scope&&result.failed;
 return <>
 {showFollowUps&&follow.scope===scope&&follow.count>0&&user?.roles?.includes(user.role)&&<Link aria-live="polite" className="inline-flex min-h-11 items-center rounded-lg border border-destructive px-2 text-xs font-semibold text-destructive" to="/case-files?view=overdue">{follow.count} overdue</Link>}
 <Link to="/communications" aria-label={failed?'Communications, unread count unavailable':`Communications${count?`, ${count} unread alerts`:''}`} className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border hover:bg-accent focus-visible:ring-2 focus-visible:ring-primary"><Mail className="size-[18px]" aria-hidden="true"/>{failed?<span aria-hidden="true" className="absolute right-0 top-0 rounded-full bg-muted px-1.5 text-xs">?</span>:count!==null&&count>0&&<span aria-hidden="true" className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{count>99?'99+':count}</span>}</Link></>;
}
