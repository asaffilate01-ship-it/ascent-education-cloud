import StudyReminder from '@/components/StudyReminder';
import {classTiming} from '@/lib/classTiming';
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {db} from '@/lib/db';
import {rowsByIds} from '@/lib/pagedRows';
import {Button} from '@/components/ui/button';
import {formatPakistanAcademicDate} from '@/lib/assessment/courseworkQueue';
import {buildStudentCourseworkAgenda} from '@/lib/assessment/studentAgenda';
import {verifyStudentAgendaBriefs,verifyStudentAgendaEvidence} from '@/lib/assessment/verifiedStudentAgenda';
import {chooseStudentStudyFocus} from '@/lib/assessment/studyFocus';
import {courseworkDeadlineGuidance,prioritiseActionableCoursework} from '@/lib/assessment/deadlineGuidance';
import {
 CLASS_AGENDA_QUERY_LIMIT,loadVerifiedClassAgenda,visibleVerifiedClassAgenda,
 type VerifiedClassSession,
} from '@/lib/learning/verifiedClassAgenda';
type Brief = {id: string; module_id:string; title: string; due_at: string; submission_cutoff: string; max_attempts:number};
type Attempt = {brief_id: string; attempt_no: number; status: string};
type Released = {attempt_id:string;brief_id:string};
type Session = VerifiedClassSession;
type Snapshot<T> = {key:string;data:T;error:boolean};
export default function StudentLearningAgenda({tenant, student, moduleIds}: {tenant: string; student: string; moduleIds: string[]}) {
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {const timer=window.setInterval(() => setNow(Date.now()),60000);return () => window.clearInterval(timer);},[]);
  const refreshAgenda=()=>{setNow(Date.now());setRefresh(value=>value+1);};
  const key = JSON.stringify([tenant, student, [...new Set(moduleIds)].sort(), refresh]);
  const [work,setWork]=useState<Snapshot<{briefs:Brief[];attempts:Attempt[];released:Released[]}>|null>(null);
  const [classes,setClasses]=useState<Snapshot<Session[]>|null>(null);
  useEffect(() => {
    let active = true;
    void (async()=>{try{
      // Query filters and RLS are the authority; verify returned provenance before
      // selecting any dependent IDs or suggesting student submission actions.
      const scope={tenantId:tenant,studentId:student,moduleIds};
      const rawBriefs=await rowsByIds<unknown>(moduleIds,ids=>()=>db.from('unipathway_assessment_briefs')
        .select('id,tenant_id,module_id,title,status,due_at,submission_cutoff,max_attempts')
        .eq('tenant_id',tenant).eq('status','published').in('module_id',ids),()=>active);
      if(!active)return;
      const briefs=verifyStudentAgendaBriefs(rawBriefs,scope);
      const [attempts,released]=await Promise.all([
        rowsByIds<unknown>(briefs.map(b=>b.id),ids=>()=>db.from('unipathway_assessment_attempts')
          .select('id,tenant_id,student_id,brief_id,attempt_no,status')
          .eq('tenant_id',tenant).eq('student_id',student).in('brief_id',ids),()=>active),
        rowsByIds<unknown>(briefs.map(b=>b.id),ids=>()=>db.from('unipathway_assessment_released_results')
          .select('attempt_id,tenant_id,student_id,brief_id')
          .eq('tenant_id',tenant).eq('student_id',student).in('brief_id',ids),()=>active,'attempt_id'),
      ]);
      if(active)setWork({key,data:verifyStudentAgendaEvidence(briefs,attempts,released,scope),error:false});
    }catch{if(active)setWork({key,data:{briefs:[],attempts:[],released:[]},error:true});}})();
    void (async()=>{try{
      // A centre-wide scheduled session is not by itself a learner invitation.
      // Only show RLS-authorised sessions in the learner's active enrolled modules.
      if(!moduleIds.length){if(active)setClasses({key,data:[],error:false});return;}
      const asOf=Date.now();
      const sessions=await loadVerifiedClassAgenda(moduleIds,tenant,asOf,async ids=>{
        const r=await db.from('live_class_sessions')
          .select('id,tenant_id,module_id,status,title,starts_at,ends_at')
          .eq('tenant_id',tenant).in('module_id',[...ids]).in('status',['scheduled','live'])
          .gte('ends_at',new Date(asOf).toISOString())
          .order('starts_at',{ascending:true}).order('id',{ascending:true})
          .limit(CLASS_AGENDA_QUERY_LIMIT);
        if(r.error||!Array.isArray(r.data))throw Error('Classroom service unavailable');
        return r.data;
      },()=>active);
      if(active)setClasses({key,data:sessions,error:false});
    }catch{if(active)setClasses({key,data:[],error:true});}})();
    return () => {active = false;};
  // key contains the complete request scope, with module order normalised.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const current=work?.key===key?work:null,invited=classes?.key===key?classes:null;
  // The overview uses exactly the same conservative cutoff, attempt-limit and
  // independent-result rules as the full student coursework workspace.
  const agenda=buildStudentCourseworkAgenda(current?.data.briefs||[],current?.data.attempts||[],current?.data.released||[],now);
  const orderedAction=prioritiseActionableCoursework(agenda.action,now);
  const visibleClasses=invited&&!invited.error?visibleVerifiedClassAgenda(invited.data,now):[];
  // Guidance is calculated only after BOTH authorised reads have completed.
  // A stale, partial or denied response cannot become reassuring advice.
  const focus=current&&!current.error&&invited&&!invited.error
    ?chooseStudentStudyFocus(agenda,visibleClasses,moduleIds,now):null;
  const task=(brief:Brief,actionable:boolean)=>{
    const timing=courseworkDeadlineGuidance(brief,now);
    return <article className="rounded-lg border p-3 space-y-1" key={brief.id}>
    <p className="break-words font-medium">{brief.title}</p>
    <p className="text-sm text-muted-foreground">Due {formatPakistanAcademicDate(brief.due_at)} · Final cutoff {formatPakistanAcademicDate(brief.submission_cutoff)}</p>
    {actionable&&<StudyReminder kind="deadline" start={brief.due_at}/>}{actionable&&<p className={`text-sm leading-relaxed ${timing.priority==='final-cutoff'||timing.priority==='verify'?'text-destructive':'text-muted-foreground'}`}>
      <span className="font-semibold">{timing.label}.</span> {timing.detail}
    </p>}
    <p className="text-xs text-muted-foreground">{actionable?'A displayed deadline does not confirm permission to submit. The coursework page rechecks current eligibility.':'You cannot currently submit this task. Review the cutoff, remaining attempts and centre guidance.'}</p>
    <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" to={'/student/assignments?'+new URLSearchParams({module:brief.module_id})}>Review module coursework</Link>
  </article>;
  };
  return <section className="surface-card p-5 mb-6 space-y-4" aria-label="Current learning agenda">
    <h3 className="text-lg font-bold">Your next steps</h3>
    {focus&&<section aria-label="Suggested study focus" className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">Suggested focus · {focus.evidence}</p>
      <h4 className="text-base font-semibold break-words">{focus.title}</h4>
      <p className="text-sm leading-relaxed">{focus.detail}</p>
      <p className="text-xs text-muted-foreground">Based only on your authorised academic records. Check the linked workspace for current permissions; this is not a grade, class invitation or award decision.</p>
      <Link to={focus.href} className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 py-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{focus.actionLabel}</Link>
    </section>}
    <section className="space-y-3" aria-label="Enrolled module class agenda"><h4 className="text-sm font-semibold">Upcoming sessions in your enrolled modules · Pakistan time</h4>
      <p className="text-xs text-muted-foreground">A separate approved class invitation and classroom permissions are still required to join. These listings do not create Teams meetings.</p>
      {!invited?<p role="status">Checking enrolled module sessions…</p>:invited.error?<p role="alert">Your enrolled module sessions could not be verified. Refresh to retry.</p>:<>
        {!visibleClasses.length&&<p className="text-sm text-muted-foreground">No upcoming sessions are visible for your active enrolled modules.</p>}
        {visibleClasses.map(session=><article className="rounded-lg border p-3" key={session.id}><p className="text-xs font-semibold text-primary">{classTiming(session.starts_at,session.ends_at,now)}</p><p className="font-medium">{session.title}</p><p className="text-sm text-muted-foreground">{new Date(session.starts_at).toLocaleString('en-PK',{timeZone:'Asia/Karachi'})}</p><Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to={'/student/classroom?'+new URLSearchParams({module:session.module_id,session:session.id})}>Check classroom invitation and access →</Link><StudyReminder kind="class" start={session.starts_at} end={session.ends_at}/></article>)}
        {visibleClasses.length===5&&invited.data.length>5&&<p className="text-sm text-muted-foreground">Showing the next five sessions. Open the classroom to check all permitted sessions.</p>}
      </>}
    </section>

    <section className="space-y-3" aria-label="Coursework agenda"><h4 className="font-semibold">Work due · Pakistan time</h4>
      {!current?<p role="status">Loading your coursework…</p>:current.error?<p role="alert">Your coursework could not be verified. Refresh to retry.</p>:<>
        <p className="text-sm font-semibold">{agenda.action.length} needing action · {agenda.review.length} awaiting review · {agenda.released.length} with released feedback</p>
        {!agenda.action.length&&<p className="text-sm text-muted-foreground">No coursework currently meets the submission-window and attempt rules. Submitted work may still await independent marking or IQA approval.</p>}
        {orderedAction.slice(0,5).map(brief=>task(brief,true))}
        {agenda.action.length>5&&<p className="text-sm">Showing the five most time-sensitive tasks. Open coursework to review all {agenda.action.length} actionable tasks.</p>}
        {agenda.closed.length>0&&<details className="space-y-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{agenda.closed.length} {agenda.closed.length===1?'task cannot currently be submitted':'tasks cannot currently be submitted'}</summary>{agenda.closed.slice(0,5).map(brief=>task(brief,false))}{agenda.closed.length>5&&<p className="text-sm">Open coursework to review all {agenda.closed.length} unavailable tasks.</p>}</details>}
        {agenda.review.length>0&&<section aria-label="Awaiting assessment" className="space-y-2">
          <h5 className="text-sm font-semibold">Awaiting human assessment or IQA</h5>
          <p className="text-xs text-muted-foreground">A submitted attempt is not a final grade. Human assessment and independent quality approval remain separate.</p>
          {agenda.review.slice(0,3).map(brief=><article key={brief.id} className="rounded-lg border p-3 space-y-1">
            <p className="break-words text-sm font-medium">{brief.title}</p>
            <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" to={'/student/assignments?'+new URLSearchParams({module:brief.module_id})}>Check assessment status for {brief.title}</Link>
          </article>)}
          {agenda.review.length>3&&<p className="text-xs text-muted-foreground">Showing three submitted tasks. Open coursework to review all {agenda.review.length} tasks awaiting review.</p>}
        </section>}
        {agenda.released.length>0&&<section aria-label="Released feedback" className="space-y-2">
          <h5 className="text-sm font-semibold">Independently released feedback</h5>
          <p className="text-xs text-muted-foreground">Only released outcomes are available in your grades workspace. Open the record to check any approved corrections.</p>
          {agenda.released.slice(0,3).map(brief=><article key={brief.id} className="rounded-lg border p-3 space-y-1">
            <p className="break-words text-sm font-medium">{brief.title}</p>
            <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" to={'/student/grades?'+new URLSearchParams({module:brief.module_id})}>Read released feedback for {brief.title}</Link>
          </article>)}
          {agenda.released.length>3&&<p className="text-xs text-muted-foreground">Showing three released tasks. Open grades to review all {agenda.released.length} released tasks.</p>}
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" to="/student/grades">Read independently released feedback</Link>
        </section>}
      </>}
    </section>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={refreshAgenda}>Refresh agenda</Button><Button asChild variant="outline"><Link to="/student/assignments">Open coursework</Link></Button><Button asChild variant="outline"><Link to="/student/classroom">View class invitations</Link></Button><Button asChild variant="outline"><Link to="/student/materials">Materials and resources</Link></Button><Button asChild variant="outline"><Link to="/student/learning-plan">My practice and revision</Link></Button></div>
  </section>;
}
