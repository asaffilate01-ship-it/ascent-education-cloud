import {useMemo,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {matchesLocalSearch} from '@/lib/localSearch';
import {revisionCategory,revisionLabels,retentionIntervalDays,revisionPriorityTotals,type RevisionPriority,type RevisionKind} from '@/lib/learning/revisionPriorities';

const learnerGuidance:Record<RevisionKind,string>={
 help_requested:'Your request for help is awaiting the tutor. Review the original task; do not submit another attempt until it has been reviewed.',
 awaiting_review:'Your tutor still needs to review this attempt. Continue with another assigned activity if one is available.',
 verify_evidence:'Ask your tutor to check the recorded practice and review dates before relying on a suggested next activity.',
 reinforcement:'Read the tutor feedback, revisit the example and explain your revised working. Ask for help when needed.',
 guided_practice:'Review the hints and try a similar explanation or worked example without relying on them.',
 retention_due:'Try recalling the method without looking at the earlier answer. Ask your tutor to check a fresh demonstration.',
 new_practice:'Open the tutor-assigned instructions and complete the activity. Ask for help if needed.',
 retention_upcoming:'You previously demonstrated this activity independently. Plan a short recall check around the suggested revisit time.',
};
const tutorGuidance:Record<RevisionKind,string>={
 help_requested:'Read the learner’s help request and provide targeted support before reviewing the attempt.',
 awaiting_review:'Review the submitted evidence and record an observed outcome with individual feedback.',
 verify_evidence:'Check the stored evidence and timestamps before recommending further practice.',
 reinforcement:'Review the misconception and prepare an appropriate reinforcement activity for this learner.',
 guided_practice:'Use the reviewed hints to prepare a fresh guided example, then check independent understanding.',
 retention_due:'Consider a short independent recall check or a new application of the same skill.',
 new_practice:'Check that the learner can access the activity and understands the instructions.',
 retention_upcoming:'Consider a future recall check; no deadline or class has been booked.',
};
type Props={rows:readonly RevisionPriority[];teacher:boolean;moduleTitle:(id:string)=>string;learnerName:(student:string,module:string)=>string;onOpen:(planId:string,taskId:string)=>void;disabled?:boolean};
export default function RevisionPriorityDesk({rows,teacher,moduleTitle,learnerName,onOpen,disabled=false}:Props){
 const [open,setOpen]=useState(!teacher),[filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const totals=useMemo(()=>revisionPriorityTotals(rows),[rows]);
 const matches=rows.filter(row=>(filter==='all'||filter==='due'&&row.kind==='retention_due'||revisionCategory(row.kind)===filter)&&matchesLocalSearch([row.task.skill,moduleTitle(row.plan.module_id),teacher?learnerName(row.plan.student_id,row.plan.module_id):'',revisionLabels[row.kind]].join(' '),query));
 const last=Math.max(0,Math.ceil(matches.length/10)-1),currentPage=Math.min(page,last);
 return <section aria-labelledby="revision-priority-heading" className="my-4 min-w-0 space-y-4 rounded-2xl border bg-card p-3 sm:p-5">
 <div className="flex flex-wrap items-start justify-between gap-3">
 <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{teacher?'Individual support across assigned modules':'Plan your next learning session'}</p>
 <h2 id="revision-priority-heading" className="mt-1 text-xl font-semibold">{teacher?'Practice and intervention queue':'My practice and revision'}</h2>
 <p className="mt-2 text-sm text-muted-foreground">Based on recorded formative activities and tutor reviews, not official grades, exam readiness or a prediction of success. The suggested retention check is {retentionIntervalDays} days after the latest independent review; it is a local planning default, not a compulsory deadline.</p></div>
 {teacher&&<Button variant="outline" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Hide practice queue':'Open practice queue'}</Button>}
 </div>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Practice priority totals">{[
 ['Needs tutor attention',totals.tutor],['New or follow-up practice',totals.practice],['Suggested checks now',totals.revisitNow],['All retention suggestions',totals.revision]
 ].map(([label,n])=><div key={label} className="min-w-0 rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{n}</p></div>)}</div>
 {open&&<>
 <div className="grid gap-3 sm:grid-cols-2">
 <label className="min-w-0 text-sm font-medium">Find practice activity<Input type="search" className="mt-1 min-h-11" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
 <label className="min-w-0 text-sm font-medium">Practice priority<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>{[['all','All assigned activities'],['tutor','Tutor attention'],['practice','New and follow-up practice'],['due','Retention checks suggested now'],['revision','All suggested retention checks']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 </div>
 <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm text-muted-foreground">{matches.length} of {totals.total} assigned practice activities shown</p>{(query||filter!=='all')&&<Button variant="outline" onClick={()=>{setQuery('');setFilter('all');setPage(0);}}>Clear practice filters</Button>}</div>
 {!matches.length?<p className="rounded-lg border p-3 text-sm">{rows.length?'No activities match these filters.':'No assigned practice activities are available in the verified plans.'}</p>:<div className="grid gap-3 lg:grid-cols-2">{matches.slice(currentPage*10,currentPage*10+10).map(row=><article key={row.task.id} className="min-w-0 rounded-xl border p-3 sm:p-4 [overflow-wrap:anywhere]">
 <p className="text-xs text-muted-foreground">{moduleTitle(row.plan.module_id)}{teacher?' · '+learnerName(row.plan.student_id,row.plan.module_id):''}</p>
 <h3 className="mt-1 font-semibold">{row.task.skill}</h3>
 <p className="mt-2 text-sm font-medium">{revisionLabels[row.kind]}</p>
 <p className="mt-1 text-sm text-muted-foreground">{(teacher?tutorGuidance:learnerGuidance)[row.kind]}</p>
 {row.revisitAt!==null&&<p className="mt-2 text-xs">Suggested revisit: <time dateTime={new Date(row.revisitAt).toISOString()}>{new Date(row.revisitAt).toLocaleString('en-PK',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'})} (Pakistan time)</time></p>}
 <Button variant="outline" className="mt-3 min-h-11 w-full sm:w-auto" disabled={disabled} onClick={()=>onOpen(row.plan.id,row.task.id)}>Open practice record<span className="sr-only"> for {row.task.skill}</span></Button>
 </article>)}</div>}
 {matches.length>10&&<nav aria-label="Practice priority pages" className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous activities</Button><span className="text-sm">Page {currentPage+1} of {last+1}</span><Button variant="outline" disabled={currentPage===last} onClick={()=>setPage(currentPage+1)}>Next activities</Button></nav>}
 </>}
 </section>;
}
