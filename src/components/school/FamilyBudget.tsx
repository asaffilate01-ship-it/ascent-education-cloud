import { useId, useState } from 'react';
import { routes, yearsFor, estimate, amount } from '@/lib/schoolPlanner';
import { Button } from '@/components/ui/button';
type Choice = {id:number; route:string; year:string; mode:'centre'|'online'; count:number; months:number};
const firstRoute=routes.find(r=>r.slug==='class-9')||routes[0];
const newChoice=(id:number):Choice=>({id,route:firstRoute.slug,year:yearsFor(firstRoute)[0].id,mode:'online',count:2,months:1});
export default function FamilyBudget(){
  const uid=useId();
  const [rows,setRows]=useState<Choice[]>([newChoice(1),newChoice(2)]);
  const [next,setNext]=useState(3);
  const priced=rows.map(r=>{
    const route=routes.find(x=>x.slug===r.route);
    return route?estimate(route,r.year,r.mode,r.months,r.count):null;
  });
  const known=priced.reduce<number>((total,p)=>total+(p??0),0);
  const missing=priced.filter(p=>p===null).length;
  const change=(id:number,values:Partial<Choice>)=>setRows(prev=>prev.map(r=>r.id===id?{...r,...values}:r));
  return <details className="mx-auto my-6 max-w-7xl rounded-2xl border bg-card p-4 sm:p-6">
    <summary className="cursor-pointer py-2 text-lg font-semibold">Compare fees for multiple learners</summary>
    <p className="my-3 text-sm">January 2027 planning estimate only. Two-subject monthly catalogue rates; additional subjects, private candidates and revision need a quote. No sibling discount or payment is assumed. No learner details are collected.</p>
    <div className="space-y-3">
      {rows.map((r,index)=>{
        const route=routes.find(x=>x.slug===r.route)||firstRoute;
        const prefix=uid+'-'+r.id;
        return <fieldset key={r.id} className="min-w-0 space-y-3 rounded-xl border p-3">
          <legend className="px-1 font-semibold">Learner {index+1}</legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label htmlFor={prefix+'-route'}>Tuition route
              <select id={prefix+'-route'} className="block min-h-11 w-full min-w-0 rounded-lg border bg-background p-2" value={r.route}
                onChange={e=>{const selected=routes.find(x=>x.slug===e.target.value);if(selected)change(r.id,{route:selected.slug,year:yearsFor(selected)[0].id});}}>
                {routes.map(x=><option key={x.slug} value={x.slug}>{x.name}</option>)}
              </select>
            </label>
            <label htmlFor={prefix+'-year'}>Year / fee band
              <select id={prefix+'-year'} className="block min-h-11 w-full min-w-0 rounded-lg border bg-background p-2" value={r.year}
                onChange={e=>change(r.id,{year:e.target.value})}>
                {yearsFor(route).map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>
            <label htmlFor={prefix+'-mode'}>Delivery
              <select id={prefix+'-mode'} className="block min-h-11 w-full rounded-lg border bg-background p-2" value={r.mode}
                onChange={e=>change(r.id,{mode:e.target.value==='centre'?'centre':'online'})}>
                <option value="online">Online</option><option value="centre">Jhelum centre</option>
              </select>
            </label>
            <label htmlFor={prefix+'-count'}>Subjects
              <select id={prefix+'-count'} className="block min-h-11 w-full rounded-lg border bg-background p-2" value={r.count}
                onChange={e=>change(r.id,{count:Number(e.target.value)})}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select>
            </label>
            <label htmlFor={prefix+'-months'}>Budget period
              <select id={prefix+'-months'} className="block min-h-11 w-full rounded-lg border bg-background p-2" value={r.months}
                onChange={e=>change(r.id,{months:Number(e.target.value)})}>{[1,3,6,12].map(n=><option key={n} value={n}>{n} month{n===1?'':'s'}</option>)}</select>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{priced[index]===null?'Quote required':amount(priced[index]!)}</strong>
            <Button variant="outline" type="button" disabled={rows.length===1} onClick={()=>setRows(prev=>prev.filter(x=>x.id!==r.id))}>Remove learner {index+1}</Button></div>
        </fieldset>;
      })}
    </div>
    <Button className="mt-3" variant="outline" type="button" disabled={rows.length>=10} onClick={()=>{setRows(prev=>[...prev,newChoice(next)]);setNext(n=>n+1);}}>Add another learner</Button>
    <div role="status" className="mt-4 space-y-1 rounded-lg bg-muted p-3">
      <strong>{missing?'Known subtotal':'Estimated family total'} · {amount(known)}</strong>
      {missing>0&&<p>{missing} learner{missing===1?' needs':'s need'} an admissions quote; this subtotal is not the full family cost.</p>}
      <p className="text-sm">Selected budget periods only; external exam fees and unpriced services are separate.</p>
    </div>
  </details>;
}
