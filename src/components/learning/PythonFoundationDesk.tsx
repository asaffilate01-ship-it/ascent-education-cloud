import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {downloadText} from '@/lib/downloadText';
import {verifyPythonFoundation,pythonLearnerDraft,pythonTutorDraft} from '@/lib/learning/pythonFoundation';
export default function PythonFoundationDesk(){
 const [open,setOpen]=useState(false);
 return <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6 space-y-3" aria-label="Python foundation preparation">
  <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Course-specific resource development</p><h2 className="mt-1 text-xl font-semibold">Python foundation pathway</h2><p className="mt-2 text-sm text-muted-foreground">Eight proposed weeks · 24 original draft sessions · worked local examples, two independent practice tasks per session and separate tutor guidance.</p></div><Button type="button" variant="outline" className="min-h-11" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close Python pathway':'Open Python pathway'}</Button></div>
  {open&&<CoursePreview/>}
 </section>;
}
function CoursePreview(){
 const [week,setWeek]=useState(1),[selected,setSelected]=useState(''),[reveal,setReveal]=useState(false),[notice,setNotice]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(selected)heading.current?.focus();},[selected]);
 let course;try{course=verifyPythonFoundation();}catch{return <p role="alert" className="text-sm">Python preparation source could not be verified. No lessons shown.</p>;}
 const sessions=course.sessions.filter(s=>s.week===week),row=sessions.find(s=>s.id===selected);
 const choose=(n:number)=>{setWeek(n);setSelected('');setReveal(false);setNotice('');};
 const exportDraft=(tutor:boolean)=>{if(!row)return;try{downloadText(row.id.toLowerCase()+(tutor?'-tutor-review.txt':'-learner-draft.txt'),tutor?pythonTutorDraft(row):pythonLearnerDraft(row));setNotice('Draft download requested. Review before distribution.');}catch{setNotice('Download unavailable. Copy the visible draft text instead.');}};
 return <div className="space-y-4">
  <p className="text-sm leading-relaxed text-muted-foreground">{course.notice} This resource library does not create modules, bookings, accounts or academic approval records.</p>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8" role="group" aria-label="Python proposed weeks">{course.weeks.map(w=><Button key={w.week} type="button" variant={week===w.week?'default':'outline'} aria-pressed={week===w.week} onClick={()=>choose(w.week)} className="h-auto min-h-16 min-w-0 flex-col gap-1 whitespace-normal px-2 py-3 text-left"><span>Week {w.week}</span><span className="text-xs font-normal">{w.title}</span></Button>)}</div>
  <h3 className="font-semibold">Week {week} · {course.weeks[week-1].title}</h3>
  <div className="grid gap-3 lg:grid-cols-3">{sessions.map(s=><article key={s.id} className="min-w-0 rounded-xl border bg-background p-3 [overflow-wrap:anywhere]"><p className="text-xs text-muted-foreground">Session {s.session} · proposed {s.proposedMinutes} min</p><h4 className="mt-1 font-semibold">{s.title}</h4><p className="mt-2 text-sm">{s.objective}</p><Button type="button" variant="outline" aria-pressed={selected===s.id} className="mt-3 min-h-11 w-full whitespace-normal" onClick={()=>{setSelected(s.id);setReveal(false);setNotice('');}}>Preview session<span className="sr-only">: {s.title}</span></Button></article>)}</div>
  {row&&<article className="min-w-0 space-y-4 rounded-xl border bg-background p-4 sm:p-5 [overflow-wrap:anywhere]" aria-label="Selected Python lesson draft">
   <div className="flex flex-wrap items-start justify-between gap-2"><h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">{row.title}</h3><Button type="button" variant="outline" onClick={()=>{setSelected('');setReveal(false);setNotice('');}}>Close session</Button></div>
   <p className="text-xs text-muted-foreground">{row.id} · Draft review required</p><p className="text-sm leading-relaxed">{row.teaching}</p>
   <h4 className="font-semibold">Worked example — predict before running</h4><pre className="max-w-full overflow-x-auto rounded-lg border bg-muted/30 p-3 text-xs sm:text-sm whitespace-pre-wrap break-words"><code>{row.code}</code></pre>
   <Button type="button" variant="outline" aria-expanded={reveal} className="min-h-11" onClick={()=>setReveal(v=>!v)}>{reveal?'Hide worked output':'Reveal worked output'}</Button>
   {reveal&&<pre aria-label="Worked example output" className="max-w-full rounded-lg border p-3 text-sm whitespace-pre-wrap break-words">{row.output}</pre>}
   <h4 className="font-semibold">Independent practice</h4><ol className="list-decimal space-y-2 pl-5 text-sm">{row.practice.map(p=><li key={p}>{p}</li>)}</ol>
   <details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer font-semibold text-sm">Separate Python tutor review</summary><p className="text-sm">{row.tutorReview}</p></details>
   <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" className="min-h-11" onClick={()=>exportDraft(false)}>Download Python learner draft</Button><Button type="button" variant="outline" className="min-h-11" onClick={()=>exportDraft(true)}>Download Python tutor draft</Button></div>
   {notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}
  </article>}
 </div>;
}
