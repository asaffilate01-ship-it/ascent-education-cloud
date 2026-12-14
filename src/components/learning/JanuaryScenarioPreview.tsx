import {useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {scenarioFor,scenarioStep,type ScenarioDestination,type ScenarioChoice} from '@/lib/learning/januaryScenarios';

/** Staff preview of a fixed original scenario; no learner record, mastery score,
 * external model, remote content or publication side effect. */
export default function JanuaryScenarioPreview({lessonId,disabled=false}:{lessonId:string;disabled?:boolean}){
 const scenario=scenarioFor(lessonId);
 const [position,setPosition]=useState<ScenarioDestination>('start'),[choice,setChoice]=useState<number|null>(null),[feedback,setFeedback]=useState<ScenarioChoice|null>(null),[open,setOpen]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null);
 if(!scenario)return null;
 const step=position==='review'||position==='complete'?undefined:scenarioStep(scenario,position);
 const reset=()=>{setPosition('start');setChoice(null);setFeedback(null);requestAnimationFrame(()=>heading.current?.focus());};
 const advance=()=>{
  if(disabled||!feedback)return;
  setPosition(feedback.next);setChoice(null);setFeedback(null);
  requestAnimationFrame(()=>heading.current?.focus());
 };
 return <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 space-y-3" aria-label="Interactive practice scenario">
  <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h4 className="font-semibold">{scenario.title}</h4><p className="mt-1 text-sm text-muted-foreground">Interactive scenario · {scenario.objective}</p></div><Button type="button" variant="outline" className="min-h-11" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}>{open?'Hide scenario preview':'Preview interactive practice'}</Button></div>
  <p className="text-xs leading-relaxed text-muted-foreground">Original staff review draft. Choices reveal formative explanations and direct you to a support or transfer question. No responses are stored, graded, shared or used to infer mastery.</p>
  {open&&<div className="min-w-0 rounded-xl border bg-background p-3 sm:p-5 space-y-4 [overflow-wrap:anywhere]">
   <h5 ref={heading} tabIndex={-1} className="font-semibold text-lg focus-visible:ring-2 focus-visible:ring-ring outline-none">{position==='start'?'Start with the situation':position==='support'?'Review the concept':position==='challenge'?'Try the transfer question':position==='complete'?'Practice path complete':'Review before trying again'}</h5>
   <p className="text-sm leading-relaxed">{scenario.context}</p>
   {step?<><fieldset disabled={disabled||!!feedback} className="min-w-0 space-y-2"><legend className="mb-2 font-semibold text-sm">{step.prompt}</legend>{step.choices.map((option,i)=><label key={option.text} className="flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm"><input type="radio" className="mt-1 shrink-0 accent-primary" name={'scenario-'+lessonId} checked={choice===i} onChange={()=>setChoice(i)}/><span>{option.text}</span></label>)}</fieldset>
    {!feedback?<Button type="button" className="min-h-11" disabled={disabled||choice===null} onClick={()=>{if(choice!==null&&step.choices[choice])setFeedback(step.choices[choice]);}}>Check decision</Button>:<><div role="status" className="rounded-lg border p-3 text-sm leading-relaxed"><p className="font-semibold">{feedback.next==='support'||feedback.next==='review'?'Review this explanation':'Continue with the explanation'}</p><p className="mt-1">{feedback.feedback}</p></div><Button type="button" className="min-h-11" disabled={disabled} onClick={advance}>Continue practice</Button></>}
   </>:<div className="rounded-lg border p-3 space-y-2 text-sm"><p>{position==='complete'?'You reached the end of this original practice path. This is not evidence of an assessed grade or mastery.':scenario.remedy}</p><p><strong>Suggested follow-up:</strong> {scenario.reflection}</p></div>}
   <Button type="button" variant="outline" className="min-h-11" disabled={disabled} onClick={reset}>Restart scenario</Button>
  </div>}
 </section>;
}
