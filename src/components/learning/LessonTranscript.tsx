import {useMemo,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {matchesLocalSearch} from '@/lib/localSearch';

/** Search only the text of the already-authorised lesson. No external index,
 * requests, generated timestamps or additional progress writes. */
export default function LessonTranscript({transcript,offline=false}:{transcript:string;offline?:boolean}){
 const [query,setQuery]=useState(''),[page,setPage]=useState(0);
 const search=useRef<HTMLInputElement>(null);
 const paragraphs=useMemo(()=>transcript.split(/\r?\n[ \t]*\r?\n/).filter(p=>p.trim()),[transcript]);
 const matches=useMemo(()=>paragraphs.map((text,index)=>({text,index})).filter(p=>matchesLocalSearch(p.text,query)),[paragraphs,query]);
 const pages=Math.max(1,Math.ceil(matches.length/8)),current=Math.min(page,pages-1);
 return <details className="min-w-0 rounded-lg border p-3 sm:p-4" open={offline||undefined}>
  <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Read video transcript</summary>
  <section className="space-y-3 border-t pt-3" aria-label="Searchable lesson transcript">
   <p className="text-xs text-muted-foreground">Search the tutor-provided transcript. The text is not automatically synchronised to video timestamps.</p>
   <label className="block text-sm font-medium">Find in transcript<input ref={search} type="search" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background px-3"/></label>
   <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm text-muted-foreground">{matches.length} of {paragraphs.length} transcript sections</p>{query&&<Button type="button" variant="ghost" onClick={()=>{setQuery('');setPage(0);search.current?.focus();}}>Clear transcript search</Button>}</div>
   {!matches.length?<p className="text-sm">No transcript sections match. Try another search.</p>:<ol aria-label="Transcript sections" className="space-y-3">{matches.slice(current*8,current*8+8).map(p=><li key={p.index} className="min-w-0 rounded-lg border bg-background p-3 [overflow-wrap:anywhere]"><p className="text-xs font-semibold text-muted-foreground">Section {p.index+1}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{p.text}</p></li>)}</ol>}
   {pages>1&&<nav aria-label="Transcript pages" className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={current===0} onClick={()=>setPage(current-1)}>Previous sections</Button><span className="text-sm">Page {current+1} of {pages}</span><Button type="button" variant="outline" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Next sections</Button></nav>}
  </section>
 </details>;
}
