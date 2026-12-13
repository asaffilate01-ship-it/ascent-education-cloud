import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {starterAreas,type StarterArea} from '@/lib/learning/courseStarters';
import {januaryPackLessons,januaryTarget,januaryDraft,packReferenceLines} from '@/lib/learning/januaryTeachingPack';
import {matchesLocalSearch} from '@/lib/localSearch';
import type {Lesson} from '@/lib/structuredLessons';

type ExistingLesson=Pick<Lesson,'id'|'title'|'status'|'revision'|'body'>;
export default function CourseStarterPicker({disabled,onApply,existing=[],onOpenExisting}:{disabled:boolean;onApply:(draft:{title:string;body:string})=>void;existing?:readonly ExistingLesson[];onOpenExisting?:(id:string)=>void}){
 const [area,setArea]=useState<StarterArea>('school'),[selected,setSelected]=useState(''),[week,setWeek]=useState('all'),[query,setQuery]=useState(''),[missingOnly,setMissingOnly]=useState(false);
 const byReference=new Map<string,ExistingLesson[]>();
 for(const row of existing){
  if(row.status==='archived')continue;
  for(const ref of new Set(packReferenceLines(row.body))){
   const entries=byReference.get(ref)||[];entries.push(row);byReference.set(ref,entries);
  }
 }
 const areaItems=januaryPackLessons.filter(s=>s.area===area);
 const options=areaItems.filter(s=>(week==='all'||String(januaryTarget(s.id)?.week)===week)&&(!missingOnly||!byReference.has(s.id))&&matchesLocalSearch([s.title,s.objective,januaryTarget(s.id)?.moduleHint||''].join(' '),query));
 const matched=byReference.get(selected)||[];
 const choice=options.find(s=>s.id===selected);
 const draft=choice?januaryDraft(choice.id):null;
 const target=choice?januaryTarget(choice.id):undefined;
 return <details className="rounded-xl border bg-card p-3 sm:p-4 space-y-3">
  <summary className="min-h-11 cursor-pointer font-semibold">Original course starter library · {januaryPackLessons.length} lessons · January 2027 pack</summary>
  <p className="text-sm leading-relaxed text-muted-foreground">Choose an independent practice example for this module. These are original teaching starters, not approved board specifications, official examination papers or complete courses. A tutor must match the example to the correct module and learner level, review the material and remove the preparation marker before publication.</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="block min-w-0 text-sm font-medium">Starter study area<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={area} disabled={disabled} onChange={e=>{const next=starterAreas.find(a=>a.id===e.target.value);if(next){setArea(next.id);setSelected('');}}}>{starterAreas.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
   <label className="block min-w-0 text-sm font-medium">Starter lesson<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={selected} disabled={disabled} onChange={e=>setSelected(e.target.value)}><option value="">Choose a lesson</option>{options.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
  </div>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="block min-w-0 text-sm font-medium">Search lesson starters<input type="search" maxLength={120} value={query} disabled={disabled} onChange={e=>{setQuery(e.target.value);setSelected('');}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"/></label>
   <label className="block min-w-0 text-sm font-medium">Proposed teaching week<select value={week} disabled={disabled} onChange={e=>{setWeek(e.target.value);setSelected('');}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2"><option value="all">All proposed weeks</option>{Array.from({length:8},(_,i)=>i+1).map(n=><option key={n} value={n}>Week {n}</option>)}</select></label>
  </div>
  <div className="flex flex-wrap items-center justify-between gap-2"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={missingOnly} disabled={disabled} onChange={e=>{setMissingOnly(e.target.checked);setSelected('');}}/>Hide starters already recorded in this module</label>{(week!=='all'||query||missingOnly)&&<Button type="button" variant="ghost" disabled={disabled} onClick={()=>{setWeek('all');setQuery('');setMissingOnly(false);setSelected('');}}>Clear starter filters</Button>}</div>
  <p role="status" className="text-sm text-muted-foreground">{options.length} of {areaItems.length} proposed starters shown · {areaItems.filter(s=>byReference.has(s.id)).length} have a visible non-archived reference in this module. This is not an academic approval or complete syllabus count.</p>
  {options.length===0&&<p className="rounded-lg border p-3 text-sm">No starter matches these filters. Change the area, week or search.</p>}
  {choice&&draft&&target&&<article className="min-w-0 rounded-lg border p-3 [overflow-wrap:anywhere]" aria-label="Starter preview">
   <h3 className="font-semibold">{choice.title}</h3>
   <p className="mt-2 text-sm">{choice.objective}</p>
   <p className="mt-2 text-xs break-words">Proposed destination: {target.moduleHint} · intake week {target.week} · {target.scope}. {target.moduleCodes.length?`Provisioning template codes: ${target.moduleCodes.join(', ')}. Not verified live.`:'Actual module ID and syllabus evidence must be confirmed.'}</p>
   <p className="mt-2 text-xs text-muted-foreground">Check for earlier equivalent lessons, confirm this module and review the formative answer guide before release. Weeks 5–8 are continuation planning, not January calendar dates.</p>
   <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Preview teaching and practice</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{draft.body}</p></details>
   {matched.length===0?<Button type="button" className="mt-3 min-h-11 w-full sm:w-auto" disabled={disabled} onClick={()=>onApply(draft)}>Prepare editable draft</Button>:<div className="mt-3 space-y-2 rounded-lg border bg-background p-3">
    <p role="status" className="text-sm font-semibold">{matched.length===1?'A lesson with this reference is already recorded in this module.':'Multiple active lessons use this reference. Review the existing records before preparing another.'}</p>
    {matched.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-words text-sm">{row.title} · {row.status} · version {row.revision}</span>{onOpenExisting&&<Button type="button" variant="outline" className="min-h-11" disabled={disabled} onClick={()=>onOpenExisting(row.id)}>Open existing lesson<span className="sr-only">: {row.title}</span></Button>}</div>)}
   </div>}
   <p className="mt-2 text-xs text-muted-foreground">Nothing is saved or published until you explicitly use the lesson editor controls.</p>
  </article>}
 </details>;
}
