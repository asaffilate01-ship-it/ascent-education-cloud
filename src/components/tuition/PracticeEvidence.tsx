import TaskNotebook from '@/components/tuition/TaskNotebook';
import {useMemo,type ReactNode} from 'react';
import {buildPracticeEvidence} from '@/lib/learning/practiceEvidence';
import {learningLabels,type LearningAttempt,type LearningTask} from '@/lib/tuitionLearning';

const pakistanTime=new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'});
const panel='min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:p-4';

function EvidenceTime({value}:{value:string}){
  return <time dateTime={new Date(value).toISOString()}>{pakistanTime.format(new Date(value))} (Pakistan time)</time>;
}

function Response({attempt}:{attempt:LearningAttempt}){
  if(attempt.response?.startsWith('Notebook submission • revision '))return <><p>{attempt.response}</p><TaskNotebook key={attempt.id} task={attempt.task_id} attempt={attempt.id}/></>;
  return <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{attempt.response||'Help requested before attempting this activity.'}</p>;
}

export type PracticeEvidenceProps={
  task:LearningTask;
  attempts:readonly LearningAttempt[];
  teacher:boolean;
  now:number;
  reviewForm?:(attempt:LearningAttempt)=>ReactNode;
};

export default function PracticeEvidence({task,attempts,teacher,now,reviewForm}:PracticeEvidenceProps){
  const evidence=useMemo(()=>buildPracticeEvidence(task.id,attempts,now),[task.id,attempts,now]);
  const {pending,latestReview,repeatedPractice}=evidence;
  const completed=evidence.history.filter(row=>row.outcome!==null);
  return <section aria-label={`Practice evidence for ${task.skill}`} className="my-4 min-w-0 space-y-4 [overflow-wrap:anywhere]">
    {!evidence.verified?<div role="status" className={`${panel} border-destructive/50`}>
      <h4 className="text-base font-semibold">Practice evidence needs checking</h4>
      <p className="text-sm text-muted-foreground">The saved attempts and review dates could not be verified. Ask your tutor or centre to check this activity before submitting or reviewing further work.</p>
    </div>:<>
      {!evidence.history.length&&<p className="rounded-xl border p-3 text-sm text-muted-foreground">No attempts submitted yet. {teacher?'The learner can begin with the assigned instructions.':'Use the assigned instructions to prepare your first response.'}</p>}
      {(pending||latestReview)&&<div className={`grid min-w-0 gap-3 ${teacher&&pending&&latestReview?'lg:grid-cols-2':''}`}>
        {pending&&<section aria-label={pending.help_requested?'Tutor help requested':'Awaiting tutor review'} className={`${panel} bg-primary/5`}>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{teacher?'Current response to review':'Your submitted response'}</p>
            <h4 className="mt-1 text-base font-semibold">{pending.help_requested?'Tutor help requested':'Awaiting tutor review'}</h4></div>
          <p className="text-xs text-muted-foreground">Submitted <EvidenceTime value={pending.submitted_at}/></p>
          <Response attempt={pending}/>
          {teacher?(reviewForm?.(pending)??<p className="text-sm text-muted-foreground">Review this response in the learning workspace.</p>):<p className="text-sm text-muted-foreground">Your tutor needs to review this response before you submit another attempt.</p>}
        </section>}
        {latestReview&&<section aria-label="Latest tutor feedback" className={panel}>
          <div><h4 className="text-base font-semibold">Latest tutor feedback</h4><p className="mt-1 text-xs text-muted-foreground">Feedback on the most recently submitted reviewed work.</p></div>
          <p className="text-sm font-semibold">{learningLabels[latestReview.outcome!]}</p>
          <p className="whitespace-pre-wrap text-sm">{latestReview.feedback}</p>
          <div className="space-y-1 text-xs text-muted-foreground"><p>Work submitted <EvidenceTime value={latestReview.submitted_at}/></p><p>Reviewed <EvidenceTime value={latestReview.reviewed_at!}/></p></div>
          {teacher&&<div className="space-y-2 border-t pt-3"><h5 className="text-sm font-semibold">Previously reviewed response</h5><Response attempt={latestReview}/></div>}
          {teacher&&pending&&Date.parse(latestReview.submitted_at)>=Date.parse(pending.submitted_at)&&<p className="text-sm text-muted-foreground">This reviewed work does not resolve the older pending response shown alongside it.</p>}
        </section>}
      </div>}
      {!!evidence.reviewedCount&&<section aria-label="Reviewed practice history" className="space-y-2 rounded-xl bg-secondary/40 p-3 sm:p-4">
        <h4 className="text-sm font-semibold">Reviewed practice history</h4>
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm"><div className="flex gap-2"><dt>Reviewed attempts</dt><dd className="font-semibold tabular-nums">{evidence.reviewedCount}</dd></div><div className="flex gap-2"><dt>Reviews marked independent</dt><dd className="font-semibold tabular-nums">{evidence.independentCount}</dd></div></dl>
        {repeatedPractice&&<div className="space-y-2 border-t pt-3 text-sm"><p className="font-medium">Repeated practice recorded</p><p>A later attempt was submitted after earlier tutor feedback. {repeatedPractice.bothIndependent?'Both attempts were marked demonstrated independently by a tutor.':`The earlier outcome was “${learningLabels[repeatedPractice.earlier.outcome!]}”; the later outcome was “${learningLabels[repeatedPractice.later.outcome!]}”.`}</p>
          <p className="text-xs text-muted-foreground">Earlier review: <EvidenceTime value={repeatedPractice.earlier.reviewed_at!}/><br/>Later submission: <EvidenceTime value={repeatedPractice.later.submitted_at}/></p></div>}
        <p className="text-xs text-muted-foreground">These records describe this assigned activity. They do not measure retention or curriculum mastery.</p>
      </section>}
      {!!completed.length&&<details key={`${task.id}:${teacher?'teacher':'student'}`} className="min-w-0 rounded-xl border bg-card px-3 sm:px-4">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Previous work and tutor reviews</summary>
        {!teacher&&<p className="pb-3 text-sm text-muted-foreground">Try recalling your method before opening an earlier answer. Your tutor feedback remains visible above.</p>}
        <div className="space-y-3 pb-3 sm:pb-4">{completed.map(attempt=><article key={attempt.id} className="min-w-0 space-y-2 rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">Submitted <EvidenceTime value={attempt.submitted_at}/>{attempt.help_requested?' · Help requested':''}</p>
          <Response attempt={attempt}/>
          <div className="space-y-2 border-t pt-2"><p className="text-sm font-semibold">{learningLabels[attempt.outcome!]}</p><p className="whitespace-pre-wrap text-sm">{attempt.feedback}</p><p className="text-xs text-muted-foreground">Reviewed <EvidenceTime value={attempt.reviewed_at!}/></p></div>
        </article>)}</div>
      </details>}
    </>}
  </section>;
}

