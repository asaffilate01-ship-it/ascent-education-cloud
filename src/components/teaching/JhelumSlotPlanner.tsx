import {useState} from 'react';
import {lessonMinutes,validateTeachingSlot,type SessionTrack,type AttendanceMode} from '@/lib/jhelumTeachingPolicy';

const tracks:Record<SessionTrack,string>={school_tuition:'School tuition',acca_prep:'ACCA preparation',ielts_prep:'IELTS preparation',tech_cert_prep:'Technology preparation',othm:'OTHM',qualifi:'Qualifi'};
const reasonLabels:Record<string,string>={outside_hours_or_wrong_duration:'Choose a session within 08:00–21:00 Pakistan time.',tutor_not_approved_for_subject_level:'Confirm the tutor is approved for this subject and level.',tutor_unavailable:'Confirm the tutor is available.',required_lab_equipment_missing:'Confirm necessary classroom or lab equipment.',invalid_capacity:'Enter non-negative whole numbers for seats and capacity.',room_capacity_exceeded:'Physical seats exceed room capacity.',online_capacity_exceeded:'Online seats exceed online capacity.',physical_seats_in_online_class:'An online-only class cannot have physical seats.',online_seats_in_person_class:'An in-person-only class cannot have online seats.',empty_class:'Enter at least one learner seat.'};
const parseNumber=(value:string)=>value.trim()===''?Number.NaN:Number(value);
const format=(mins:number)=>Number.isFinite(mins)?String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0'):'—';
export default function JhelumSlotPlanner(){
 const [track,setTrack]=useState<SessionTrack>('school_tuition'),[mode,setMode]=useState<AttendanceMode>('in_person'),[start,setStart]=useState('08:00');
 const [counts,setCounts]=useState({physicalSeats:'',roomCapacity:'',onlineSeats:'',onlineCapacity:''});
 const [confirmed,setConfirmed]=useState({tutorQualified:false,tutorAvailable:false,equipmentReady:false});
 const [review,setReview]=useState(false);
 const [hour,minute]=start.split(':').map(Number);
 const startMinutes=hour*60+minute,endMinutes=startMinutes+lessonMinutes(track);
 const result=validateTeachingSlot({track,mode,startMinutes,endMinutes,...confirmed,
 physicalSeats:mode==='online'?0:parseNumber(counts.physicalSeats),roomCapacity:mode==='online'?0:parseNumber(counts.roomCapacity),
 onlineSeats:mode==='in_person'?0:parseNumber(counts.onlineSeats),onlineCapacity:mode==='in_person'?0:parseNumber(counts.onlineCapacity)});
 const inputClass='mt-1 min-h-11 w-full rounded-lg border bg-background px-3';
 return <details className="surface-card mb-6 rounded-xl border p-4">
  <summary className="min-h-11 cursor-pointer font-semibold">Jhelum teaching slot planner</summary>
  <p className="mb-4 text-sm text-muted-foreground">Planning only. Check duration, capacity and staff readiness in Pakistan time. This does not reserve rooms, check live staff availability or publish a timetable.</p>
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
   <label className="text-sm font-medium">Teaching track<select className={inputClass} value={track} onChange={e=>{setTrack(e.target.value as SessionTrack);setReview(false);}}>{Object.entries(tracks).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label className="text-sm font-medium">Attendance mode<select className={inputClass} value={mode} onChange={e=>{setMode(e.target.value as AttendanceMode);setReview(false);}}><option value="in_person">In person</option><option value="online">Online</option><option value="hybrid">Hybrid</option></select></label>
   <label className="text-sm font-medium">Start time (PKT)<input className={inputClass} type="time" value={start} onChange={e=>{setStart(e.target.value);setReview(false);}}/></label>
   {([['physicalSeats','Planned classroom seats'],['roomCapacity','Verified room capacity'],['onlineSeats','Planned online seats'],['onlineCapacity','Verified online capacity']] as const).filter(([key])=>mode==='hybrid'||(mode==='online'?key.startsWith('online'):!key.startsWith('online'))).map(([key,label])=><label key={key} className="text-sm font-medium">{label}<input className={inputClass} type="number" min={0} step={1} value={counts[key]} onChange={e=>{setCounts(prev=>({...prev,[key]:e.target.value}));setReview(false);}}/></label>)}
  </div>
  <p className="mt-4 rounded-lg bg-secondary p-3 text-sm font-medium">Proposed session: {format(startMinutes)}–{format(endMinutes)} PKT · {lessonMinutes(track)} minutes</p>
  <fieldset className="mt-4 space-y-2"><legend className="font-medium">Manual checks</legend>
   {([['tutorQualified','Tutor approved for subject and level'],['tutorAvailable','Tutor availability confirmed'],['equipmentReady','Required equipment ready']] as const).map(([key,label])=><label key={key} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={confirmed[key]} onChange={e=>{setConfirmed(prev=>({...prev,[key]:e.target.checked}));setReview(false);}}/>{label}</label>)}
  </fieldset>
  <button type="button" className="mt-3 min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground" onClick={()=>setReview(true)}>Check proposed slot</button>
  {review&&<div role="status" className="mt-3 rounded-lg border p-3 text-sm">{result.valid?<p>Planning checks passed. Confirm actual availability before saving in the scheduling system.</p>:<><p className="font-semibold">Review these planning checks:</p><ul className="mt-2 list-disc space-y-1 pl-5">{result.reasons.map(reason=><li key={reason}>{reasonLabels[reason]||reason}</li>)}</ul></>}</div>}
 </details>;
}
