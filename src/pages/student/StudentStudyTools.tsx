import RevisionCheck from '@/components/school/RevisionCheck';
import StudyReminder from '@/components/StudyReminder';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {BookOpen,CalendarDays,FileText,ShieldCheck} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {supabase} from '@/integrations/supabase/client';
import {readStudyEvidence,studyEvidencePath,studyTools,studyEvidenceView,readBoundedStudyResponse,type StudyEvidence,type StudentReadTool,type StudyDeadlineFilter} from '@/lib/studyEvidence';
import {pakistanClassTime} from '@/lib/classroomExperience';
const icons=[BookOpen,CalendarDays,FileText,CalendarDays,CalendarDays];
export default function StudentStudyTools(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||user.role!=='student'||!user.roles?.includes('student'))return <DashboardLayout title="Study tools"><p role="alert">A verified student role and centre assignment are required.</p></DashboardLayout>;
 return <StudyWorkspace key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} userId={user.id}/>;
}
function StudyWorkspace({userId}:{userId:string}){
 const [selected,setSelected]=useState<StudentReadTool>('list_my_coursework_deadlines'),[result,setResult]=useState<StudyEvidence|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const [search,setSearch]=useState('');
 const [deadlineFilter,setDeadlineFilter]=useState<StudyDeadlineFilter>('all');
 const active=useRef(true),generation=useRef(0),controller=useRef<AbortController|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;controller.current?.abort();};},[]);
 function reset(tool:StudentReadTool){generation.current++;controller.current?.abort();controller.current=null;setSelected(tool);setResult(null);setSearch('');setDeadlineFilter('all');setError('');setLoading(false);}
 async function run(){
  if(controller.current)return;
  const token=++generation.current,c=new AbortController();controller.current=c;setResult(null);setSearch('');setDeadlineFilter('all');setError('');setLoading(true);
  const current=()=>active.current&&generation.current===token&&!c.signal.aborted;
  const timeout=window.setTimeout(()=>{if(!current())return;c.abort();generation.current++;controller.current=null;setLoading(false);setError('The source check timed out. Retry or open the original workspace.');},15000);
  try{
   const auth=await supabase.auth.getSession();
   if(!current())return;
   if(auth.error||auth.data.session?.user.id!==userId)throw Error();
   const r=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/unipathway-student-read-tools',{method:'POST',signal:c.signal,cache:'no-store',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+auth.data.session.access_token},body:JSON.stringify({tool:selected})});
   if(!r.ok)throw Error();
   const evidence=readStudyEvidence(await readBoundedStudyResponse(r,current),selected);
   if(current())setResult(evidence);
  }catch{if(active.current&&generation.current===token)setError('Study sources could not be verified. The service may not be activated, or your access or connection may have changed. Open the original workspace or retry.');}
  finally{window.clearTimeout(timeout);if(active.current&&generation.current===token){setLoading(false);controller.current=null;}}
 }
 function cancel(){generation.current++;controller.current?.abort();controller.current=null;setLoading(false);setError('Source check cancelled. No result was accepted.');}
 const choice=studyTools.find(t=>t.id===selected)!;
 const matches=result?studyEvidenceView(result,search,deadlineFilter):[];
 const filtered=!!search.trim()||deadlineFilter!=='all';
 return <DashboardLayout title="Source-backed study tools" subtitle="Review your authorised learning records without sending them to an AI model">
  <section className="rounded-2xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="study-tool-heading">
   <div className="flex items-start gap-3"><ShieldCheck className="size-6 shrink-0 text-primary" aria-hidden="true"/><div><h2 id="study-tool-heading" className="text-lg font-semibold">Choose a verified source</h2><p className="text-sm text-muted-foreground">These optional read-only tools retrieve existing records using your account. They do not create assignments, issue grades, or make decisions about your qualifications.</p></div></div>
   <fieldset className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"><legend className="sr-only">Study source</legend>{studyTools.map((t,i)=>{const Icon=icons[i];return <label key={t.id} className={'flex min-h-16 min-w-0 cursor-pointer gap-3 rounded-xl border p-3 focus-within:ring-2 focus-within:ring-ring '+(selected===t.id?'border-primary bg-primary/5':'bg-background')}><input type="radio" name="study-tool" checked={selected===t.id} onChange={()=>reset(t.id)}/><div className="min-w-0"><Icon className="mb-2 size-5 text-primary" aria-hidden="true"/><span className="block font-semibold text-sm">{t.label}</span><span className="block text-xs text-muted-foreground">{t.description}</span></div></label>;})}</fieldset>
   <div className="flex flex-wrap gap-2"><Button className="min-h-11 whitespace-normal h-auto" disabled={loading} onClick={()=>void run()}>{loading?'Checking source…':'Retrieve '+choice.label.toLowerCase()}</Button>{loading&&<Button className="min-h-11" variant="outline" onClick={cancel}>Cancel check</Button>}<Button variant="outline" asChild><Link to={choice.path}>Open original workspace</Link></Button></div>
   {loading&&<p role="status">Checking your enrolment and released records…</p>}
   {error&&<p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
   {result&&<div className="space-y-3 border-t pt-4"><div><h3 className="font-semibold">{choice.label}</h3><p role="status" className="text-sm text-muted-foreground">{result.items.length} authorised record(s) returned · checked {pakistanClassTime(result.asOf)} PKT</p></div><p className="text-sm">{result.notice}</p><p className="text-xs text-muted-foreground">This is a bounded source response (up to 50 records), not a complete academic record or AI-generated assessment.</p>{result.items.length>0&&<div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm font-medium">Search returned records<input type="search" maxLength={120} value={search} onChange={e=>setSearch(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" placeholder="Title, level or resource type"/></label>{search&&<Button variant="outline" onClick={()=>setSearch('')}>Clear search</Button>}</div>}{selected==='list_my_coursework_deadlines'&&result.items.length>0&&<div className="space-y-2 rounded-lg border bg-muted/30 p-3"><label className="block text-sm font-medium">Deadline review<select value={deadlineFilter} onChange={e=>setDeadlineFilter(e.target.value as StudyDeadlineFilter)} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 sm:max-w-xs"><option value="all">All deadlines — attention first</option><option value="attention">Dates needing attention</option><option value="planned">Upcoming coursework</option></select></label><p className="text-xs text-muted-foreground">Timing uses the verified source check above, not the current device clock. It does not confirm submission eligibility or remaining attempts. Retrieve again for a fresh snapshot.</p></div>}{filtered&&<p role="status" className="text-sm">{matches.length} of {result.items.length} returned records match.</p>}
    {!result.items.length?<p className="rounded-lg border p-3 text-sm">No records in this verified result.</p>:!matches.length?<p className="rounded-lg border p-3 text-sm">No returned records match your filters. <button type="button" className="inline-flex min-h-11 items-center font-semibold underline" onClick={()=>{setSearch('');setDeadlineFilter('all');}}>Clear filters</button></p>:<ul className="divide-y rounded-lg border">{matches.map(({item:r,source,guidance})=><li key={String(r.recordId)} className="min-w-0 p-3 space-y-1 sm:p-4"><h4 className="font-medium break-words">{String(r.title)}</h4>{selected==='list_my_coursework_deadlines'&&<p className="text-sm">Due {pakistanClassTime(String(r.dueAt))} PKT · submission cutoff {pakistanClassTime(String(r.submissionCutoff))} PKT</p>}{guidance&&<div className="mt-2 border-l-2 border-primary/40 pl-3"><p className="text-sm font-semibold">{guidance.label}</p><p className="text-xs leading-relaxed text-muted-foreground">{guidance.detail}</p>{(guidance.priority==='planned'||guidance.priority==='due-soon')&&<StudyReminder kind="deadline" start={r.dueAt}/>}</div>}{selected==='list_my_programmes'&&<p className="text-sm text-muted-foreground">{[r.level,r.awardingBody,r.catalogueStatus].filter(v=>v!=null).map(String).join(' · ')}</p>}{(selected==='list_my_timetable'||selected==='list_my_next_class')&&<><p className="text-sm">{pakistanClassTime(String(r.startsAt))} – {pakistanClassTime(String(r.endsAt))} PKT</p><StudyReminder kind="class" start={r.startsAt} end={r.endsAt}/></>}{selected==='list_my_published_materials'&&<p className="text-sm text-muted-foreground">{String(r.kind||'Resource')}</p>}<Link to={studyEvidencePath(selected,r)} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Open source workspace</Link><p className="text-xs break-all text-muted-foreground">Source: {source.recordType} · {source.recordId}</p></li>)}</ul>}
   </div>}
  </section>
  <p className="mt-3 text-xs text-muted-foreground">The record reader does not call a generative model. Source titles are untrusted record metadata, not instructions. The separate AI Study Tutor remains subject to provider activation and its own usage limits.</p>
 <div className="mt-6"><RevisionCheck coach/></div>
 </DashboardLayout>;
}
