import {useId,useState} from 'react';
import {Button} from '@/components/ui/button';
import type {IeltsTrack} from '@/lib/ieltsCurriculum';

type Question={prompt:string;options:readonly string[];correct:number;reason:string};
type Sample={passage:string;questions:readonly Question[]};
const samples:Record<IeltsTrack,Sample>={
 academic:{
  passage:'A college trialled a quiet study space for eight weeks. The room was open on three evenings each week. Visits increased from 90 in the first four weeks to 130 in the final four weeks. Staff surveyed learners about convenience, but did not collect their examination results.',
  questions:[
   {prompt:'How often was the space open?',options:['Three evenings a week','Every evening','Only at weekends'],correct:0,reason:'The second sentence states that the room opened on three evenings each week.'},
   {prompt:'How many visits took place in the final four weeks?',options:['90','130','220'],correct:1,reason:'The passage distinguishes 130 visits in the final four weeks from 90 in the first four.'},
   {prompt:'Did the trial improve examination results?',options:['Yes','No','Not established by the passage'],correct:2,reason:'The college did not collect examination results, so the passage cannot establish an improvement.'}
  ]
 },
 general:{
  passage:'The Oak Street Community Centre offers a Saturday language workshop from 10 am to noon. Participants must reserve a place by Friday evening. Printed materials are provided. Learners should bring a pen and a notebook. A second workshop is under consideration, but no date has been announced.',
  questions:[
   {prompt:'When must a place be reserved?',options:['Saturday morning','Friday evening','At the end of the workshop'],correct:1,reason:'The notice requires a reservation by Friday evening.'},
   {prompt:'What should learners bring?',options:['A printed workbook','A laptop','A pen and a notebook'],correct:2,reason:'Printed materials are provided, but learners should bring a pen and notebook.'},
   {prompt:'Is the second workshop date confirmed?',options:['No','Yes','The second workshop has been cancelled'],correct:0,reason:'The notice says that no date has been announced, not that the workshop was cancelled.'}
  ]
 }
};

/** Original, public reading practice. State is ephemeral; no account, score claim, analytics or provider call. */
export default function IELTSPracticePreview(){
 const id=useId();
 const [track,setTrack]=useState<IeltsTrack>('academic');
 const [answers,setAnswers]=useState<Record<number,number>>({});
 const [reviewed,setReviewed]=useState(false);
 const {passage,questions}=samples[track];
 const attempted=questions.filter((q,i)=>q.options[answers[i]]!==undefined).length;
 const correct=questions.filter((q,i)=>answers[i]===q.correct).length;
 function reset(){setAnswers({});setReviewed(false);}
 function select(next:IeltsTrack){if(next!==track){setTrack(next);reset();}}
 return <section id="ielts-practice-preview" aria-labelledby={id+'-title'} className="mx-auto max-w-7xl px-5 py-10 sm:px-8 md:py-14">
  <div className="rounded-2xl border border-border bg-card p-4 sm:p-7 lg:p-9">
   <p className="text-label text-primary">TRY BEFORE YOU ENROL</p>
   <h2 id={id+'-title'} className="mt-2 text-2xl font-bold sm:text-3xl">Try a free reading mini-lesson</h2>
   <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Choose a pathway, read a short original passage and review three answers with explanations. No registration, payment or microphone is needed.</p>
   <div role="group" aria-label="Practice pathway" className="mt-5 grid max-w-lg grid-cols-2 gap-2">
    {(['academic','general'] as const).map(t=><Button key={t} type="button" variant={track===t?'default':'outline'} aria-pressed={track===t} className="min-h-11 h-auto whitespace-normal" onClick={()=>select(t)}>{t==='academic'?'Academic':'General Training'}</Button>)}
   </div>
   <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
    <article className="min-w-0 rounded-xl border border-border bg-secondary/30 p-4 sm:p-5"><h3 className="font-semibold">Read the passage</h3><p className="mt-3 leading-relaxed break-words">{passage}</p><p className="mt-4 text-xs text-muted-foreground">Tip: find evidence in the text before choosing your answer.</p></article>
    <div className="min-w-0 space-y-4">
     <p aria-live="polite" className="text-sm font-medium">{attempted} of {questions.length} answered</p>
     {questions.map((q,i)=><fieldset key={track+':'+i} disabled={reviewed} className="min-w-0 space-y-2 rounded-xl border border-border p-3 sm:p-4">
      <legend className="max-w-full px-1 text-sm font-semibold break-words">{i+1}. {q.prompt}</legend>
      {q.options.map((option,j)=><label key={option} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm break-words"><input className="shrink-0 accent-primary" type="radio" name={id+'-'+i} checked={answers[i]===j} onChange={()=>setAnswers(previous=>({...previous,[i]:j}))}/><span>{option}</span></label>)}
      {reviewed&&<p className="rounded-lg bg-secondary/50 p-3 text-sm"><strong>{answers[i]===q.correct?'Correct.':'Review this answer.'}</strong> {q.reason}</p>}
     </fieldset>)}
     <div className="flex flex-wrap gap-2"><Button type="button" disabled={reviewed||attempted!==questions.length} onClick={()=>setReviewed(true)}>Review my answers</Button><Button type="button" variant="outline" onClick={reset}>Start again</Button></div>
     {reviewed&&<div role="status" className="rounded-xl border border-border p-4"><p className="font-semibold">{correct} of {questions.length} correct</p><p className="mt-1 text-sm">Use the explanations to practise finding evidence. This mini-lesson is not a diagnostic band estimate or an official IELTS exam.</p><Button asChild variant="outline" className="mt-3"><a href="#ielts-enquiry">Discuss a study plan with a tutor</a></Button></div>}
     <p className="text-xs text-muted-foreground">Answers stay in this page's temporary state and are cleared when you change pathway, start again or reload. This is independent UniPathway practice, not official IELTS material or a confirmed class booking.</p>
    </div>
   </div>
  </div>
 </section>;
}
