import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {communityPrompts} from '@/lib/learning/communityPrompts';
import {januaryTarget} from '@/lib/learning/januaryTeachingPack';
export default function CommunityPromptPicker({disabled=false,onUse}:{disabled?:boolean;onUse:(title:string,body:string)=>void}){
 const [selected,setSelected]=useState('');
 const entry=communityPrompts.find(p=>p.lessonId===selected);
 return <details className="mt-3 min-w-0 space-y-3 rounded-xl border bg-background p-3">
  <summary className="min-h-11 cursor-pointer text-sm font-semibold">Original tutor discussion starters · {communityPrompts.length}</summary>
  <p className="text-xs text-muted-foreground">Review the exact current module, learner level and syllabus before choosing a starter. These are original formative activities, not official exam questions. Applying a starter does not submit or approve anything.</p>
  <label className="block text-sm font-medium">Discussion starter<select className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background px-3" disabled={disabled} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a discussion</option>{communityPrompts.map(p=><option key={p.lessonId} value={p.lessonId}>{p.title}</option>)}</select></label>
  {entry&&<article className="space-y-2 rounded-lg border p-3 [overflow-wrap:anywhere]" aria-label="Discussion starter preview"><p className="text-xs text-muted-foreground">Proposed topic: {januaryTarget(entry.lessonId)?.moduleHint}</p><p className="text-sm">{entry.prompt}</p><details className="rounded-lg border p-2"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Separate tutor review guidance</summary><p className="text-sm">{entry.tutorReview}</p></details><Button type="button" variant="outline" disabled={disabled} onClick={()=>onUse(entry.title,entry.prompt)}>Use as editable topic draft</Button></article>}
 </details>;
}
