import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {managedRelease,managedPreflightSql,managedReleaseSummary,managedHandoffText,readManagedReport,type ManagedReport} from '@/lib/managedReleaseHandoff';

export default function ManagedReleaseHandoff(){
 const [raw,setRaw]=useState(''),[report,setReport]=useState<ManagedReport|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[priority,setPriority]=useState('all');
 const rows=managedReleaseSummary(report),shown=rows.filter(r=>priority==='all'||r.priority===priority);
 async function copy(value:string,label:string){
  setNotice('');
  try{await navigator.clipboard.writeText(value);setNotice(label+' copied. Review the project and instructions before using it.');}
  catch{setNotice('Clipboard unavailable. Open the source document or select the text manually.');}
 }
 function parse(){
  setNotice('');const result=readManagedReport(raw);setReport(result);
  setError(result?'':'The snapshot did not match the complete expected metadata-only report. No release status is inferred.');
  if(result)setRaw('');
 }
 return <details className="surface-card my-5 min-w-0 rounded-2xl border bg-card p-4 sm:p-6" aria-label="Managed database release handoff">
 <summary className="min-h-11 cursor-pointer text-lg font-semibold">P0 · Managed database installation handoff</summary>
 <div className="space-y-4"><p className="text-sm text-muted-foreground">Use the confirmed {managedRelease.project} Lovable project. This ordered source inventory is not a migration runner. It does not request database credentials, change live records or enable gates.</p>
 <p className="rounded-lg border p-3 text-sm">Project reference: <span className="font-mono break-all">{managedRelease.projectId}</span>. A matching tenant slug alone does not authenticate the database.</p>
 <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>void copy(managedPreflightSql,'Metadata-only preflight')}>Copy read-only preflight SQL</Button><Button variant="outline" onClick={()=>void copy(managedHandoffText(report),'Managed release instructions')}>Copy ordered release handoff</Button></div>
 <details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Review preflight query</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{managedPreflightSql}</pre></details>
 <label className="block text-sm font-medium">Import metadata-only JSON response<textarea value={raw} onChange={e=>{setRaw(e.target.value);setReport(null);setError('');}} rows={4} maxLength={128*1024} placeholder="Paste the complete read-only report or its rows wrapper" className="mt-1 w-full rounded-lg border bg-background p-3 text-sm"/></label>
 <p className="text-xs text-muted-foreground">Paste only the report from the exact preflight, not secrets, learner records, function definitions or connection details. This preview stays in memory. An imported snapshot is user-supplied, not independently verified.</p>
 <div className="flex flex-wrap gap-2"><Button disabled={!raw.trim()} onClick={parse}>Review metadata snapshot</Button><Button variant="outline" onClick={()=>{setRaw('');setReport(null);setError('');setNotice('');}}>Clear snapshot</Button></div>
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
 {report&&<><p className="text-xs text-muted-foreground">Imported snapshot: {report.checked_at} · metadata only</p><div className="grid gap-2 sm:grid-cols-3">{[['Missing objects',report.checks.filter(c=>c.status==='missing').length],['Review required',report.checks.filter(c=>c.status==='review_required').length],['Present metadata only',report.checks.filter(c=>c.status==='present_metadata_only').length]].map(([label,count])=><article key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold tabular-nums">{count}</p></article>)}</div></>}
 <label className="block text-sm font-medium">Installation priority<select value={priority} onChange={e=>setPriority(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3 sm:max-w-xs"><option value="all">All steps</option><option value="P0">P0 · launch blockers</option><option value="P1">P1 · dependent services</option></select></label>
 <p className="text-sm text-muted-foreground">{shown.length} of {rows.length} steps. Preserve dependency order and keep service gates disabled until independent acceptance.</p>
 <div className="grid gap-3 xl:grid-cols-2">{shown.map(step=><article key={step.id} className="min-w-0 rounded-xl border p-4 space-y-2 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{rows.findIndex(r=>r.id===step.id)+1}. {step.title}</h3><span className="text-xs text-muted-foreground">{step.priority} · {step.state}</span></div>{step.requires.length>0&&<p className="text-xs text-muted-foreground">Depends on: {step.requires.join(', ')}</p>}{step.referenceOnly&&<p className="text-xs font-semibold">Historical reference only — managed equivalent needed; do not replay.</p>}<p className="text-sm">{step.acceptance}</p><details className="rounded-lg border p-2"><summary className="min-h-10 cursor-pointer text-sm font-medium">Source and metadata checks</summary><ul className="mt-2 space-y-1 text-xs">{step.sources.map(p=><li key={p} className="font-mono break-all">{p}</li>)}</ul>{step.checks.length>0&&<ul className="mt-2 divide-y text-xs">{step.checks.map(c=><li key={c.object_name} className="flex flex-wrap justify-between gap-2 py-2"><span className="break-all">{c.object_name}</span><span>{c.status.replace(/_/g,' ')}</span></li>)}</ul>}</details></article>)}</div>
 <p className="text-xs text-muted-foreground">P2 remains separate: actual role tests, device acceptance, provider receipts, published build and security review. No imported status can clear a launch gate.</p>
 </div></details>;
}
