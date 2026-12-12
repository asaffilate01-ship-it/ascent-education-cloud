import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {portfolioDeliveryEvidence,type PortfolioGate} from '@/lib/portfolioDeliveryPhases';
import type {ReadinessCheck,ReadinessIntegration} from '@/lib/readiness';

function Gate({gate}:{gate:PortfolioGate}){
 const label=gate.key.replace(/_/g,' ');
 return <li className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b border-border/60 pb-2 last:border-0">
  <span className="min-w-0 flex-1 break-words text-sm">{gate.kind==='check'&&gate.recordId?<a className="underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={'#readiness-check-'+encodeURIComponent(gate.recordId)}>{label}</a>:label}<span className="block text-xs text-muted-foreground">{gate.kind==='check'?'Launch review':'Integration health'}</span></span>
  <span className={gate.state==='current'?'text-xs text-muted-foreground':'text-xs font-medium text-amber-700 dark:text-amber-300'}>{gate.state==='current'?'Evidence current':gate.state==='missing'?'Record missing':'Review required'}</span>
 </li>;
}
export default function PortfolioDeliveryReadiness({checks,integrations,now}:{checks:ReadinessCheck[];integrations:ReadinessIntegration[];now:number}){
 const [selected,setSelected]=useState('all'),[outstandingOnly,setOutstandingOnly]=useState(false);
 const {phases,unmappedChecks,unmappedProviders}=portfolioDeliveryEvidence(checks,integrations,now);
 const shown=phases.filter(p=>selected==='all'||p.id===selected);
 const allGates=phases.flatMap(p=>p.gates),missing=allGates.filter(g=>g.state==='missing').length,current=allGates.filter(g=>g.state==='current').length;
 return <section className="surface-card min-w-0 space-y-4 p-4 sm:p-6" aria-labelledby="portfolio-delivery-heading">
  <div><h2 id="portfolio-delivery-heading" className="text-lg font-semibold">Portfolio roadmap · P0–P12</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">This is the 12 December portfolio roadmap, separate from the existing P0–P9 operational programme below. It reads verified centre-scoped launch records, not live provider tests. Even current evidence does not establish phase completion or permission to launch.</p></div>
  <dl className="grid gap-2 sm:grid-cols-3">
   {[['Mapped records',allGates.length],['Current evidence',current],['Missing records',missing]].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border bg-background p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd></div>)}
  </dl>
  <div className="flex flex-wrap items-end gap-2">
   <label className="min-w-0 flex-[1_1_14rem] text-sm font-medium">Portfolio workstream<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2" value={selected} onChange={e=>setSelected(e.target.value)}><option value="all">All 13 workstreams</option>{phases.map(p=><option key={p.id} value={p.id}>{p.id} — {p.title}</option>)}</select></label>
   <Button type="button" variant={outstandingOnly?'default':'outline'} aria-pressed={outstandingOnly} onClick={()=>setOutstandingOnly(v=>!v)}>Outstanding records only</Button>
   {(selected!=='all'||outstandingOnly)&&<Button type="button" variant="ghost" onClick={()=>{setSelected('all');setOutstandingOnly(false);}}>Reset workstream filters</Button>}
  </div>
  <p role="status" className="text-sm text-muted-foreground">{shown.length} of {phases.length} workstreams shown; {allGates.length-current} mapped records outstanding overall.</p>
  <div className="grid gap-3 lg:grid-cols-2">{shown.map(p=><article key={p.id} aria-label={p.id+' '+p.title} className="min-w-0 rounded-xl border bg-background p-3 sm:p-4 space-y-3 [overflow-wrap:anywhere]">
   <h3 className="font-semibold">{p.id} · {p.title}</h3>
   <p className="text-xs text-muted-foreground">{p.current} of {p.gates.length} mapped records current · {p.missing} missing</p>
   <p className="text-xs text-muted-foreground">{p.depends.length?'Planned prerequisites: '+p.depends.join(', '):'Foundation workstream'}</p>
   <ul className="space-y-2">{p.gates.filter(g=>!outstandingOnly||g.state!=='current').map(g=><Gate key={g.kind+':'+g.key} gate={g}/>)}</ul>
   {outstandingOnly&&p.outstanding===0&&<p className="text-sm text-muted-foreground">No outstanding mapped records. Separate acceptance still required.</p>}
   <div className="border-t pt-3"><h4 className="text-sm font-semibold">Separate acceptance required</h4><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.acceptance}</p></div>
  </article>)}</div>
  {(unmappedChecks.length>0||unmappedProviders.length>0)&&<section className="min-w-0 rounded-xl border p-4 [overflow-wrap:anywhere]" aria-label="Unmapped readiness records"><h3 className="font-semibold">Additional records require mapping</h3><p className="mt-1 text-sm text-muted-foreground">New records are not included in the mapped totals. Review them in the launch register; they must not be silently treated as accepted.</p><ul className="mt-2 space-y-1 text-sm">{unmappedChecks.map(c=><li key={'check:'+c.id}>{c.check_key.replace(/_/g,' ')} — launch review</li>)}{unmappedProviders.map(i=><li key={'provider:'+i.id}>{i.integration_key.replace(/_/g,' ')} — integration health</li>)}</ul></section>}
  <p className="text-xs text-muted-foreground">No gate can be activated, reviewed or waived here. Use the existing authorised launch review, provider operations and managed release process.</p>
 </section>;
}
