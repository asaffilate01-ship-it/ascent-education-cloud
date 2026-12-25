import RequiredConnections from './RequiredConnections';
import {requiredServiceGap} from '@/lib/integrationActions';
import {AcceptanceQueue} from './AcceptanceQueue';
import DeliveryEvidence from './DeliveryEvidence';
import SchoolFollowups from './SchoolFollowups';
import DeliveryReview from './DeliveryReview';
import {useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {integrationCurrent,type ReadinessIntegration,readinessCheckCurrent,type ReadinessCheck} from '@/lib/readiness';

import StaffTaskBoard from '@/components/StaffTaskBoard';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {teachingSchools} from '@/lib/schoolRoutes';
import type {StaffTaskDraft} from '@/lib/admissionsTaskHandoff';
import {launchRows,phases} from '@/lib/centreLaunchPlan';

export function LaunchWork({checks,now,director,integrations=[]}:{integrations?:ReadinessIntegration[];checks:ReadinessCheck[];now:number;director:boolean}){
 const [phase,setPhase]=useState('0');
 const [pending,setPending]=useState(false);
 const [params,setParams]=useSearchParams();
 const school=teachingSchools.find(s=>s.slug===params.get('school'));
 const [work,setWork]=useState<StaffTaskDraft>();
 const rows=launchRows(school?.slug??null).filter(row=>
   phase==='all'||row.phase===phase||(phase==='first'&&row.number<=18)||(phase==='later'&&row.number>18)
 ).map(row=>({...row,items:row.keys.split(' ').map(key=>{
   const record=checks.find(c=>c.check_key===key);
   return {key,record,current:!!record&&readinessCheckCurrent(record,now)};
 })})).filter(row=>!pending||requiredServiceGap(row.services,integrations,now)||row.items.some(item=>!item.current));
 return <section className="surface-card space-y-4 p-4 sm:p-6" aria-label="Operational work">
  <h2 className="text-xl font-bold">Centre launch plan</h2>
  <p className="text-sm text-muted-foreground">12 phases · 28 workstreams. School selection filters follow-ups, programme links and public school links. Evidence, services and other work areas cover the whole centre.</p>
  <div className="flex flex-wrap items-center gap-3 text-sm">
   <label className="min-w-0 max-w-full font-semibold">School
    <select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={school?.slug??''} onChange={e=>{
     const next=new URLSearchParams(params);
     if(e.target.value)next.set('school',e.target.value);else next.delete('school');
     setParams(next,{replace:true,preventScrollReset:true});
    }}>
     <option value="">Centre-wide</option>
     {teachingSchools.map(s=><option key={s.slug} value={s.slug}>{s.title}</option>)}
    </select>
   </label>
   <label className="min-w-0 font-semibold">Phase
    <select className="mt-1 block min-h-11 w-full max-w-full rounded-lg border bg-background px-2" value={phase} onChange={e=>setPhase(e.target.value)}>
     <option value="first">01–18 · Core operations</option>
     <option value="later">19–28 · Services and release</option>
     <option value="all">All phases</option>
     {phases.map(([name],i)=><option key={name} value={i}>{i+1}. {name}</option>)}
    </select>
   </label>
   <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={pending} onChange={e=>setPending(e.target.checked)}/>Missing or expired evidence only</label>
  </div>
  {director&&<RequiredConnections rows={integrations} now={now} assign={setWork}/>}
  {director&&checks.length>0&&<AcceptanceQueue checks={checks} now={now} assign={setWork}/>}
  {director&&<DeliveryEvidence slug={school?.slug??null} checks={checks} now={now} assign={setWork}/>}
  {director&&<SchoolFollowups checks={checks} now={now} assign={setWork}/>}
  {director&&<DeliveryReview slug={school?.slug??null} checks={checks} now={now} assign={setWork}/>}
  <p role="status" className="text-sm">{rows.length} workstreams in view</p>
  <div className="grid gap-3 lg:grid-cols-2">
   {rows.map(row=><article key={row.title} className="min-w-0 rounded-xl border bg-background p-4 text-sm">
    <p className="text-xs font-semibold text-muted-foreground">{row.code} · {row.name}</p>
    <h3 className="my-2 text-base font-bold">{row.title}</h3>
    <p>{row.next}</p>
    {director&&<Link to={row.to} className="inline-flex min-h-11 items-center font-semibold text-primary underline" aria-label={'Open work area for '+row.title}>Open work area →</Link>}
    <button type="button" className="mr-2 min-h-11 rounded-lg border px-3 font-semibold text-primary sm:ml-3" aria-label={'Follow-ups for '+row.title} onClick={()=>setWork(row.draft)}>Follow-ups</button>
    {row.services.map(key=>{
     const service=integrations.find(i=>i.integration_key===key);
     return service?<button key={key} className="block min-h-11 text-left underline" onClick={()=>document.getElementById('readiness-integration-'+encodeURIComponent(service.id))?.scrollIntoView({block:'center'})}>
      {key.replaceAll('_',' ')} · {integrationCurrent(service,now)?'healthy':service.status==='healthy'?'health check overdue':service.status.replaceAll('_',' ')}
     </button>:<p key={key} className="text-muted-foreground">{key.replaceAll('_',' ')} · no centre record</p>;
    })}
    <details><summary className="min-h-11 cursor-pointer py-3">{row.items.filter(x=>x.current).length} of {row.items.length} evidence checks current</summary>
      {row.items.map(({key,record,current})=><div key={key}>{record?
       <button className="min-h-11 text-left underline" onClick={()=>{
        const target=document.getElementById('readiness-check-'+encodeURIComponent(record.id));
        target?.scrollIntoView({block:'start'});target?.querySelector<HTMLElement>('button,select,input,textarea')?.focus({preventScroll:true});
       }}>{key.replaceAll('_',' ')} · {current?'current':'review needed'}</button>:<p>{key.replaceAll('_',' ')} · missing from register</p>}</div>)}
    </details>
   </article>)}
  </div>
  <Dialog open={!!work} onOpenChange={open=>{if(!open)setWork(undefined)}}>
   <DialogContent className="max-h-[90dvh] w-[94vw] overflow-y-auto sm:max-w-3xl" onInteractOutside={e=>e.preventDefault()}>
    <DialogTitle className="pr-6">{work?.title}</DialogTitle>
    <DialogDescription>Review existing tasks before creating one. Completing a task leaves all approvals and evidence checks unchanged.</DialogDescription>
    {work&&<StaffTaskBoard workstream={work}/>}
   </DialogContent>
  </Dialog>
 </section>;
}
