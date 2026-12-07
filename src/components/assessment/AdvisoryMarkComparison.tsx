import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {comparableSource,compareAdvisoryDraft,type ComparisonSource} from '@/lib/assessment/advisoryComparison';
import {ADVISORY_PROMPT_VERSION} from '../../../supabase/functions/_shared/assessment-draft-validation';
type Report=NonNullable<ReturnType<typeof compareAdvisoryDraft>>;
export default function AdvisoryMarkComparison(source:ComparisonSource){
 const [status,setStatus]=useState<'idle'|'loading'|'none'|'error'|'ready'>('idle');
 const [report,setReport]=useState<Report|null>(null),alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const allowed=comparableSource(source);
 async function compare(){
  if(!allowed||lock.current)return;
  lock.current=true;setReport(null);setStatus('loading');
  try{
   // Existing RLS remains authoritative. Limit the read to the exact allocated
   // attempt, current marker, frozen rubric and drafts created before this mark.
   const result=await db.from('unipathway_assessment_ai_drafts')
    .select('id,tenant_id,attempt_id,requested_by,rubric_version,prompt_version,model_name,created_at,criteria_results,suggested_raw_score,strengths,missing_work,feedback')
    .eq('tenant_id',source.tenant).eq('attempt_id',source.attempt).eq('requested_by',source.marker)
    .eq('rubric_version',source.rubricVersion).eq('prompt_version',ADVISORY_PROMPT_VERSION)
    .lte('created_at',source.markedAt).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1);
   if(!alive.current)return;
   if(result.error||!Array.isArray(result.data)||result.data.length>1)throw Error();
   if(!result.data.length){setStatus('none');return;}
   const verified=compareAdvisoryDraft(source,result.data[0]);
   if(!verified)throw Error();
   setReport(verified);setStatus('ready');
  }catch{if(alive.current)setStatus('error');}
  finally{lock.current=false;}
 }
 const fmt=(n:number)=>Number(n.toFixed(2)).toString();
 return <section className="rounded-xl border bg-card p-3 sm:p-5 space-y-3 min-w-0" aria-label="Advisory and human mark comparison">
  <h2 className="font-semibold">AI and human marking comparison</h2>
  <p className="text-sm text-muted-foreground">Optional quality evidence for this allocated review. Load the latest compatible advisory draft dated before the recorded human mark. This does not show whether the assessor adopted that draft, measure marking accuracy, or affect the approved result.</p>
  {!allowed?<p className="text-sm">A complete current rubric, human score and marked timestamp are required. Independent review remains available.</p>:<Button variant="outline" disabled={status==='loading'} className="min-h-11" onClick={()=>void compare()}>{status==='loading'?'Checking private draft…':report?'Refresh comparison':'Compare earlier AI draft'}</Button>}
  {status==='none'&&<p role="status" className="text-sm">No compatible earlier advisory draft was returned. Manual marking remains valid.</p>}
  {status==='error'&&<p role="alert" className="text-sm">The advisory comparison could not be verified. Review the original submission and human mark instead.</p>}
  {report&&<div className="space-y-3"><p className="text-xs break-words text-muted-foreground">Model: {report.model} · Draft {report.draftId.slice(0,8)} · Rubric {source.rubricVersion} · Human revision {source.revision}</p>
   <div className="grid grid-cols-1 gap-2 sm:grid-cols-3"><div className="rounded-lg border p-3"><p className="text-xs">Earlier advisory points</p><p className="text-xl font-semibold">{fmt(report.advisoryTotal)}/100</p></div><div className="rounded-lg border p-3"><p className="text-xs">Human raw points</p><p className="text-xl font-semibold">{fmt(report.humanTotal)}/100</p></div><div className="rounded-lg border p-3"><p className="text-xs">Criteria with different points</p><p className="text-xl font-semibold">{report.differingCriteria}/{report.rows.length}</p></div></div>
   <div className="space-y-2">{report.rows.map(r=><article key={r.code} className="rounded-lg border p-3"><h3 className="text-sm font-semibold break-words">{r.code} · maximum {fmt(r.maximum)}</h3><div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 text-sm"><p>AI: {fmt(r.advisory)}</p><p>Human: {fmt(r.human)}</p><p>Difference: {r.difference>0?'+':''}{fmt(r.difference)}</p></div></article>)}</div>
   <p className="text-xs text-muted-foreground">Differences are a review prompt, not a finding of error or bias. Compare the evidence against each published criterion; do not prefer the AI or human score solely because of the difference.</p>
  </div>}
 </section>;
}
