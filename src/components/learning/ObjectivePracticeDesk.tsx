import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {matchesLocalSearch} from '@/lib/localSearch';
import {canPrepareSharedObjective} from '@/lib/learning/reviewedObjectiveQueries';
import {readObjectivePracticeEvidence} from '@/lib/learning/objectivePracticeQueries';
import {objectiveEvidenceLabels,type ObjectiveEvidenceKind} from '@/lib/learning/objectivePracticeEvidence';
type Evidence=Awaited<ReturnType<typeof readObjectivePracticeEvidence>>;
export default function ObjectivePracticeDesk({moduleId}:{moduleId:string}){
 const {user,loading}=useAuth();
 if(loading||!canPrepareSharedObjective(user,moduleId))return null;
 return <Desk key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,moduleId])} moduleId={moduleId}/>;
}
function Desk({moduleId}:{moduleId:string}){
 const {user}=useAuth();
 const [revision,setRevision]=useState(0),[state,setState]=useState<{data:Evidence|null;loading:boolean;error:boolean}>({data:null,loading:true,error:false});
 const [objective,setObjective]=useState(''),[objectiveSearch,setObjectiveSearch]=useState(''),[objectivePage,setObjectivePage]=useState(0),[learnerSearch,setLearnerSearch]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(0);
 useEffect(()=>{
  if(!user)return;
  let active=true;const current=()=>active;
  setState({data:null,loading:true,error:false});
  void readObjectivePracticeEvidence(user,moduleId,current).then(data=>{
   if(!active)return;
   setState({data,loading:false,error:false});
   setObjective(old=>data.objectives.some(e=>e.objective.id===old)?old:data.objectives[0]?.objective.id||'');
  }).catch(()=>{if(active)setState({data:null,loading:false,error:true});});
  return()=>{active=false;};
 },[user?.id,user?.tenantId,user?.role,moduleId,revision]);
 const data=state.data,entry=data?.objectives.find(e=>e.objective.id===objective);
 const objectives=data?.objectives.filter(e=>matchesLocalSearch([e.objective.objective_code,e.objective.topic,e.syllabus.subject,e.syllabus.specification_version,e.syllabus.awarding_body].join(' '),objectiveSearch))||[];
 const lastObjectivePage=Math.max(0,Math.ceil(objectives.length/12)-1),currentObjectivePage=Math.min(lastObjectivePage,objectivePage);
 const rows=useMemo(()=>data?.index.rowsFor(objective)||[],[data,objective]);
 const counts=useMemo(()=>rows.reduce((map,row)=>{map[row.kind]=(map[row.kind]||0)+1;return map;},{} as Partial<Record<ObjectiveEvidenceKind,number>>),[rows]);
 const matches=rows.filter(row=>(status==='all'||row.kind===status)&&matchesLocalSearch(row.learner.student_name,learnerSearch));
 const lastPage=Math.max(0,Math.ceil(matches.length/15)-1),currentPage=Math.min(page,lastPage);
 return <section aria-label="Curriculum objective practice evidence" className="mt-4 min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:p-4 [overflow-wrap:anywhere]">
 <div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-semibold">Objective-by-objective practice evidence</h4><p className="mt-1 text-sm text-muted-foreground">Compare current approved-for-tuition objective references with individual assigned practice. This is not a formal mastery decision, grade, external approval or proof of supervised competence.</p></div><Button variant="outline" size="sm" disabled={state.loading} onClick={()=>{setState({data:null,loading:true,error:false});setRevision(n=>n+1);}}>Refresh objective evidence</Button></div>
 {state.loading?<p role="status">Verifying curriculum and active learner evidence…</p>:state.error?<p role="alert" className="text-sm text-destructive">Objective practice evidence could not be fully verified. No partial learner counts are shown. Refresh to retry.</p>:data&&<>
 <p className="text-sm font-medium">{data.rosterCount} active learner-module places · {data.objectives.length} current reviewed objectives</p>
 {data.index.unmatchedReferences>0&&<p className="rounded-lg border p-3 text-xs">{data.index.unmatchedReferences} curriculum-referenced practice records do not match the current objective text and version. These are excluded from the matching counts; review the original activity and source separately.</p>}
 {!data.objectives.length?<p className="text-sm text-muted-foreground">No reviewed objectives are visible. Ask academic management to review the module syllabus.</p>:<>
 <label className="block text-sm font-medium">Find objective for evidence<Input type="search" className="mt-1 min-h-11" maxLength={120} value={objectiveSearch} onChange={e=>{setObjectiveSearch(e.target.value);setObjectivePage(0);}}/></label>
 <p className="text-xs text-muted-foreground">{objectives.length} of {data.objectives.length} reviewed objectives match.</p>
 <div className="grid gap-2 sm:grid-cols-2">{objectives.slice(currentObjectivePage*12,currentObjectivePage*12+12).map(e=><button key={e.objective.id} type="button" aria-pressed={objective===e.objective.id} className={`min-w-0 rounded-lg border p-2 text-left text-sm ${objective===e.objective.id?'border-primary bg-primary/5':'hover:bg-muted/40'}`} onClick={()=>{setObjective(e.objective.id);setStatus('all');setLearnerSearch('');setPage(0);}}><span className="block font-medium">{e.objective.objective_code} — {e.objective.topic}</span><span className="text-xs text-muted-foreground">{e.syllabus.subject} · {e.syllabus.specification_version}</span></button>)}</div>
 {!objectives.length&&<p className="text-sm">No reviewed objectives match the search.</p>}
 {objectives.length>12&&<nav aria-label="Evidence objective pages" className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" disabled={currentObjectivePage===0} onClick={()=>setObjectivePage(currentObjectivePage-1)}>Previous objectives</Button><span className="text-sm">Page {currentObjectivePage+1} of {lastObjectivePage+1}</span><Button size="sm" variant="outline" disabled={currentObjectivePage===lastObjectivePage} onClick={()=>setObjectivePage(currentObjectivePage+1)}>Next objectives</Button></nav>}
 {entry&&<div className="space-y-3 rounded-lg border p-3"><h5 className="text-sm font-semibold">Selected objective: {entry.objective.objective_code} — {entry.objective.topic}</h5><p className="text-xs text-muted-foreground">{entry.syllabus.awarding_body} · {entry.syllabus.specification_version}</p><p className="text-sm whitespace-pre-wrap">{entry.objective.objective_text}</p>
 {entry.objective.requires_supervised_practical&&<p className="text-sm font-medium">Supervised practical evidence required; written practice cannot establish practical competence.</p>}
 <div className="grid gap-2 sm:grid-cols-2" aria-label="Selected objective learner counts">{Object.entries(objectiveEvidenceLabels).map(([key,label])=><div key={key} className="flex items-start justify-between gap-2 rounded-md bg-muted/40 p-2"><span className="text-xs">{label}</span><strong className="text-sm tabular-nums">{counts[key as ObjectiveEvidenceKind]||0}</strong></div>)}</div>
 <p className="text-xs text-muted-foreground">Each learner counts once for this objective. Only exact current text references in the existing learning activity records are matched. Manual or outdated references are not interpreted as evidence of this objective.</p>
 <label className="block text-sm font-medium">Find enrolled learner<Input type="search" className="mt-1 min-h-11" maxLength={120} value={learnerSearch} onChange={e=>{setLearnerSearch(e.target.value);setPage(0);}}/></label>
 <label className="block text-sm font-medium">Objective evidence status<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">All learner statuses</option>{Object.entries(objectiveEvidenceLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <p role="status" className="text-xs text-muted-foreground">{matches.length} of {rows.length} enrolled learners shown for this objective</p>
 {!matches.length?<p className="text-sm">No enrolled learners match these filters.</p>:<div className="space-y-2">{matches.slice(currentPage*15,currentPage*15+15).map(row=><article key={row.learner.student_id} className="rounded-lg border p-3"><h6 className="text-sm font-semibold">{row.learner.student_name}</h6><p className="mt-1 text-sm">{objectiveEvidenceLabels[row.kind]}</p><p className="text-xs text-muted-foreground">{row.matching} matching activities · {row.independent} with latest independent evidence</p>{row.unmatchedReferences>0&&<p className="mt-1 text-xs">{row.unmatchedReferences} unmatched curriculum references across this plan</p>}
 <Button asChild variant="outline" size="sm" className="mt-3 min-h-11 w-full whitespace-normal sm:w-auto"><Link to={'/lecturer/learning-plans?'+new URLSearchParams({module:moduleId,objective,...(row.planId?{plan:row.planId,...(row.taskId?{task:row.taskId}:{})}:{student:row.learner.student_id})})}>{row.taskId?'Open priority practice':row.planId?'Open individual plan':'Prepare individual plan'}<span className="sr-only"> for {row.learner.student_name}</span></Link></Button>
 </article>)}</div>}
 {matches.length>15&&<nav aria-label="Objective learner pages" className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous learners</Button><span className="text-sm">Page {currentPage+1} of {lastPage+1}</span><Button size="sm" variant="outline" disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>Next learners</Button></nav>}
 <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to={'/lecturer/lessons?'+new URLSearchParams({module:moduleId,objective})}>Prepare group lesson for objective</Link></Button><Button asChild variant="outline"><Link to={'/lecturer/learning-plans?'+new URLSearchParams({module:moduleId,objective})}>Open module learning plans for objective</Link></Button></div>
 </div>}
 </>}
 </>}
 </section>;
}
