import {useEffect,useMemo,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {matchesLocalSearch} from '@/lib/localSearch';
import {starterAreas} from '@/lib/learning/courseStarters';
import {januaryPreparationRows,preparationKinds,preparationTotals,type PreparationKind} from '@/lib/learning/januaryPreparationCoverage';
import JanuaryWorksheetLibrary from './JanuaryWorksheetLibrary';

export default function JanuaryPreparationDesk(){
 const [open,setOpen]=useState(false);
 return <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5" aria-labelledby="january-preparation-title">
  <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">January teaching preparation</p><h2 id="january-preparation-title" className="mt-1 text-xl font-semibold">Original lesson resource planner</h2><p className="mt-2 text-sm text-muted-foreground">Find the next resource to prepare or review. Source-library coverage is separate from actual centre delivery and academic approval.</p></div><Button type="button" variant="outline" className="min-h-11" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close resource planner':'Open resource planner'}</Button></div>
  {open&&<Planner/>}
 </section>;
}
function Planner(){
 const rows=useMemo(()=>{try{return januaryPreparationRows();}catch{return null;}},[]);
 const [area,setArea]=useState('all'),[week,setWeek]=useState('all'),[query,setQuery]=useState(''),[gap,setGap]=useState('all'),[page,setPage]=useState(0),[selected,setSelected]=useState('');
 const selectedHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(selected)selectedHeading.current?.focus();},[selected]);
 if(!rows)return <p role="alert" className="mt-4 text-sm">The source reference inventory could not be verified. No resource counts are shown.</p>;
 const scoped=rows.filter(row=>(area==='all'||row.area===area)&&(week==='all'||String(row.week)===week));
 const totals=preparationTotals(scoped);
 const matches=scoped.filter(row=>matchesLocalSearch([row.title,row.moduleHint,row.scope,row.id].join(' '),query)&&(gap==='all'||(gap==='any'?preparationKinds.some(k=>!row.resources[k.id]):!row.resources[gap as PreparationKind])));
 const pages=Math.max(1,Math.ceil(matches.length/8)),current=Math.min(page,pages-1);
 const reset=()=>{setPage(0);setSelected('');};
 return <div className="mt-4 space-y-4">
  <p className="text-xs text-muted-foreground">These are original bundled draft resources, not secure examination materials, actual teaching records, accredited syllabus coverage or evidence of learner access. Some resources are optional depending on the approved teaching plan.</p>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <label className="min-w-0 text-sm font-medium">Preparation study area<select value={area} onChange={e=>{setArea(e.target.value);reset();}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2"><option value="all">All areas</option>{starterAreas.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
   <label className="min-w-0 text-sm font-medium">Preparation week<select value={week} onChange={e=>{setWeek(e.target.value);reset();}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2"><option value="all">All proposed weeks</option>{Array.from({length:8},(_,i)=>i+1).map(n=><option key={n} value={n}>Week {n}</option>)}</select></label>
   <label className="min-w-0 text-sm font-medium">Find a lesson reference<input type="search" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);reset();}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"/></label>
   <label className="min-w-0 text-sm font-medium">Resource preparation gaps<select value={gap} onChange={e=>{setGap(e.target.value);reset();}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2"><option value="all">All resources</option><option value="any">At least one resource missing</option>{preparationKinds.map(k=><option key={k.id} value={k.id}>Missing {k.label.toLowerCase()}</option>)}</select></label>
  </div>
  <div aria-label="Source resource coverage" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">{preparationKinds.map(k=><div key={k.id} className="min-w-0 rounded-xl border bg-background p-3"><p className="text-xs text-muted-foreground">{k.label}</p><p className="mt-1 font-semibold text-lg tabular-nums">{totals[k.id]} / {scoped.length}</p><p className="text-xs text-muted-foreground">{scoped.length-totals[k.id]} not authored</p><progress aria-label={k.label+' source coverage'} className="mt-2 block h-2 w-full accent-primary" max={Math.max(1,scoped.length)} value={totals[k.id]}/></div>)}</div>
  <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm text-muted-foreground">{matches.length} matching lessons · {scoped.length} in selected area and week</p>{(area!=='all'||week!=='all'||query||gap!=='all')&&<Button type="button" variant="ghost" onClick={()=>{setArea('all');setWeek('all');setQuery('');setGap('all');reset();}}>Clear preparation filters</Button>}</div>
  {!matches.length?<p className="rounded-lg border p-3 text-sm">No lesson matches these preparation filters.</p>:<div className="grid gap-3 lg:grid-cols-2">{matches.slice(current*8,current*8+8).map(row=><article key={row.id} className="min-w-0 rounded-xl border bg-background p-3 sm:p-4 [overflow-wrap:anywhere]" aria-label={'Preparation: '+row.title}><p className="text-xs text-muted-foreground">Proposed week {row.week} · {row.moduleHint}</p><h3 className="mt-1 font-semibold text-sm">{row.title}</h3><p className="mt-1 text-xs text-muted-foreground">{row.scope}</p><dl className="mt-3 grid grid-cols-2 gap-2 text-xs">{preparationKinds.map(k=><div key={k.id} className="rounded-lg bg-muted/40 p-2"><dt>{k.label}</dt><dd className="mt-1 font-medium">{row.resources[k.id]?'Draft available':'Not authored'}</dd></div>)}</dl><Button type="button" variant="outline" className="mt-3 min-h-11 w-full sm:w-auto" disabled={!row.resources.worksheet} onClick={()=>setSelected(row.id)} aria-pressed={selected===row.id}>Preview companion resources<span className="sr-only"> for {row.title}</span></Button></article>)}</div>}
  {pages>1&&<nav aria-label="Preparation planner pages" className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={current===0} onClick={()=>{setPage(current-1);setSelected('');}}>Previous lessons</Button><span className="text-sm">Page {current+1} of {pages}</span><Button type="button" variant="outline" disabled={current+1>=pages} onClick={()=>{setPage(current+1);setSelected('');}}>Next lessons</Button></nav>}
  {selected&&<section aria-label="Selected resource preparation" className="min-w-0 space-y-2 rounded-xl border p-3 sm:p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 ref={selectedHeading} tabIndex={-1} className="font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">Prepare selected lesson resources</h3><Button type="button" variant="outline" onClick={()=>setSelected('')}>Close selected resources</Button></div><JanuaryWorksheetLibrary key={selected} initialLessonId={selected}/></section>}
 </div>;
}
