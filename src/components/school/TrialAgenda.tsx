import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/schoolPlanner';
import TrialLearnerPicker from './TrialLearnerPicker';
import { formatTrialTime, validTrialAgenda, validStaffTrials, validTrialRegister, type StaffTrial, type TrialEntry } from '@/lib/schoolTrialReview';

export default function TrialAgenda({staff=false}:{staff?:boolean}) {
  const {user}=useAuth();
  const role=user?.role||'';
  const verified=!!user?.id&&!!user.tenantId&&user.roles?.includes(user.role);
  if(!verified||!(staff?['centre_director','admissions_admin']:['student','parent_guardian']).includes(role)) return null;
  return <Agenda key={JSON.stringify([staff,user?.id,user?.tenantId,user?.roles,role])} staff={staff}/>;
}
function Agenda({staff}:{staff:boolean}){
  const [open,setOpen]=useState(false);
  return <details className="my-4 rounded-xl border bg-card p-4 text-sm" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer py-3 font-semibold">{staff?'Upcoming trial register':'My trial bookings'}</summary>
    {open&&<AgendaContents staff={staff}/>}
  </details>;
}
function AgendaContents({staff}:{staff:boolean}){
  const [learner,setLearner]=useState('');
  const [entries,setEntries]=useState<(TrialEntry|StaffTrial)[]>([]);
  const [register,setRegister]=useState<{learner_id:string;learner_name:string}[]>([]);
  const [registerFor,setRegisterFor]=useState('');
  const [status,say]=useState('');
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState<{id:string;action:'cancel'|'publish'|'withdraw'}|null>(null);
  const generation=useRef(0), lock=useRef(false);
  useEffect(()=>()=>{generation.current++;},[]);
  function select(id:string){generation.current++;setLearner(id);setEntries([]);setRegister([]);setRegisterFor('');setConfirm(null);say('');}
  async function run(action:'list'|'register'|'cancel'|'publish'|'withdraw'='list',id?:string){
    if(lock.current||(!staff&&!learner))return;
    lock.current=true;const token=++generation.current;setBusy(true);setConfirm(null);setRegister([]);setRegisterFor('');say('Checking your access…');
    let receipt='';
    try{
      if(action==='register'){
        const r=await db.rpc('school_trial_v2_register',{p_id:id});
        if(r.error||!validTrialRegister(r.data))throw Error();
        if(token===generation.current){setRegister(r.data);setRegisterFor(id||'');say(r.data.length?'Selected session register':'No reservations for selected session.');}
        return;
      }
      if(action!=='list'){
        const r=await db.rpc('school_trial_v2_change',{p_action:action,p_id:id,p_learner:staff?null:learner});
        if(r.error||r.data!==id)throw Error();
        receipt=action==='cancel'?'Selected learner’s reservation cancelled.':action==='publish'?'Approved trial published.':'Empty trial withdrawn.';
      }
      const r=staff?await db.rpc('school_trial_v2_staff'):await db.rpc('school_trial_v2_agenda',{p_learner:learner});
      if(r.error||!(staff?validStaffTrials(r.data):validTrialAgenda(r.data)))throw Error();
      if(token===generation.current){setEntries(r.data);say([receipt,r.data.length?'Upcoming trials':'No upcoming trials found.'].filter(Boolean).join(' '));}
    }catch{if(token===generation.current){setEntries([]);say((receipt?receipt+' ':'')+'Bookings could not be verified. Check with admissions.');}}
    finally{lock.current=false;if(token===generation.current)setBusy(false);}
  }
  return <div className="space-y-3">
    {!staff&&<TrialLearnerPicker selected={learner} onSelect={select} disabled={busy}/>}
    <Button variant="outline" type="button" disabled={busy||(!staff&&!learner)} onClick={()=>void run()}>Check bookings</Button>
    <p role="status">{status}</p>
    {entries.map(s=>{
      const st=s as StaffTrial;
      const action=staff?(st.published?'withdraw':'publish'):'cancel';
      return <article key={s.id} className="space-y-2 border-t py-3 [overflow-wrap:anywhere]">
        <strong>{routes.find(r=>r.slug===s.track)?.name} · {s.tutor}</strong>
        <p>{formatTrialTime(s.starts)} PKT · {s.delivery==='centre'?'Jhelum':'Online'}</p>
        {staff&&<><p>{st.published?'Published':'Awaiting publication'} · {st.available} places available</p>
          <Button type="button" variant="outline" disabled={busy} onClick={()=>void run('register',s.id)}>View session register</Button></>}
        {confirm?.id===s.id?<div className="space-y-2">
          <p>Confirm {confirm.action} for this {staff?'approved session':'selected learner’s reservation'}.</p>
          <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={()=>void run(confirm.action,s.id)}>Confirm {confirm.action}</Button>
            <Button type="button" variant="outline" onClick={()=>setConfirm(null)}>Go back</Button></div>
        </div>:<Button type="button" variant="outline" disabled={busy} onClick={()=>setConfirm({id:s.id,action})}>
          {staff?(st.published?'Withdraw empty trial':'Publish approved trial'):'Cancel selected learner’s reservation'}
        </Button>}
        {staff&&registerFor===s.id&&<ul className="list-disc pl-5">{register.map(x=><li key={x.learner_id}>{x.learner_name} · {x.learner_id.slice(-8)}</li>)}</ul>}
      </article>;
    })}
  </div>;
}
