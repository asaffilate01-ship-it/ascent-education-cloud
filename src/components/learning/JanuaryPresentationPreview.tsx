import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {downloadText} from '@/lib/downloadText';
import {presentationFor,learnerPresentationText} from '@/lib/learning/januaryPresentations';
export default function JanuaryPresentationPreview({lessonId,disabled=false}:{lessonId:string;disabled?:boolean}){
 const [index,setIndex]=useState(0),[showNote,setShowNote]=useState(false),[message,setMessage]=useState('');
 const pack=presentationFor(lessonId);
 if(!pack)return null;
 const slide=pack.slides[index];
 const move=(next:number)=>{setIndex(Math.max(0,Math.min(pack.slides.length-1,next)));setShowNote(false);setMessage('');};
 return <section className="min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:p-4" aria-label="Original teaching presentation">
  <h4 className="font-semibold">{pack.title}</h4>
  <p className="text-xs leading-relaxed text-muted-foreground">Tutor-reviewable presentation draft. Use the current module and approved syllabus. No automatic publication or class recording.</p>
  <article className="min-w-0 rounded-xl border bg-background px-4 py-6 sm:px-8 sm:py-10 [overflow-wrap:anywhere]" aria-label="Learner slide">
   <p className="text-xs font-semibold uppercase tracking-wider text-primary">Slide {index+1} of {pack.slides.length}</p>
   <h5 className="mt-3 text-xl font-bold sm:text-2xl">{slide.heading}</h5>
   <p className="mt-4 whitespace-pre-wrap break-words text-base leading-relaxed sm:text-lg">{slide.body}</p>
  </article>
  <nav aria-label="Teaching presentation slides" className="flex flex-wrap items-center justify-between gap-2">
   <Button type="button" variant="outline" className="min-h-11" disabled={disabled||index===0} onClick={()=>move(index-1)}>Previous slide</Button>
   <span role="status" className="text-sm text-muted-foreground">Slide {index+1} / {pack.slides.length}</span>
   <Button type="button" variant="outline" className="min-h-11" disabled={disabled||index===pack.slides.length-1} onClick={()=>move(index+1)}>Next slide</Button>
  </nav>
  <Button type="button" variant="outline" className="min-h-11" aria-expanded={showNote} disabled={disabled} onClick={()=>setShowNote(v=>!v)}>{showNote?'Hide tutor note':'Show separate tutor note'}</Button>
  {showNote&&<aside className="rounded-lg border p-3 text-sm leading-relaxed" aria-label="Tutor guidance">{slide.tutorNote}</aside>}
  <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" disabled={disabled} onClick={()=>{try{const text=learnerPresentationText(lessonId);if(!text)return;downloadText('unipathway-'+lessonId+'-slides-draft.txt',text);setMessage('Learner slide draft download requested. Review before distributing.');}catch{setMessage('Download unavailable on this device. You can copy the learner slide text.');}}}>Download slide-ready learner text</Button>
  <p role="status" className="text-xs text-muted-foreground">{message}</p>
 </section>;
}
