import {useState,useRef,useEffect} from 'react';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
type Evidence={status:'not_requested'|'queued'|'processing'|'complete'|'failed';error_code:string|null;imported_at:string|null;rows:{student_id:string;name:string;seconds:number|null}[]};
function parse(value:unknown):Evidence{
 const r=value as Evidence;
 if(!r||!['not_requested','queued','processing','complete','failed'].includes(r.status)||!Array.isArray(r.rows)||r.rows.some(x=>!x||typeof x.student_id!=='string'||typeof x.name!=='string'||(x.seconds!==null&&(!Number.isSafeInteger(x.seconds)||x.seconds<0)))||new Set(r.rows.map(x=>x.student_id)).size!==r.rows.length)throw Error('Unverified evidence');
 return r;
}
export default function TeamsAttendanceEvidence({sessionId,ended,meetingReady}:{sessionId:string;ended:boolean;meetingReady:boolean}){
 return <EvidencePanel key={sessionId} sessionId={sessionId} ended={ended} meetingReady={meetingReady}/>;
}
function EvidencePanel({sessionId,ended,meetingReady}:{sessionId:string;ended:boolean;meetingReady:boolean}){
 const [data,setData]=useState<Evidence|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;}},[]);
 async function run(request:boolean){
  if(lock.current||(request&&(!ended||!meetingReady||!data||data.status==='queued'||data.status==='processing')))return;lock.current=true;setBusy(true);setError('');setNotice('');setData(null);
  try{
   if(request){
    const q=await db.rpc('request_uni_teams_attendance',{p_session:sessionId});
    if(q.error||q.data!==sessionId)throw Error('Unconfirmed request');
    if(mounted.current)setNotice('Import requested. A configured Microsoft worker must retrieve the report.');
   }
   const r=await db.rpc('get_uni_teams_attendance',{p_session:sessionId});
   if(r.error)throw Error('Evidence unavailable');
   const verified=parse(r.data);if(mounted.current)setData(verified);
  }catch{if(mounted.current)setError('Attendance evidence could not be verified. Refresh to check the current import status.');}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 return <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3">
 <h2 className="font-semibold">Microsoft Teams attendance evidence</h2>
 <p className="text-sm text-muted-foreground">Retrieve matched institutional attendance intervals after the lesson. Missing evidence does not mean absence. Imported minutes never change attendance marks automatically.</p>
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void run(false)}>Check Teams attendance evidence</Button><Button disabled={busy||!ended||!meetingReady||!data||data?.status==='queued'||data?.status==='processing'} onClick={()=>void run(true)}>Request attendance import</Button></div>
 {!meetingReady&&<p role="status" className="text-sm">A verified Teams meeting and connected Microsoft organiser are required. Physical attendance and the lesson register remain separate.</p>}
 {!ended&&<p className="text-xs">Available after the scheduled lesson ends.</p>}
 {meetingReady&&ended&&!data&&!busy&&<p className="text-xs">Check the current evidence status before requesting an import.</p>}
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 {data&&<><p className="text-sm font-medium">Import status: {data.status.replace(/_/g,' ')}{data.error_code?' · '+data.error_code.replace(/_/g,' '):''}</p>
 {data.imported_at&&<p className="text-xs text-muted-foreground">Last successful evidence snapshot (may predate the latest request).</p>}
 {data.rows.length?<ul className="divide-y rounded-lg border">{data.rows.map(row=><li className="flex flex-wrap justify-between gap-2 p-3 text-sm" key={row.student_id}><span>{row.name}</span><span>{row.seconds===null?'No matched evidence':Math.floor(row.seconds/60)+' min '+row.seconds%60+' sec'}</span></li>)}</ul>:<p className="text-sm">No eligible remote learners in this roster.</p>}
 </>}
 </section>;
}
