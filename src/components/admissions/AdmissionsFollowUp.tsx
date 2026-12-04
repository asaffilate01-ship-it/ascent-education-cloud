import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {admissionsPath,applicationReviewAction} from '@/lib/admissionsNavigation';
import {FOLLOW_UP_HOURS,followUpQueue,matchesFollowUp,type FollowUpRecord,type FollowUpBucket} from '@/lib/admissionsFollowUp';
type Row=FollowUpRecord&{student_name:string;programme_name:string|null};
const filters:{id:FollowUpBucket;label:string}[]=[{id:'all',label:'All early-stage'},{id:'new',label:'New leads'},{id:'aging',label:'48+ hours'},{id:'unassigned',label:'Unassigned'},{id:'unknown',label:'Timestamp unavailable'}];
export default function AdmissionsFollowUp({rows,tenant,search}:{rows:readonly Row[];tenant:string;search:string}){
 const [filter,setFilter]=useState<FollowUpBucket>('all');
 const [page,setPage]=useState(0);
 const queue=followUpQueue(rows,tenant,Date.now());
 const visible=queue.filter(row=>matchesFollowUp(row,filter));
 const pages=Math.max(1,Math.ceil(visible.length/10));
 const current=Math.min(page,pages-1);
 return <section className="mb-5 min-w-0 rounded-xl border bg-card p-4 sm:p-5 space-y-4" aria-labelledby="follow-up-heading">
  <div><h2 id="follow-up-heading" className="text-lg font-semibold">Admissions follow-up priorities</h2><p className="mt-1 text-sm text-muted-foreground">Review early-stage applications in the loaded centre records. The {FOLLOW_UP_HOURS}-hour threshold is a suggested internal review priority, not an agreed response deadline.</p></div>
  <div role="group" aria-label="Follow-up priority filters" className="flex flex-wrap gap-2">{filters.map(f=><Button key={f.id} type="button" aria-pressed={filter===f.id} variant={filter===f.id?'default':'outline'} className="min-h-11 whitespace-normal" onClick={()=>{setFilter(f.id);setPage(0);}}>{f.label} ({queue.filter(r=>matchesFollowUp(r,f.id)).length})</Button>)}</div>
  <p role="status" className="text-sm text-muted-foreground">{visible.length} matching records · Categories can overlap.</p>
  {!visible.length?<p className="text-sm text-muted-foreground">No matching early-stage records in this centre.</p>:<div className="divide-y">{visible.slice(current*10,current*10+10).map(({application,hours,aging,unassigned,basis})=><article key={application.id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div className="min-w-0 flex-1 break-words"><h3 className="text-sm font-semibold">{application.student_name}</h3><p className="mt-1 text-sm">{application.programme_name||'Programme to confirm'} · {application.stage.replace(/_/g,' ')}</p><p className="mt-1 text-sm text-muted-foreground">{hours===null?'Record timestamp unavailable':hours+' hours since '+(basis==='created'?'creation':'last recorded update')}{aging?' · Review priority':''}</p><p className="mt-1 text-xs text-muted-foreground">Counsellor: {unassigned?'Unassigned':application.counsellor}</p></div><Button asChild variant="outline"><Link to={admissionsPath(applicationReviewAction(application.stage).path,search,application.id)} aria-label={'Review follow-up for '+application.student_name}>Review application</Link></Button></article>)}</div>}
  {pages>1&&<nav className="flex flex-wrap items-center gap-3" aria-label="Follow-up pages"><Button variant="outline" disabled={current===0} onClick={()=>setPage(current-1)}>Previous</Button><span className="text-sm">Page {current+1} of {pages}</span><Button variant="outline" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Next</Button></nav>}
  <p className="text-xs text-muted-foreground">Record updates may be unrelated to contact. Confirm previous communications and any agreed follow-up dates before acting. Nothing is sent, assigned or scheduled automatically.</p>
 </section>;
}
