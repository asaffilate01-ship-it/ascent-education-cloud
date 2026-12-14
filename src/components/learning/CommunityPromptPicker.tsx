import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {communityPrompts} from '@/lib/learning/communityPrompts';
import {januaryPackLessons,januaryTarget} from '@/lib/learning/januaryTeachingPack';
import {starterAreas} from '@/lib/learning/courseStarters';
import {matchesLocalSearch} from '@/lib/localSearch';

export default function CommunityPromptPicker({disabled=false,onUse}:{disabled?:boolean;onUse:(title:string,body:string)=>void}){
 const [selected,setSelected]=useState(''),[area,setArea]=useState('all'),[week,setWeek]=useState('all'),[search,setSearch]=useState('');
 const options=communityPrompts.filter(p=>{
  const lesson=januaryPackLessons.find(l=>l.id===p.lessonId),target=januaryTarget(p.lessonId);
  return !!lesson&&!!target&&(area==='all'||lesson.area===area)&&(week==='all'||String(target.week)===week)&&matchesLocalSearch([p.title,p.lessonId,target.moduleHint,p.prompt].join(' '),search);
 });
 const entry=options.find(p=>p.lessonId===selected);
 return <details className="mt-3 min-w-0 space-y-3 rounded-xl border bg-background p-3">
  <summary className="min-h-11 cursor-pointer text-sm font-semibold">Original tutor discussion starters · {communityPrompts.length}</summary>
  <p className="text-xs text-muted-foreground">Review the exact current module, learner level and syllabus before choosing a starter. These are original formative activities, not official exam questions. Applying a starter does not submit or approve anything.</p>
  <div className="grid min-w-0 gap-3 sm:grid-cols-2">
   <label className="min-w-0 text-sm font-medium">Discussion study area<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" disabled={disabled} value={area} onChange={e=>{setArea(e.target.value);setSelected('');}}><option value="all">All study areas</option>{starterAreas.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
   <label className="min-w-0 text-sm font-medium">Discussion teaching week<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" disabled={disabled} value={week} onChange={e=>{setWeek(e.target.value);setSelected('');}}><option value="all">All proposed weeks</option>{Array.from({length:8},(_,i)=>i+1).map(n=><option key={n} value={n}>Week {n}</option>)}</select></label>
   <label className="min-w-0 text-sm font-medium sm:col-span-2">Find discussion activities<input className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" type="search" maxLength={120} disabled={disabled} value={search} onChange={e=>{setSearch(e.target.value);setSelected('');}}/></label>
  </div>
  <p role="status" className="text-xs text-muted-foreground">{options.length} of {communityPrompts.length} original draft activities match.</p>
  {(area!=='all'||week!=='all'||search)&&<Button type="button" variant="ghost" disabled={disabled} onClick={()=>{setArea('all');setWeek('all');setSearch('');setSelected('');}}>Clear discussion filters</Button>}
  <label className="block text-sm font-medium">Discussion starter<select className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background px-3" disabled={disabled} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a discussion</option>{options.map(p=><option key={p.lessonId} value={p.lessonId}>{p.title}</option>)}</select></label>
  {!options.length&&<p className="text-sm">No discussion matches these filters. Try another topic or week.</p>}
  {entry&&<article className="space-y-2 rounded-lg border p-3 [overflow-wrap:anywhere]" aria-label="Discussion starter preview"><p className="text-xs text-muted-foreground">Proposed topic: {januaryTarget(entry.lessonId)?.moduleHint}</p><p className="text-sm">{entry.prompt}</p><details className="rounded-lg border p-2"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Separate tutor review guidance</summary><p className="text-sm">{entry.tutorReview}</p></details><Button type="button" variant="outline" disabled={disabled} onClick={()=>onUse(entry.title,entry.prompt)}>Use as editable topic draft</Button></article>}
 </details>;
}
