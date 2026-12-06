import {useEffect,useRef,useState} from 'react';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {canPrepareSharedObjective,readReviewedObjectives} from '@/lib/learning/reviewedObjectiveQueries';
import {objectiveFingerprint,practiceApproaches,type PracticeApproach,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';
import {matchesLocalSearch} from '@/lib/localSearch';
type Props={moduleId:string;mode:'group'|'individual';initialObjective?:string;disabled?:boolean;onApply:(entry:TeachingObjective,approach:PracticeApproach)=>void};
export default function ReviewedObjectivePicker(props:Props){
 const {user,loading}=useAuth();
 if(loading||!canPrepareSharedObjective(user,props.moduleId))return null;
 return <Picker key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,props.moduleId,props.initialObjective])} {...props}/>;
}
function Picker({moduleId,mode,initialObjective,disabled=false,onApply}:Props){
 const {user}=useAuth();
 const [open,setOpen]=useState(false),[revision,setRevision]=useState(0),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const [state,setState]=useState<{rows:TeachingObjective[];loading:boolean;error:boolean}>({rows:[],loading:false,error:false});
 const [selected,setSelected]=useState(''),[approach,setApproach]=useState<PracticeApproach>('guided');
 const generation=useRef(0);
 useEffect(()=>{
  if(!open||!user)return;
  const token=++generation.current;let active=true;const current=()=>active&&token===generation.current;
  setState({rows:[],loading:true,error:false});setSelected('');
  void readReviewedObjectives(user,moduleId,current).then(rows=>{
   if(!current())return;
   setState({rows,loading:false,error:false});
   if(initialObjective&&rows.some(row=>row.objective.id===initialObjective))setSelected(initialObjective);
  }).catch(()=>{if(current())setState({rows:[],loading:false,error:true});});
  return()=>{active=false;};
 },[open,revision,user?.id,user?.tenantId,user?.role,moduleId,initialObjective]);
 const entry=state.rows.find(row=>row.objective.id===selected);
 const visible=state.rows.filter(row=>matchesLocalSearch([row.syllabus.subject,row.syllabus.awarding_body,row.syllabus.specification_version,row.objective.objective_code,row.objective.topic,row.objective.objective_text].join(' '),query));
 const last=Math.max(0,Math.ceil(visible.length/12)-1),currentPage=Math.min(page,last);
 return <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-4 space-y-3" aria-label="Reviewed shared curriculum objectives">
 <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">Shared curriculum objective</h3><p className="mt-1 text-sm text-muted-foreground">Select an objective approved for local tuition in your assigned module. A source review is not external accreditation.</p></div><Button type="button" variant="outline" disabled={disabled} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close objective picker':'Choose reviewed objective'}</Button></div>
 {open&&<>
 {state.loading?<p role="status">Checking assigned module and reviewed objectives…</p>:state.error?<p role="alert" className="text-sm text-destructive">Reviewed curriculum evidence could not be verified. You can retry or prepare a manual activity without a curriculum reference.</p>:!state.rows.length?<p className="text-sm text-muted-foreground">No approved-for-tuition objectives are visible for this module. Ask academic management to review the syllabus first.</p>:<>
 <label className="block text-sm font-medium">Find a reviewed objective<Input type="search" maxLength={120} className="mt-1" value={query} disabled={disabled} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
 <p role="status" className="text-xs text-muted-foreground">{visible.length} of {state.rows.length} objectives shown</p>
 <div role="group" aria-label="Choose one curriculum objective" className="grid gap-2 sm:grid-cols-2">
 {visible.slice(currentPage*12,currentPage*12+12).map(row=><button key={row.objective.id} type="button" disabled={disabled} aria-pressed={selected===row.objective.id} className={`min-w-0 rounded-lg border p-3 text-left [overflow-wrap:anywhere] ${selected===row.objective.id?'border-primary bg-primary/5':'hover:bg-muted/40'}`} onClick={()=>setSelected(row.objective.id)}><span className="block text-sm font-semibold">{row.objective.objective_code} — {row.objective.topic}</span><span className="mt-1 block text-xs text-muted-foreground">{row.syllabus.subject} · {row.syllabus.specification_version}</span></button>)}
 </div>
 {visible.length>12&&<nav aria-label="Objective pages" className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={disabled||currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous objectives</Button><span className="text-sm">Page {currentPage+1} of {last+1}</span><Button type="button" variant="outline" disabled={disabled||currentPage===last} onClick={()=>setPage(currentPage+1)}>Next objectives</Button></nav>}
 {entry&&<div key={objectiveFingerprint(entry)} className="space-y-3 rounded-lg border p-3 [overflow-wrap:anywhere]"><p className="text-sm font-medium">{entry.syllabus.awarding_body} · {entry.syllabus.examination} · {entry.syllabus.specification_version}</p><p className="text-sm whitespace-pre-wrap">{entry.objective.objective_text}</p>{entry.objective.requires_supervised_practical&&<p className="text-sm font-medium">Supervised practical evidence is required. Written practice alone is not sufficient.</p>}
 {mode==='individual'&&<><label className="block text-sm font-medium">Practice approach<select className="mt-1 block min-h-11 w-full rounded-md border bg-background p-2" value={approach} disabled={disabled} onChange={e=>setApproach(e.target.value as PracticeApproach)}>{Object.entries(practiceApproaches).map(([value,option])=><option key={value} value={value}>{option.label}</option>)}</select></label><p className="text-sm text-muted-foreground">{practiceApproaches[approach].guidance}</p></>}
 <Button type="button" disabled={disabled} onClick={()=>onApply(entry,approach)}>{mode==='group'?'Prepare group lesson draft':'Use objective for individual practice'}</Button><p className="text-xs text-muted-foreground">This prepares editor content only. A tutor must write the actual teaching activity and explicitly save it.</p></div>}
 </>}
 <Button type="button" variant="outline" disabled={disabled||state.loading} onClick={()=>{setState({rows:[],loading:true,error:false});setSelected('');setPage(0);setRevision(n=>n+1);}}>Refresh reviewed objectives</Button>
 </>}
 </section>;
}
