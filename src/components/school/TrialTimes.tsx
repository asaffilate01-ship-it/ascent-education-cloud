import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import { routes } from '@/lib/schoolPlanner';
import { Button } from '@/components/ui/button';
import TrialAgenda from '@/components/school/TrialAgenda';
import StudyReminder from '@/components/StudyReminder';
import TrialLearnerPicker from '@/components/school/TrialLearnerPicker';
import { formatTrialTime, validTrialSlots, validTrialAgenda, type TrialSlot } from '@/lib/schoolTrialReview';

type Props = {track: string; mode: string; staff?: boolean};
export function TrialDesk() {
  return <details className="mb-5 rounded-xl border bg-card p-4">
    <summary className="cursor-pointer py-3 font-semibold">Manage school trials and tutor introductions</summary>
    <p className="text-sm">Only pre-approved rooms, tutors and timetable entries can be published. Ask the timetable owner to prepare or correct slots.</p>
    <TrialAgenda staff/>
  </details>;
}
export default function TrialTimes(props: Props) {
  const {user}=useAuth();
  const role=user?.role||'';
  const verified=!!user?.id&&!!user.tenantId&&user.roles?.includes(user.role);
  if(props.staff)return verified&&['centre_director','admissions_admin'].includes(role)?<TrialAgenda staff/>:null;
  return <Times key={JSON.stringify([props.track,props.mode,user?.id,user?.tenantId,user?.roles,role])}
    {...props} member={!!verified&&['student','parent_guardian'].includes(role)}/>;
}
function Times({track,mode,member}:Props&{member:boolean}) {
  const [slots,setSlots]=useState<TrialSlot[]>([]);
  const [mine,setMine]=useState<string[]>([]);
  const [status,say]=useState('');
  const [zone,tz]=useState('Asia/Karachi');
  const [learner,setLearner]=useState('');
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [confirm,ask]=useState<{id:string;action:'reserve'|'cancel'}|null>(null);
  const active=useRef(true), lock=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  function select(value:string) {
    setLearner(value);setMine([]);setChecked(false);setSlots([]);ask(null);say('');
  }
  async function run(action:'list'|'reserve'|'cancel'='list',id?:string) {
    if(lock.current||(action!=='list'&&(!member||!learner||!id||!checked)))return;
    lock.current=true;setBusy(true);ask(null);setChecked(false);say('Checking availability…');
    let success='';
    try {
      if(action!=='list'){
        const {data,error}=await db.rpc('school_trial_v2_change',{p_action:action,p_id:id,p_learner:learner});
        if(error||data!==id)throw Error();
        success=action==='reserve'?'Reservation confirmed for selected learner.':'Reservation cancelled for selected learner.';
      }
      if(!active.current)return;
      const {data,error}=await db.rpc('school_trial_v2_times',{p_track:track,p_delivery:mode});
      if(error||!validTrialSlots(data))throw Error();
      let booked:string[]=[];
      if(member&&learner){
        const a=await db.rpc('school_trial_v2_agenda',{p_learner:learner});
        if(a.error||!validTrialAgenda(a.data))throw Error();
        booked=a.data.map(x=>x.id);
      }
      if(active.current){
        const future=data.filter(x=>Date.parse(x.starts)>Date.now());
        setSlots(future);setMine(booked);setChecked(true);
        say([success,future.length?'':'No future trials are listed. Use the trial request for staff confirmation.'].filter(Boolean).join(' '));
      }
    }catch{
      if(active.current){setSlots([]);setMine([]);say(success?success+' Refresh before making another change.':
        action==='list'?'Availability could not be verified. Use the trial request for staff confirmation.':
        'Change unverified. Refresh before trying again or contact admissions.');}
    }finally{lock.current=false;if(active.current)setBusy(false);}
  }
  return <section id="trial-times" className="scroll-mt-28 space-y-3 rounded-2xl border bg-card p-4 text-sm print:hidden">
    <h2 className="text-xl font-bold">Trial timetable</h2>
    <p>30 minutes · {mode==='centre'?'Jhelum centre':'Online'} · {routes.find(r=>r.slug===track)?.name}</p>
    <p>{member?'Select and check each learner separately before reserving.':'Families can request a lesson above. Verified learners and guardians can reserve a published place when signed in.'}</p>
    {member&&<TrialLearnerPicker selected={learner} onSelect={select} disabled={busy}/>}
    <Button type="button" disabled={busy} variant="outline" onClick={()=>void run()}>Check trial times</Button>
    <p role="status">{status}</p>
    {slots.length>0&&<label className="block">Show times in
      <select className="block min-h-11 w-full rounded-lg border bg-background p-2" value={zone} onChange={e=>tz(e.target.value)}>
        {['Asia/Karachi','Europe/London','Asia/Dubai','Asia/Riyadh'].map(z=><option key={z}>{z}</option>)}
      </select>
    </label>}
    {slots.map(s=>{
      const booked=mine.includes(s.id),action=booked?'cancel':'reserve';
      const when=formatTrialTime(s.starts,zone);
      return <article key={s.id} className="space-y-2 border-t py-4 [overflow-wrap:anywhere]">
        <strong>{when} ({zone}) · {s.tutor}</strong><p>{s.bio}</p>
        <p>{booked?'Reserved for selected learner':s.available===0?'Session full':s.available+' places left'}</p>
        {booked&&<StudyReminder kind="class" start={s.starts} end={new Date(Date.parse(s.starts)+1800000).toISOString()}/>}
        {member&&learner&&checked&&(booked||s.available>0)&&(
          confirm?.id===s.id?<div className="space-y-2">
            <p>Confirm {action} for the selected learner only, {when} ({zone}).</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={busy} onClick={()=>void run(confirm.action,s.id)}>Confirm {action}</Button>
              <Button type="button" variant="outline" onClick={()=>ask(null)}>Go back</Button>
            </div>
          </div>:<Button type="button" variant="outline" disabled={busy} onClick={()=>ask({id:s.id,action})}>
            {booked?'Cancel selected learner’s reservation':'Reserve one place'}
          </Button>
        )}
      </article>;
    })}
  </section>;
}
