import {useState} from 'react';
import {Link} from 'react-router-dom';
import {readinessCheckCurrent,type ReadinessCheck} from '@/lib/readiness';

import {phases} from '@/lib/centreLaunchPlan';

export function LaunchWork({checks,now,director}:{checks:ReadinessCheck[];now:number;director:boolean}){
 const [phase,setPhase]=useState('0');
 const [pending,setPending]=useState(false);
 const rows=phases.flatMap(([name,tasks],i)=>tasks.map(([title,to,keys,next])=>({
   phase:String(i),name,title,to,next,items:keys.split(' ').map(key=>{
     const record=checks.find(c=>c.check_key===key);
     return {key,record,current:!!record&&readinessCheckCurrent(record,now)};
   })
 }))).filter(row=>(phase==='all'||row.phase===phase)&&(!pending||row.items.some(item=>!item.current)));
 return <section className="surface-card space-y-4 p-4 sm:p-6" aria-label="Operational work">
  <h2 className="text-xl font-bold">Centre launch plan</h2>
  <p className="text-sm text-muted-foreground">12 phases · 28 workstreams. Evidence can support several tasks. Check the actual work and provider status separately before signing off.</p>
  <div className="flex flex-wrap items-center gap-3 text-sm">
   <label className="min-w-0 font-semibold">Phase
    <select className="mt-1 block min-h-11 w-full max-w-full rounded-lg border bg-background px-2" value={phase} onChange={e=>setPhase(e.target.value)}>
     <option value="all">All phases</option>
     {phases.map(([name],i)=><option key={name} value={i}>{i+1}. {name}</option>)}
    </select>
   </label>
   <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={pending} onChange={e=>setPending(e.target.checked)}/>Missing or expired evidence only</label>
  </div>
  <p role="status" className="text-sm">{rows.length} workstreams in view</p>
  <div className="grid gap-3 lg:grid-cols-2">
   {rows.map(row=><article key={row.title} className="min-w-0 rounded-xl border bg-background p-4 text-sm">
    <p className="text-xs font-semibold text-muted-foreground">{row.name}</p>
    <h3 className="my-2 text-base font-bold">{row.title}</h3>
    <p>{row.next}</p>
    {director&&<Link to={row.to} className="inline-flex min-h-11 items-center font-semibold text-primary underline" aria-label={'Open work area for '+row.title}>Open work area →</Link>}
    <details><summary className="min-h-11 cursor-pointer py-3">{row.items.filter(x=>x.current).length} of {row.items.length} evidence checks current</summary>
      {row.items.map(({key,record,current})=><div key={key}>{record?
       <button className="min-h-11 text-left underline" onClick={()=>{
        const target=document.getElementById('readiness-check-'+encodeURIComponent(record.id));
        target?.scrollIntoView({block:'start'});target?.querySelector<HTMLElement>('button,select,input,textarea')?.focus({preventScroll:true});
       }}>{key.replaceAll('_',' ')} · {current?'current':'review needed'}</button>:<p>{key.replaceAll('_',' ')} · missing from register</p>}</div>)}
    </details>
   </article>)}
  </div>
 </section>;
}
