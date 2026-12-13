import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {starterAreas,type StarterArea} from '@/lib/learning/courseStarters';
import {januaryPackLessons,januaryTarget,januaryDraft} from '@/lib/learning/januaryTeachingPack';
export default function CourseStarterPicker({disabled,onApply}:{disabled:boolean;onApply:(draft:{title:string;body:string})=>void}){
 const [area,setArea]=useState<StarterArea>('school'),[selected,setSelected]=useState('');
 const options=januaryPackLessons.filter(s=>s.area===area);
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
  {choice&&draft&&target&&<article className="min-w-0 rounded-lg border p-3 [overflow-wrap:anywhere]" aria-label="Starter preview">
   <h3 className="font-semibold">{choice.title}</h3>
   <p className="mt-2 text-sm">{choice.objective}</p>
   <p className="mt-2 text-xs break-words">Proposed destination: {target.moduleHint} · intake week {target.week} · {target.scope}. {target.moduleCodes.length?`Provisioning template codes: ${target.moduleCodes.join(', ')}. Not verified live.`:'Actual module ID and syllabus evidence must be confirmed.'}</p>
   <p className="mt-2 text-xs text-muted-foreground">Check for earlier equivalent lessons, confirm this module and review the formative answer guide before release. Weeks 5–8 are continuation planning, not January calendar dates.</p>
   <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Preview teaching and practice</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{draft.body}</p></details>
   <Button type="button" className="mt-3 min-h-11 w-full sm:w-auto" disabled={disabled} onClick={()=>onApply(draft)}>Prepare editable draft</Button>
   <p className="mt-2 text-xs text-muted-foreground">Nothing is saved or published until you explicitly use the lesson editor controls.</p>
  </article>}
 </details>;
}
