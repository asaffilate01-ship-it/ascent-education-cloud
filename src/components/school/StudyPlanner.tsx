import {ExportComparison} from './ComparisonTransfer';
import type {Shortlist} from '@/hooks/useShortlist';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Bookmark,Calculator} from 'lucide-react';
import {budget,practiceGuide,studyKey,studyRates,type StudyItem} from '@/lib/studyPlanner';
import {formatPkr,type FeeMode} from '@/lib/januaryFees';

export function Comparison({list}:{list:Shortlist}){
 if(!list.items.length)return <p className="mb-4 flex items-center gap-2 text-sm"><Bookmark aria-hidden className="size-4"/>Shortlist up to three courses to compare in this tab.</p>;
 return <section aria-label="Course comparison" className="mb-5 rounded-2xl border bg-secondary/50 p-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">Your shortlist · {list.items.length}/3</h2>
   <button className="min-h-11 underline" onClick={list.clear}>Clear shortlist</button></div>
  <p className="mb-3 text-sm">Check the fee period before comparing. All figures are estimates.</p>
  <ExportComparison key={JSON.stringify(list.keys)} items={list.items}/>
  <div className="grid gap-3 md:grid-cols-3">{list.items.map(c=>{
    const rates=studyRates(c);
    return <div className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-4 text-sm [overflow-wrap:anywhere]" key={studyKey(c)}>
     <h3 className="font-bold">{c.title}</h3>
     {rates?<div className="space-y-1 tabular-nums"><p>Online · {formatPkr(rates.online)}</p><p>In class · {formatPkr(rates.centre)}</p><p>Per {rates.unit}</p></div>:<p>Ask for a quote for each format</p>}
     <p>{c.schedule||'Confirm your timetable with admissions.'}</p>
     <div className="mt-auto flex flex-wrap justify-between gap-2"><Link className="inline-flex min-h-11 items-center font-semibold underline" to={c.to}>View course</Link>
      <button className="min-h-11 underline" aria-label={'Remove '+c.title} onClick={()=>list.toggle(c)}>Remove</button></div>
    </div>
   })}</div>
 </section>;
}
export function PlanningTools({item,mode,list}:{item:StudyItem;mode:FeeMode;list:Shortlist}){
 const saved=list.keys.includes(studyKey(item));
 const [expanded,show]=useState(false);
 return <>
  <button type="button" aria-pressed={saved} disabled={!saved&&list.keys.length>=3}
    onClick={()=>list.toggle(item)} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary disabled:opacity-60">
   <Bookmark aria-hidden className={'size-4 '+(saved?'fill-current':'')}/>{saved?'Shortlisted · remove':list.keys.length>=3?'Shortlist full':'Add to shortlist'}
  </button>
  <details className="border-t text-sm" onToggle={e=>show(e.currentTarget.open)}>
   <summary className="cursor-pointer py-3 font-bold">Study plan, costs and careers</summary>
   {expanded&&<StudyDetails item={item} mode={mode}/>}
  </details>
 </>;
}
function StudyDetails({item,mode}:{item:StudyItem;mode:FeeMode}){
 const {steps,next}=practiceGuide(item);
 const rates=studyRates(item);
 const [parts,split]=useState(1),[months,setMonths]=useState(1);
 const total=rates?rates[mode]*months:0;
 return <div className="space-y-3 pb-4">
  {rates?<div className="space-y-2 rounded-xl bg-secondary/60 p-3">
    <h3 className="flex items-center gap-2 font-bold"><Calculator aria-hidden className="size-4"/>{mode==='centre'?'Jhelum':'Online'} budget</h3>
    {item.programme==='tuition'&&<label className="block">Months for two subjects <select className="min-h-11 rounded border bg-background px-2" value={months} onChange={e=>setMonths(Number(e.target.value))}>{Array.from({length:12},(_,i)=><option key={i}>{i+1}</option>)}</select></label>}
    <label className="block">Savings periods <select className="min-h-11 rounded border bg-background px-2" value={parts} onChange={e=>split(Number(e.target.value))}>{[1,2,3,4,6].map(n=><option key={n}>{n}</option>)}</select></label>
    <p aria-live="polite" className="font-semibold">Estimated tuition {formatPkr(total)}{parts>1?' · Set aside '+budget(total,parts).map(formatPkr).join(' + '):''}</p>
    <p>For planning only. Confirm instalments and external costs with admissions.</p>
   </div>:<p>Request tuition, exam, equipment and registration costs separately.</p>}
  {!!steps.length&&<><h3 className="font-bold">{item.tradingId?'Simulator practice':'Suggested weekly practice'}</h3>
   <p>Independent study ideas. Confirm the teaching syllabus with admissions.</p>
   <ol className="list-decimal space-y-2 pl-5">{steps.map((step,i)=><li key={i}>{step}</li>)}</ol></>}
  <h3 className="font-bold">Next steps</h3><p>{next}</p>
 </div>
}
