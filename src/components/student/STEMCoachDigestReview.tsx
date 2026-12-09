import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {readSTEMCoachDigest,revisionSuggestions,STEMCOACH_SUMMARY_MAX_BYTES,type LearningDigest} from '@/lib/stemcoachDigest';
const label=(code:string)=>code.replace(/[-_]/g,' ');
export default function STEMCoachDigestReview(){
 const [report,setReport]=useState<LearningDigest|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const input=useRef<HTMLInputElement>(null),generation=useRef(0);
 useEffect(()=>()=>{generation.current++;},[]);
 function clear(){generation.current++;setReport(null);setError('');setBusy(false);if(input.current)input.current.value='';}
 async function read(file:File|undefined){
  clear();if(!file)return;
  const id=++generation.current;
  if(file.size>STEMCOACH_SUMMARY_MAX_BYTES||!file.name.toLowerCase().endsWith('.json')){setError('Choose the STEMCoach JSON learning summary, up to 128 KB.');return;}
  setBusy(true);
  try{
   const raw=await file.text();if(id!==generation.current)return;
   const digest=readSTEMCoachDigest(JSON.parse(raw));if(!digest)throw Error();
   setReport(digest);
  }catch{if(id===generation.current)setError('The file is not a valid STEMCoach v1 summary. No report was imported.');}
  finally{if(id===generation.current)setBusy(false);}
 }
 const priorities=report?revisionSuggestions(report):[];
 return <details className="rounded-xl border bg-card p-4"><summary className="min-h-11 cursor-pointer font-semibold">Review my STEMCoach learning summary</summary>
  <div className="space-y-3"><p className="text-sm text-muted-foreground">Download your own learning summary from STEMCoach Education Connections, then choose that JSON file here. This local preview does not upload, store, certify or attach the file to your UniPathway records. It cannot verify the file owner or establish a grade or automatic progress sync.</p>
  <label className="block text-sm font-medium">Choose learning summary<input ref={input} type="file" accept=".json,application/json" className="mt-2 block min-h-11 w-full text-sm file:mr-3 file:rounded-lg file:border file:bg-background file:px-3 file:py-2" onChange={e=>{const file=e.currentTarget.files?.[0];void read(file);}}/></label>
  {busy&&<p role="status" className="text-sm">Reading the file on this device…</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  {report&&<section className="space-y-3" aria-label="Local STEMCoach summary"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">Local file · generated {new Date(report.generatedAt).toLocaleDateString('en-GB',{timeZone:'Asia/Karachi'})}</p><Button variant="outline" onClick={clear}>Clear local summary</Button></div>
   <div className="grid gap-2 sm:grid-cols-3">{[['Topics in summary',report.topicsReviewed],['Reported practice attempts',report.totalAttempts],['Subject groups',report.subjects.length]].map(([label,value])=><div className="rounded-lg border p-3" key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>)}</div>
   <h3 className="font-semibold">Suggested revision focus</h3><p className="text-xs text-muted-foreground">Based on due topics first, then reported mastery. These are planning suggestions, not assigned work.</p>
   {!priorities.length&&<p className="text-sm">No practice evidence in this summary yet.</p>}
   <div className="grid gap-2 md:grid-cols-2">{priorities.map(p=><article className="min-w-0 rounded-lg border p-3" key={p.curriculum+':'+p.subject}><h4 className="font-semibold capitalize break-words">{label(p.subject)}</h4><p className="text-xs capitalize break-words text-muted-foreground">{label(p.curriculum)}</p><div className="mt-2 flex flex-wrap justify-between gap-2 text-sm"><span>{p.dueTopics} due / {p.topics} topics</span><span>{p.averageMastery}% reported mastery</span></div><progress className="mt-1 h-2 w-full" max={100} value={p.averageMastery} aria-label="Reported mastery"/><p className="mt-1 text-xs text-muted-foreground">{p.attempts} reported attempts</p></article>)}</div>
   <p className="text-xs text-muted-foreground">Only the top six suggested subject groups are displayed. The summary stays in component memory and clears on account change or navigation away.</p></section>}
  </div>
 </details>;
}
