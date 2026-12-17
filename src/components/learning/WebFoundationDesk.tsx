import {useEffect,useMemo,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {downloadText} from '@/lib/downloadText';
import {webWeeks} from '@/data/web-foundation-drafts';
import {verifyWebFoundation,webLearnerDraft,webTutorDraft,webPreparationNotice} from '@/lib/learning/webFoundation';

export default function WebFoundationDesk(){
 const [open,setOpen]=useState(false);
 return <section aria-label="Web foundation preparation" className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6 space-y-4">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div className="min-w-0 flex-1">
    <h2 className="text-xl font-semibold">Web development foundations</h2>
    <p className="mt-2 text-sm text-muted-foreground">Eight proposed weeks · 24 original draft sessions · 48 independent practice tasks. HTML, CSS, JavaScript, accessibility and a local portfolio prototype.</p>
   </div>
   <Button type="button" variant="outline" aria-expanded={open} className="min-h-11" onClick={()=>setOpen(v=>!v)}>{open?'Close web pathway':'Open web pathway'}</Button>
  </div>
  {open&&<WebPreview/>}
 </section>;
}
function WebPreview(){
 const sessions=useMemo(()=>{try{return verifyWebFoundation();}catch{return null;}},[]);
 const [week,setWeek]=useState(1),[selected,setSelected]=useState(''),[reveal,setReveal]=useState(false),[notice,setNotice]=useState('');
 const heading=useRef<HTMLHeadingElement>(null),trigger=useRef<HTMLButtonElement|null>(null);
 const row=sessions?.find(s=>s.week===week&&s.id===selected);
 useEffect(()=>{if(selected)heading.current?.focus();},[selected]);
 const clear=()=>{setSelected('');setReveal(false);setNotice('');};
 const changeWeek=(n:number)=>{setWeek(n);clear();trigger.current=null;};
 const close=()=>{clear();trigger.current?.focus();trigger.current=null;};
 const exportDraft=(tutor:boolean)=>{
  if(!row)return;
  try{downloadText(row.id.toLowerCase()+(tutor?'-tutor-review.txt':'-learner-draft.txt'),tutor?webTutorDraft(row):webLearnerDraft(row));setNotice('Draft download requested. Review before distribution.');}
  catch{setNotice('Download unavailable. Review the visible draft instead.');}
 };
 if(!sessions)return <p role="alert" className="text-sm">Web preparation source could not be verified. No lessons shown.</p>;
 return <div className="space-y-4">
  <p className="text-sm leading-relaxed text-muted-foreground">{webPreparationNotice} The examples are source text, not executable in this workspace.</p>
  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
   <label className="min-w-0 text-sm font-medium">Proposed web teaching week
    <select value={week} onChange={e=>changeWeek(Number(e.target.value))} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2">
     {webWeeks.map((title,i)=><option key={i+1} value={i+1}>Week {i+1} · {title}</option>)}
    </select>
   </label>
   <Button type="button" variant="outline" className="min-h-11" disabled={week===1} onClick={()=>changeWeek(week-1)}>Previous web week</Button>
   <Button type="button" variant="outline" className="min-h-11" disabled={week===webWeeks.length} onClick={()=>changeWeek(week+1)}>Next web week</Button>
  </div>
  <h3 className="font-semibold">Week {week} · {webWeeks[week-1]}</h3>
  <div className="grid gap-3 lg:grid-cols-3">
   {sessions.filter(s=>s.week===week).map(s=><article key={s.id} className="min-w-0 rounded-xl border bg-background p-3 [overflow-wrap:anywhere]">
    <p className="text-xs text-muted-foreground">Session {s.session} · Proposed {s.proposedMinutes} min</p>
    <h4 className="mt-2 font-semibold">{s.title}</h4>
    <p className="mt-2 text-sm">{s.objective}</p>
    <Button type="button" variant="outline" aria-label={'Preview web session: '+s.title} aria-pressed={selected===s.id} className="mt-3 min-h-11 w-full whitespace-normal"
     onClick={e=>{trigger.current=e.currentTarget;setSelected(s.id);setReveal(false);setNotice('');if(selected===s.id)heading.current?.focus();}}>Preview web session</Button>
   </article>)}
  </div>
  {row&&<article aria-label="Selected web lesson draft" className="min-w-0 rounded-xl border bg-background p-4 sm:p-5 space-y-4 [overflow-wrap:anywhere]">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div><p className="text-xs text-muted-foreground">{row.id} · Draft review required</p>
     <h3 ref={heading} tabIndex={-1} className="mt-1 text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">{row.title}</h3></div>
    <Button type="button" variant="outline" className="min-h-11" onClick={close}>Close web session</Button>
   </div>
   <p className="text-sm leading-relaxed">{row.explanation}</p>
   <h4 className="font-semibold">Worked local example · {row.kind}</h4>
   <pre aria-label="Worked web example source" className="max-w-full rounded-lg border bg-muted/30 p-3 text-xs sm:text-sm whitespace-pre-wrap break-words"><code>{row.example}</code></pre>
   <Button type="button" variant="outline" className="min-h-11" aria-expanded={reveal} onClick={()=>setReveal(v=>!v)}>{reveal?'Hide expected observation':'Reveal expected observation'}</Button>
   {reveal&&<pre aria-label="Expected web observation" className="max-w-full whitespace-pre-wrap break-words rounded-lg border p-3 text-sm">{row.observation}</pre>}
   <h4 className="font-semibold">Independent practice</h4>
   <ol className="list-decimal space-y-2 pl-5 text-sm">{row.practice.map(p=><li key={p}>{p}</li>)}</ol>
   <details key={row.id} className="rounded-lg border p-3"><summary className="cursor-pointer min-h-11 font-semibold text-sm">Separate web tutor review</summary><p className="text-sm">{row.tutorReview}</p></details>
   <div className="flex flex-wrap gap-2">
    <Button type="button" variant="outline" className="min-h-11" onClick={()=>exportDraft(false)}>Download web learner draft</Button>
    <Button type="button" variant="outline" className="min-h-11" onClick={()=>exportDraft(true)}>Download web tutor draft</Button>
   </div>
   {notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}
  </article>}
 </div>;
}
