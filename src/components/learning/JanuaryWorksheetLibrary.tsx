import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {communityPromptFor,communityPrompts} from '@/lib/learning/communityPrompts';
import {downloadText} from '@/lib/downloadText';
import JanuaryPresentationPreview from './JanuaryPresentationPreview';
import ClassroomDeliveryGuide from './ClassroomDeliveryGuide';
import JanuaryScenarioPreview from './JanuaryScenarioPreview';
import {januaryScenarios,scenarioFor} from '@/lib/learning/januaryScenarios';
import {classroomDeliveryGuides,classroomDeliveryGuideFor} from '@/lib/learning/classroomDeliveryGuides';
import {januaryPresentations,presentationFor} from '@/lib/learning/januaryPresentations';
import {januaryWorksheets,worksheetHandout,worksheetFor} from '@/lib/learning/januaryWorksheets';
import {januaryPackLessons,januaryTarget} from '@/lib/learning/januaryTeachingPack';
import {starterAreas,type StarterArea} from '@/lib/learning/courseStarters';
export default function JanuaryWorksheetLibrary({disabled=false,initialLessonId}:{disabled?:boolean;initialLessonId?:string}){
 const initial=januaryPackLessons.find(l=>l.id===initialLessonId&&worksheetFor(l.id));
 const [area,setArea]=useState<StarterArea>(initial?.area||'school'),[selected,setSelected]=useState(initial?.id||''),[status,setStatus]=useState(''),[week,setWeek]=useState('all'),[search,setSearch]=useState(''),[slidesOnly,setSlidesOnly]=useState(false),[guideOnly,setGuideOnly]=useState(false),[scenarioOnly,setScenarioOnly]=useState(false),[discussionOnly,setDiscussionOnly]=useState(false);
 const areaItems=januaryWorksheets.filter(w=>januaryPackLessons.some(l=>l.id===w.lessonId&&l.area===area));
 const words=search.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 const options=areaItems.filter(w=>(!slidesOnly||!!presentationFor(w.lessonId))&&(!guideOnly||!!classroomDeliveryGuideFor(w.lessonId))&&(!scenarioOnly||!!scenarioFor(w.lessonId))&&(!discussionOnly||!!communityPromptFor(w.lessonId))&&(week==='all'||String(januaryTarget(w.lessonId)?.week)===week)&&words.every(word=>(w.title+' '+w.objective+' '+(januaryTarget(w.lessonId)?.moduleHint||'')).toLocaleLowerCase().includes(word)));
 const current=options.some(w=>w.lessonId===selected)?worksheetFor(selected):undefined;
 const handout=current?worksheetHandout(current.lessonId):null;
 const target=current?januaryTarget(current.lessonId):undefined;
 const discussion=current?communityPromptFor(current.lessonId):undefined;
 function download(){
  if(disabled||!current||!handout)return;
  let url:string|undefined;
  try{
   url=URL.createObjectURL(new Blob([handout],{type:'text/plain;charset=utf-8'}));
   const a=document.createElement('a');
   a.href=url;a.download='unipathway-'+current.lessonId+'-learner-draft.txt';document.body.appendChild(a);
   try{a.click();}finally{a.remove();}
   const release=url;window.setTimeout(()=>URL.revokeObjectURL(release),1000);
   setStatus('Learner draft download requested. Review it before using the secure material upload workflow.');
  }catch{if(url)URL.revokeObjectURL(url);setStatus('Download unavailable on this device. Select and copy the learner preview instead.');}
 }
 return <details open={initial?true:undefined} className="rounded-xl border bg-card p-3 sm:p-4 space-y-3">
  <summary className="min-h-11 cursor-pointer font-semibold">Original practice worksheets · {januaryWorksheets.length} companion resources</summary>
  <p className="text-sm leading-relaxed text-muted-foreground">Prepare original supplementary practice for tutor review. The learner handout excludes the separate feedback guide and any tutor-only listening script. These are formative exercises, not secure examination papers or official syllabuses. No file is automatically saved, uploaded or released.</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="min-w-0 text-sm font-medium">Worksheet study area<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={area} disabled={disabled} onChange={e=>{const a=starterAreas.find(x=>x.id===e.target.value);if(a){setArea(a.id);setSelected('');setStatus('');}}}>{starterAreas.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
   <label className="min-w-0 text-sm font-medium">Companion worksheet<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={selected} disabled={disabled} onChange={e=>{setSelected(e.target.value);setStatus('');}}><option value="">Choose a worksheet</option>{options.map(w=><option key={w.lessonId} value={w.lessonId}>{w.title}</option>)}</select></label>
  </div>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="min-w-0 text-sm font-medium">Find practice by topic<input type="search" maxLength={120} value={search} disabled={disabled} onChange={e=>{setSearch(e.target.value);setSelected('');setStatus('');}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3"/></label>
   <label className="min-w-0 text-sm font-medium">Proposed intake week<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={week} disabled={disabled} onChange={e=>{setWeek(e.target.value);setSelected('');setStatus('');}}><option value="all">All proposed weeks</option>{Array.from({length:8},(_,i)=>i+1).map(n=><option key={n} value={n}>Week {n}</option>)}</select></label>
  </div>
  <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={slidesOnly} disabled={disabled} onChange={e=>{setSlidesOnly(e.target.checked);setSelected('');setStatus('');}}/>Only resources with presentation drafts ({januaryPresentations.length} in library)</label>
  <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={guideOnly} disabled={disabled} onChange={e=>{setGuideOnly(e.target.checked);setSelected('');setStatus('');}}/>Only resources with tutor delivery guides ({classroomDeliveryGuides.length} in library)</label>
  <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={scenarioOnly} disabled={disabled} onChange={e=>{setScenarioOnly(e.target.checked);setSelected('');setStatus('');}}/>Only resources with interactive scenarios ({januaryScenarios.length} in library)</label>
  <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={discussionOnly} disabled={disabled} onChange={e=>{setDiscussionOnly(e.target.checked);setSelected('');setStatus('');}}/>Only resources with discussion drafts ({communityPrompts.length} in library)</label>
  <p role="status" className="text-sm text-muted-foreground">{options.length} of {areaItems.length} resources in this area. {januaryWorksheets.length} companion drafts across {januaryPackLessons.length} lesson starters; counts do not confirm academic approval or publication.</p>
  {(week!=='all'||search||slidesOnly||guideOnly||scenarioOnly||discussionOnly)&&<Button type="button" variant="ghost" disabled={disabled} onClick={()=>{setWeek('all');setSearch('');setSlidesOnly(false);setGuideOnly(false);setScenarioOnly(false);setDiscussionOnly(false);setSelected('');setStatus('');}}>Clear worksheet filters</Button>}
  {current&&handout&&target&&<article className="min-w-0 space-y-3 rounded-xl border p-3 [overflow-wrap:anywhere]" aria-label="Worksheet preparation">
   <h3 className="font-semibold">{current.title}</h3><p className="text-sm text-muted-foreground">Proposed module: {target.moduleHint}. Verify actual module, learner level, content rights and scope before distribution.</p>
   <details><summary className="min-h-11 cursor-pointer font-medium text-sm">Learner handout preview</summary><pre className="whitespace-pre-wrap break-words font-sans text-sm">{handout}</pre></details>
   <Button type="button" variant="outline" disabled={disabled} className="min-h-11 w-full sm:w-auto" onClick={download}>Download learner worksheet draft</Button>
   <details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer font-medium text-sm">Separate tutor feedback guide</summary>{current.tutorScript&&<p className="my-2 whitespace-pre-wrap text-sm"><strong>Tutor reading script:</strong> {current.tutorScript}</p>}<ol className="list-decimal space-y-2 pl-5 text-sm">{current.feedback.map((line,i)=><li key={i}>{line}</li>)}</ol><p className="mt-2 text-xs text-muted-foreground">Review before use. The guide is not included in the learner download. This public-source formative material is not a secure assessment answer bank.</p></details>
   <JanuaryPresentationPreview key={current.lessonId} lessonId={current.lessonId} disabled={disabled}/>
   <ClassroomDeliveryGuide key={'guide-'+current.lessonId} lessonId={current.lessonId} disabled={disabled}/>
   <JanuaryScenarioPreview key={'scenario-'+current.lessonId} lessonId={current.lessonId} disabled={disabled}/>
   {discussion&&<details className="rounded-xl border p-3 space-y-3"><summary className="min-h-11 cursor-pointer font-semibold text-sm">Original discussion activity</summary><h4 className="font-semibold">{discussion.title}</h4><p className="text-sm whitespace-pre-wrap">{discussion.prompt}</p><p className="text-xs text-muted-foreground">Review the exact module before distribution. This is a formative discussion draft, not an assessment. Posting through the community requires independent staff moderation.</p><details className="rounded-lg border p-2"><summary className="min-h-11 cursor-pointer text-sm font-medium">Separate discussion tutor guidance</summary><p className="text-sm">{discussion.tutorReview}</p></details><Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" disabled={disabled} onClick={()=>{try{downloadText('unipathway-'+current.lessonId+'-discussion-draft.txt',['UNIPATHWAY — DISCUSSION REVIEW DRAFT',discussion.title,'Original formative practice. Tutor must verify the actual module before distribution.',discussion.prompt].join('\n\n'));setStatus('Discussion draft download requested; tutor guidance excluded.');}catch{setStatus('Download unavailable. Copy the discussion prompt text instead.');}}}>Download discussion prompt draft</Button></details>}
   <p role="status" className="text-sm text-muted-foreground">{status}</p>
  </article>}
 </details>;
}
