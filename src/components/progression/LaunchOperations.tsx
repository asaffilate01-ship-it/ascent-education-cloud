import {useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {launchWorkspaceLinks} from '@/lib/launchWorkspaceLinks';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {launchActionPlan,launchWorkstreamEvidence} from '@/lib/launchWorkstreams';
import type {ReadinessCheck,ReadinessIntegration} from '@/lib/readiness';

export default function LaunchOperations({checks,integrations,now,role}:{checks:ReadinessCheck[];integrations:ReadinessIntegration[];now:number;role?:string}){
 const [priority,setPriority]=useState('all'),[query,setQuery]=useState(''),[outstanding,setOutstanding]=useState(true);
 const [downloadError,setDownloadError]=useState(false);
 const rows=useMemo(()=>launchWorkstreamEvidence(checks,integrations,now),[checks,integrations,now]);
 const q=query.trim().toLowerCase();
 const shown=rows.filter(r=>(priority==='all'||r.priority===priority)&&(!outstanding||r.outstanding>0)&&[r.title,r.owner,r.next,...r.gates.map(g=>g.key.replace(/_/g,' ')),...launchWorkspaceLinks(r.id,role).map(item=>item.label)].join(' ').toLowerCase().includes(q));
 function download(){
  setDownloadError(false);
  try{
   const blob=new Blob([JSON.stringify(launchActionPlan(checks,integrations,now),null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   const a=document.createElement('a');
   a.href=url;a.download='unipathway-launch-action-plan.json';
   document.body.appendChild(a);
   try{a.click();}finally{a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }catch{setDownloadError(true);}
 }
 return <section className="rounded-2xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="launch-operations-heading">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Launch operations</p><h2 id="launch-operations-heading" className="mt-1 text-xl font-bold">P0–P2 action queue</h2><p className="mt-2 text-sm text-muted-foreground">{rows.length} release workstreams using the current verified centre evidence. This is separate from the P0–P9 technical delivery phases. Mapped evidence is not a completed integration or permission to launch.</p></div>
   <Button variant="outline" className="min-h-11" onClick={download}>Download action plan</Button>
  </div>
  {downloadError&&<p role="alert" className="text-sm">The device could not download the action plan. Review the queue below.</p>}
  <div className="grid gap-2 sm:grid-cols-3">{['P0','P1','P2'].map(p=>{const group=rows.filter(r=>r.priority===p);return <button type="button" key={p} aria-pressed={priority===p} onClick={()=>setPriority(old=>old===p?'all':p)} className="min-h-20 rounded-xl border p-3 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><span className="block text-sm font-semibold">{p} · {group.length} workstreams</span><span className="mt-2 block text-xl font-bold tabular-nums">{group.filter(r=>r.outstanding>0).length} with gaps</span></button>})}</div>
  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Find launch action<Input type="search" value={query} maxLength={120} className="mt-1 min-h-11" onChange={e=>setQuery(e.target.value)} placeholder="Registration, recruitment or email"/></label><label className="block text-sm font-medium">Launch priority<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={priority} onChange={e=>setPriority(e.target.value)}><option value="all">All priorities</option><option>P0</option><option>P1</option><option>P2</option></select></label></div>
  <div className="flex flex-wrap items-center gap-3"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={outstanding} onChange={e=>setOutstanding(e.target.checked)}/> Outstanding mapped evidence only</label><Button variant="ghost" onClick={()=>{setPriority('all');setQuery('');setOutstanding(false);}}>Show all workstreams</Button></div>
  <p role="status" className="text-sm text-muted-foreground">{shown.length} of {rows.length} workstreams shown. Separate acceptance is required even when mapped records are current.</p>
  <div className="grid gap-3 xl:grid-cols-2">{shown.map(r=><article key={r.id} className="min-w-0 rounded-xl border p-4 space-y-3 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-semibold text-primary">{r.priority}</p><h3 className="mt-1 font-semibold">{r.title}</h3></div><span className="text-xs text-muted-foreground">{r.current}/{r.gates.length} mapped records current</span></div><p className="text-xs text-muted-foreground">Suggested owner: {r.owner}</p><p className="text-sm"><strong>Next action:</strong> {r.next}</p><details className="rounded-lg border bg-secondary/20 p-3"><summary className="min-h-10 cursor-pointer text-sm font-semibold">Review evidence ({r.outstanding} outstanding)</summary><ul className="mt-2 divide-y">{r.gates.map(g=><li key={g.key} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"><span className="min-w-0 break-words">{g.recordId?<a href={(g.kind==='check'?'#readiness-check-':'#readiness-integration-')+encodeURIComponent(g.recordId)} className="underline underline-offset-2">{g.key.replace(/_/g,' ')}</a>:g.key.replace(/_/g,' ')}{g.required?(g.kind==='check'?' · non-waivable pass':' · required provider'):''}</span><span className="font-medium">{g.state==='current'?'Current record':g.state==='missing'?'Missing record':'Review required'}</span></li>)}</ul></details>{launchWorkspaceLinks(r.id,role).length>0&&<nav aria-label={r.title+' review workspaces'} className="space-y-2 border-t pt-3"><p className="text-sm font-semibold">Review in workspace</p><div className="flex flex-wrap gap-2">{launchWorkspaceLinks(r.id,role).map(item=><Link key={item.path} to={item.path} className="inline-flex min-h-11 min-w-0 items-center rounded-lg border px-3 py-2 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{item.label}</Link>)}</div></nav>}<p className="border-t pt-3 text-xs text-muted-foreground">{r.separate}</p></article>)}</div>
  {!shown.length&&<p className="rounded-lg border p-3 text-sm">No workstreams match. Show all to see separate acceptance requirements.</p>}
 </section>;
}
