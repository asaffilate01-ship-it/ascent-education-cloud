import {useMemo,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {matchesLocalSearch} from '@/lib/localSearch';
import {learnerModuleKey,type TeachingRosterRow,type LearningSummary} from '@/lib/learning/cohortLearning';
import type {LearningPlan} from '@/lib/tuitionLearning';

type Row=TeachingRosterRow&{plan:LearningPlan|null;summary:LearningSummary|null};
export default function CohortLearningDesk({rows,onOpen,onPrepare,disabled=false}:{rows:readonly Row[];onOpen:(id:string)=>void;onPrepare:(row:TeachingRosterRow)=>void;disabled?:boolean}){
 const [query,setQuery]=useState(''),[module,setModule]=useState(''),[filter,setFilter]=useState('all'),[page,setPage]=useState(0);
 const modules=useMemo(()=>[...new Map(rows.map(r=>[r.module_id,r.module_title])).entries()].sort((a,b)=>a[1].localeCompare(b[1])),[rows]);
 const totals=useMemo(()=>rows.reduce((total,row)=>{
  total.learners.add(row.student_id);if(row.plan)total.planned++;else total.missing++;
  if(row.summary){if(row.summary.awaitingReview)total.review++;if(row.summary.helpRequests)total.help++;if(row.summary.needsSupport||row.summary.withHints)total.support++;}
  return total;
 },{learners:new Set<string>(),planned:0,missing:0,review:0,help:0,support:0}),[rows]);
 const matches=rows.filter(row=>(!module||row.module_id===module)&&matchesLocalSearch(row.student_name+' '+row.module_title,query)&&(
 filter==='all'||filter==='missing'&&!row.plan||filter==='review'&&!!row.summary?.awaitingReview||filter==='help'&&!!row.summary?.helpRequests||filter==='support'&&!!(row.summary?.needsSupport||row.summary?.withHints)||filter==='independent'&&!!row.summary?.activities&&row.summary.independent===row.summary.activities
 ));
 const last=Math.max(0,Math.ceil(matches.length/20)-1),currentPage=Math.min(page,last);
 return <section aria-labelledby="cohort-learning-heading" className="my-4 min-w-0 space-y-4 rounded-2xl border bg-card p-3 sm:p-5">
 <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Shared teaching · individual progress</p><h2 id="cohort-learning-heading" className="mt-1 text-xl font-semibold">Cohort learning desk</h2><p className="mt-2 text-sm text-muted-foreground">Review active enrolled learners in assigned modules. Counts below are learner-module places, not grades or predicted pass rates. An unassessed activity is not a weakness.</p></div>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{[
 ['Distinct learners',totals.learners.size],['Plans recorded',totals.planned],['Plans missing',totals.missing],['Awaiting review',totals.review],['Help requested',totals.help],['Follow-up needed',totals.support]
 ].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p></div>)}</div>
 <div className="grid gap-3 md:grid-cols-3">
 <label className="min-w-0 text-sm font-medium">Find learner or module<Input type="search" maxLength={120} className="mt-1 min-h-11" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
 <label className="min-w-0 text-sm font-medium">Teaching module<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={module} onChange={e=>{setModule(e.target.value);setPage(0);}}><option value="">All assigned modules</option>{modules.map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label>
 <label className="min-w-0 text-sm font-medium">Learner priority<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>{[['all','All learner-module places'],['missing','No plan yet'],['review','Awaiting review'],['help','Requested tutor help'],['support','Needs reinforcement'],['independent','All assigned practice independent']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 </div>
 <p role="status" className="text-sm text-muted-foreground">{matches.length} of {rows.length} learner-module places shown</p>
 {!matches.length?<p className="rounded-xl border p-4 text-sm">{rows.length?'No learners match these filters.':'No active learners were returned for your assigned teaching modules.'}</p>:<div className="grid gap-3 lg:grid-cols-2">{matches.slice(currentPage*20,currentPage*20+20).map(row=><article key={learnerModuleKey(row.student_id,row.module_id)} className="min-w-0 rounded-xl border p-4 [overflow-wrap:anywhere]">
 <p className="text-xs text-muted-foreground">{row.module_title}</p><h3 className="mt-1 font-semibold">{row.student_name}</h3>
 {row.summary?<><p className="mt-2 text-sm">{row.summary.independent} of {row.summary.activities} assigned activities independently demonstrated</p><p className="mt-1 text-xs text-muted-foreground">{row.summary.needsSupport} need support · {row.summary.withHints} with hints · {row.summary.awaitingReview} awaiting review · {row.summary.unattempted} unattempted</p>
 {row.summary.helpRequests>0&&<p className="mt-2 text-sm font-medium">Tutor help requested ({row.summary.helpRequests})</p>}
 <p className="mt-2 text-sm">{row.summary.next?'Next practice: '+row.summary.next.skill:row.summary.awaitingReview?'Review pending learner work first.':row.summary.activities?'Review retention and set the next challenge.':'Record a diagnostic and assign the first activity.'}</p></>:<p className="mt-2 text-sm">No individual plan recorded. Agree a goal before assigning practice.</p>}
 <Button variant="outline" size="sm" disabled={disabled} className="mt-3 min-h-11 w-full sm:w-auto" onClick={()=>row.plan?onOpen(row.plan.id):onPrepare(row)}>{row.plan?'Open individual plan':'Prepare individual plan'}</Button>
 </article>)}</div>}
 {matches.length>20&&<nav aria-label="Cohort learner pages" className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous learners</Button><span className="text-sm">Page {currentPage+1} of {last+1}</span><Button variant="outline" disabled={currentPage>=last} onClick={()=>setPage(currentPage+1)}>Next learners</Button></nav>}
 </section>;
}
