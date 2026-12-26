import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {roomChecks,deviceKinds,readDevices,type Device,type DeviceKind} from '@/lib/classroomDevices';
import {pakistanClassTime} from '@/lib/classroomExperience';
type Form={asset_tag:string;room_name:string;label:string;kind:DeviceKind;lifecycle:Device['lifecycle']};
const empty:Form={asset_tag:'',room_name:'',label:'',kind:'computer',lifecycle:'active'};
export default function ClassroomDevicesPanel({tenant,lessonId}:{tenant:string;lessonId?:string}){
 const [rows,setRows]=useState<Device[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[search,setSearch]=useState(''),[edit,setEdit]=useState<Device|null|undefined>(),[form,setForm]=useState<Form>(empty);
 const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const manager=!lessonId;
 async function run(mutation?:()=>Promise<{id:string;revision:number}>){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');setRows(null);
  try{
   const expected=mutation?await mutation():null;
   const r=await db.rpc('list_uni_classroom_devices',{p_lesson:lessonId||null});if(r.error)throw Error();
   const next=readDevices(r.data,tenant);
   if(expected&&!next.some(d=>d.id===expected.id&&d.revision===expected.revision))throw Error();
   if(active.current){setRows(next);if(expected){setEdit(undefined);setNotice('Equipment record confirmed.');}}
  }catch{if(active.current)setError('Equipment records could not be verified. Refresh before retrying; check current assignment and permissions.');}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 const visible=rows?.slice(0,500).filter(d=>[d.asset_tag,d.room_name,d.label,deviceKinds[d.kind]].join(' ').toLowerCase().includes(search.trim().toLowerCase()))||[];
 function begin(row:Device|null){setEdit(row);setForm(row?{asset_tag:row.asset_tag,room_name:row.room_name,label:row.label,kind:row.kind,lifecycle:row.lifecycle}:empty);}
 async function save(){
  if(!manager||edit===undefined||!form.asset_tag.trim()||!form.room_name.trim()||!form.label.trim())return;
  const id=edit?.id||crypto.randomUUID(),rev=edit?.revision||0;
  await run(async()=>{const r=await db.rpc('save_uni_classroom_device',{p_id:id,p_revision:rev,p_asset:form.asset_tag,p_room:form.room_name,p_label:form.label,p_kind:form.kind,p_lifecycle:form.lifecycle});if(r.error||r.data!==rev+1)throw Error();return{id,revision:r.data};});
 }
 return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5" aria-label="Classroom equipment register">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Classroom equipment</h2><p className="text-sm text-muted-foreground">{manager?'Register assets and review room-level equipment observations.':'Record equipment condition for your assigned classroom during the lesson window.'}</p></div><Button variant="outline" disabled={busy} onClick={()=>void run()}>{rows?'Refresh equipment':'Load equipment'}</Button></div>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{busy&&<p role="status">Verifying equipment records…</p>}
  {rows&&<>
   {!error&&!busy&&rows.length<=500&&<RoomReview rows={rows}/>}
   <div className="grid gap-2 sm:grid-cols-3">{[['Active',rows.filter(d=>d.lifecycle==='active').length],['Reported issues',rows.filter(d=>d.condition==='issue'&&d.lifecycle!=='retired').length],['Not checked',rows.filter(d=>d.condition==='unchecked'&&d.lifecycle!=='retired').length]].map(([label,n])=><div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold">{n}</p></div>)}</div>
   <div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm">Find equipment<input className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" type="search" maxLength={120} value={search} onChange={e=>setSearch(e.target.value)}/></label>{manager&&<Button onClick={()=>begin(null)}>Register equipment</Button>}</div>
   {rows.length>500&&<p className="text-xs">Inventory exceeds 500 rows; counts reflect the loaded snapshot only.</p>}
   {manager&&edit!==undefined&&<form onSubmit={e=>{e.preventDefault();void save();}} className="rounded-lg border p-3 space-y-3"><h3 className="font-semibold">{edit?'Edit equipment':'Register equipment'}</h3><div className="grid gap-3 sm:grid-cols-2">
    {([['asset_tag','Asset tag',40],['room_name','Room (match timetable name)',120],['label','Equipment label',120]] as const).map(([k,label,max])=><label key={k} className="text-sm">{label}<input required maxLength={max} className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={form[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))}/></label>)}
    <label className="text-sm">Device type<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={form.kind} onChange={e=>setForm(f=>({...f,kind:e.target.value as DeviceKind}))}>{Object.entries(deviceKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label className="text-sm">Lifecycle<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={form.lifecycle} onChange={e=>setForm(f=>({...f,lifecycle:e.target.value as Device['lifecycle']}))}>{['active','maintenance','retired'].map(s=><option key={s}>{s}</option>)}</select></label></div>
    <div className="flex gap-2"><Button type="submit">Save equipment</Button><Button type="button" variant="outline" onClick={()=>setEdit(undefined)}>Cancel</Button></div></form>}
   {!visible.length?<p className="text-sm">No equipment matches this view.</p>:<div className="grid gap-3 lg:grid-cols-2">{visible.map(d=><DeviceCard key={d.id+':'+d.revision} device={d} manager={manager} lessonId={lessonId} edit={()=>begin(d)} observe={(condition,note)=>run(async()=>{const r=await db.rpc('observe_uni_classroom_device',{p_id:d.id,p_lesson:lessonId||null,p_revision:d.revision,p_condition:condition,p_note:note});if(r.error||r.data!==d.revision+1)throw Error();return{id:d.id,revision:r.data};})}/>)}</div>}
  </>}
  <p className="text-xs text-muted-foreground">Condition is a manual observation at the recorded time. It is not live hardware telemetry, automatic repair or confirmation of Teams connectivity.</p>
 </section>;
}
function DeviceCard({device:d,manager,edit,observe}:{device:Device;manager:boolean;lessonId?:string;edit:()=>void;observe:(condition:'working'|'issue',note:string)=>Promise<void>}){
 const [condition,setCondition]=useState<'working'|'issue'>(d.condition==='issue'?'issue':'working'),[note,setNote]=useState(d.note);
 return <article className="rounded-lg border p-3 space-y-2"><p className="text-xs text-muted-foreground">{d.room_name} · {d.asset_tag} · {deviceKinds[d.kind]}</p><h3 className="font-semibold break-words">{d.label}</h3><p className="text-sm capitalize">{d.lifecycle} · {d.condition}</p><p className="text-xs">{d.checked_at?'Last staff check: '+pakistanClassTime(d.checked_at)+' PKT':'No recorded check'}</p>{manager&&<Button variant="outline" onClick={edit}>Edit equipment</Button>}
 {d.lifecycle!=='retired'&&<details><summary className="cursor-pointer py-2 text-sm font-semibold">Record condition</summary><div className="space-y-2"><label className="block text-sm">Observation<select className="mt-1 block min-h-11 w-full rounded border bg-background p-2" value={condition} onChange={e=>setCondition(e.target.value as 'working'|'issue')}><option value="working">Working when checked</option><option value="issue">Issue observed</option></select></label><label className="block text-sm">Equipment note<textarea className="mt-1 block w-full rounded border bg-background p-2" maxLength={500} value={note} onChange={e=>setNote(e.target.value)} placeholder="Equipment issue only; no learner details."/></label><Button disabled={condition==='issue'&&note.trim().length<5} onClick={()=>void observe(condition,note)}>Save observation</Button></div></details>}
 </article>;
}

function RoomReview({rows}:{rows:Device[]}){
 const [hybrid,setHybrid]=useState(true);
 const [now,check]=useState(()=>new Date());
 useEffect(()=>{const t=setInterval(()=>check(new Date()),30000);return()=>clearInterval(t)},[]);
 const rooms=roomChecks(rows,now,hybrid);
 return <details className="rounded-xl border p-3">
  <summary className="min-h-11 cursor-pointer py-2 font-bold">Room checks before teaching</summary>
  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={hybrid} onChange={e=>setHybrid(e.target.checked)}/>Include hybrid and recorded classes</label>
  <p className="text-sm">Based on today's Pakistan time reports. Refresh after a check. Test touch input, sound, student access and recording consent separately.</p>
  {!rooms.length&&<p className="py-2 font-semibold">No current equipment registered in this view.</p>}
  <div className="mt-3 grid gap-3 sm:grid-cols-2">{rooms.map(r=><div key={r.room} className="rounded-xl border p-3 text-sm">
    <strong>{r.room||'Unassigned room'} · {r.issues} reported issues</strong>
    <p>{r.missing.length?'Check '+r.missing.map(k=>deviceKinds[k]).join(', '):'Reports present. Rehearse the full setup before use.'}</p>
  </div>)}</div>
 </details>;
}
