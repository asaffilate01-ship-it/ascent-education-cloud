import {useEffect,useRef,useState} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {comparisonLink,readComparison} from '@/lib/courseComparison';
import {studyKey,type StudyItem} from '@/lib/studyPlanner';
import type {Shortlist} from '@/hooks/useShortlist';
import {Button} from '@/components/ui/button';

export function ImportComparison({list,courses}:{list:Shortlist;courses:StudyItem[]}){
 const {pathname,hash,search}=useLocation();
 const navigate=useNavigate();
 const incoming=readComparison(hash,courses);
 const panel=useRef<HTMLElement>(null);
 useEffect(()=>{if(hash.startsWith('#compare-v1='))panel.current?.focus();},[hash]);
 if(incoming===undefined)return null;
 const dismiss=()=>navigate({pathname,search,hash:''},{replace:true});
 return <section ref={panel} tabIndex={-1} className="mb-4 scroll-mt-24 space-y-3 rounded-xl border bg-card p-4" aria-label="Shared comparison">
  {incoming?<><h2 className="font-bold">Compare these courses?</h2>
   <ul className="list-disc pl-5">{incoming.map(c=><li key={studyKey(c)}>{c.title}</li>)}</ul>
   <p className="text-sm">This replaces the shortlist in this tab. Fees and availability come from the current course guide.</p>
   <Button className="min-h-11" onClick={()=>{list.replace(incoming);dismiss();}}>Use these courses</Button>
  </>:<p role="alert">This comparison is incomplete or out of date. Your shortlist is unchanged.</p>}
  <button className="min-h-11 px-3 underline" onClick={dismiss}>Dismiss comparison</button>
 </section>;
}
export function ExportComparison({items}:{items:StudyItem[]}){
 const url=comparisonLink(items);
 const [result,set]=useState('');
 if(!url)return null;
 return <details className="mb-3 text-sm">
  <summary className="min-h-11 cursor-pointer py-3 font-semibold">Continue on another device</summary>
  <p>Anyone with this link can see the selected public courses. It contains no application details.</p>
  <input className="my-2 min-h-11 w-full rounded-lg border bg-background px-3" aria-label="Public course comparison link" value={url} readOnly onFocus={e=>e.target.select()}/>
  <Button className="min-h-11" variant="outline" onClick={async()=>{
   try{await navigator.clipboard.writeText(url);set('Link copied. Open it on your other device.');}
   catch{set('Select the link above and copy it manually.');}
  }}>Copy comparison link</Button>
  <p role="status">{result}</p>
 </details>;
}
