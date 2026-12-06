import {useEffect,useMemo,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {CheckCircle2,Clock3,CircleDashed,ShieldAlert} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {supabase} from '@/integrations/supabase/client';
import type {IeltsTrack} from '@/lib/ieltsCurriculum';
import {buildIeltsEvidenceCoverage,type ReadinessSubmission,type ReadinessSpeaking} from '@/lib/ieltsReadiness';

const db:SupabaseClient=supabase;
export default function IELTSReadinessPanel({tenant,student,track,submissions,onSelectWeek}:{
 tenant:string;student:string;track:IeltsTrack;
 submissions:ReadinessSubmission[];
 onSelectWeek:(week:number)=>void;
}){
 return <EvidencePanel key={JSON.stringify([tenant,student,track])} tenant={tenant} student={student} track={track} submissions={submissions} onSelectWeek={onSelectWeek}/>;
}
function EvidencePanel({tenant,student,track,submissions,onSelectWeek}:{tenant:string;student:string;track:IeltsTrack;submissions:ReadinessSubmission[];onSelectWeek:(week:number)=>void}){
 const [speaking,setSpeaking]=useState<ReadinessSpeaking[]>([]);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(true);
 const [version,setVersion]=useState(0);
 useEffect(()=>{
  let cancelled=false;
  setLoading(true);setError('');setSpeaking([]);
  db.from('ielts_speaking_recordings').select('reviewed_at,teacher_feedback')
   .eq('tenant_id',tenant).eq('student_id',student).eq('track',track)
   .order('created_at',{ascending:false}).limit(30).then(({data,error:queryError})=>{
      if(cancelled)return;
      if(queryError)setError('Speaking evidence is not yet available for this centre. This summary may be incomplete.');
      else setSpeaking((data||[]) as ReadinessSpeaking[]);
      setLoading(false);
   });
  return ()=>{cancelled=true;};
 },[tenant,student,track,version]);
 const complete=!loading&&!error;
 const summary=useMemo(()=>buildIeltsEvidenceCoverage(submissions,speaking),[submissions,speaking]);
 const statuses={
  reviewed:{label:'Tutor-reviewed',Icon:CheckCircle2,className:'text-success'},
  submitted:{label:'Recorded',Icon:CheckCircle2,className:'text-success'},
  awaiting_tutor:{label:'Awaiting tutor',Icon:Clock3,className:'text-amber-700 dark:text-amber-300'},
  not_started:{label:'Not started',Icon:CircleDashed,className:'text-muted-foreground'}
 };
 return <section className="surface-card p-5 space-y-4" aria-label="IELTS practice evidence overview">
   <div className="flex gap-3 items-start"><ShieldAlert className="w-5 h-5 text-primary shrink-0"/>
    <div><h3 className="font-semibold text-lg">Exam preparation evidence</h3>
     <p className="text-sm text-muted-foreground">Check whether you have practised all four skills and received human feedback. This is an evidence checklist, not a prediction of your IELTS result or permission to book a test.</p>
    </div>
   </div>
   <div className="rounded-lg bg-secondary/50 p-4 space-y-2">
     <div className="flex items-center justify-between gap-3 flex-wrap"><p className="font-semibold">{complete?summary.reviewedCount+' of '+summary.total+' activities documented or reviewed':'Evidence summary incomplete'}</p>{complete&&<p className="text-sm font-bold">{summary.coveragePercent}% evidence coverage</p>}</div>
     {complete?<><div className="w-full h-2.5 bg-background rounded-full overflow-hidden" aria-hidden="true"><div className="h-full bg-primary" style={{width:summary.coveragePercent+'%'}}/></div><p className="text-xs text-muted-foreground">{summary.engagedCount} activities engaged with, including those awaiting tutor feedback.</p></>:<p className="text-xs text-muted-foreground">Speaking evidence is not confirmed yet. No overall coverage percentage is shown.</p>}
   </div>
   <div className="grid gap-2 sm:grid-cols-2">
    {summary.items.map(item=>{
      const unavailable=item.key==='speaking'&&!complete;
      const status=unavailable?{label:loading?'Checking evidence':'Evidence unavailable',Icon:ShieldAlert,className:'text-muted-foreground'}:statuses[item.status],Icon=status.Icon;
      return <button type="button" key={item.key} onClick={()=>onSelectWeek(item.week)}
       className="min-h-12 min-w-0 rounded-lg border p-3 text-left hover:bg-secondary/40 flex gap-3 items-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
       <Icon className={'w-5 h-5 mt-0.5 shrink-0 '+status.className}/>
       <span className="space-y-1"><span className="text-sm font-semibold block">Week {item.week}: {item.label}</span>
       <span className="text-xs block text-muted-foreground">{status.label} · {unavailable?'Check again before interpreting this activity.':item.detail}</span></span>
      </button>;
    })}
   </div>
   <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg border p-3"><p className="font-semibold text-sm">Your next practice</p>{summary.learnerActions.filter(item=>complete||item.key!=='speaking').length>0?<Button type="button" variant="outline" className="mt-2 h-auto min-h-11 w-full whitespace-normal text-left" onClick={()=>onSelectWeek(summary.learnerActions.find(item=>complete||item.key!=='speaking')!.week)}>Continue Week {summary.learnerActions.find(item=>complete||item.key!=='speaking')!.week}: {summary.learnerActions.find(item=>complete||item.key!=='speaking')!.label}</Button>:<p className="mt-2 text-sm text-muted-foreground">{complete?'All practice activities have recorded evidence.':'Check speaking evidence before deciding what is next.'}</p>}</div><div className="rounded-lg border p-3"><p className="font-semibold text-sm">Awaiting tutor feedback</p><p className="mt-2 text-sm text-muted-foreground">{summary.awaitingTutor.length} recorded activities waiting for review{complete?'.':' (speaking status unconfirmed).'}</p>{summary.awaitingTutor.map(item=><button type="button" key={item.key} className="block min-h-11 text-left text-sm underline underline-offset-4" onClick={()=>onSelectWeek(item.week)}>Week {item.week}: {item.label}</button>)}</div></div>
   {loading&&<p role="status" className="text-xs text-muted-foreground">Checking private speaking feedback…</p>}
   {error&&<div className="flex gap-3 items-center"><p role="alert" className="text-xs text-destructive flex-1">{error}</p><Button type="button" size="sm" variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry</Button></div>}
   <p className="text-xs text-muted-foreground">Your university decides its own minimum overall and individual component bands. Confirm the correct IELTS test type and the receiving institution’s current requirements before booking an official exam.</p>
 </section>;
}
