import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import type {LearningAttempt} from '@/lib/tuitionLearning';

export type RepeatedPracticeEvidence={
  earlier:LearningAttempt;
  later:LearningAttempt;
  elapsedSinceReviewMs:number;
  bothIndependent:boolean;
};

export type PracticeEvidence={
  verified:boolean;
  /** Newest submission first. An ID tie-break is presentation order only. */
  history:LearningAttempt[];
  /** Any unresolved response takes precedence over later reviewed imports. */
  pending:LearningAttempt|null;
  /** Feedback on the newest submitted reviewed response, not the last review operation. */
  latestReview:LearningAttempt|null;
  /** Unverified records must not be represented as reassuring zero counts. */
  reviewedCount:number|null;
  independentCount:number|null;
  repeatedPractice:RepeatedPracticeEvidence|null;
};

const outcomes=new Set(['needs_support','with_hints','independent']);
const unverified=():PracticeEvidence=>({verified:false,history:[],pending:null,latestReview:null,reviewedCount:null,independentCount:null,repeatedPractice:null});

/**
 * Describe only this activity within an already authorised learning snapshot.
 * This read-only projection does not grade work, infer retention, or schedule it.
 * Each row is checked before any answer, review or aggregate is returned.
 */
export function buildPracticeEvidence(taskId:string,attempts:readonly LearningAttempt[],now:number):PracticeEvidence{
  if(typeof taskId!=='string'||!taskId.trim()||!Array.isArray(attempts)||attempts.length>10000||!Number.isFinite(now))return unverified();
  const scoped=attempts.filter(row=>row&&typeof row==='object'&&row.task_id===taskId);
  const ids=new Set<string>();
  const history:LearningAttempt[]=[];
  let pending:LearningAttempt|null=null;
  for(const row of scoped){
    const submitted=parseZonedAcademicTimestamp(row.submitted_at);
    if(typeof row.id!=='string'||!row.id.trim()||ids.has(row.id)||
      typeof row.response!=='string'||row.response.length>12000||typeof row.help_requested!=='boolean'||
      (!row.help_requested&&row.response.trim().length<10)||submitted===null||submitted>now)return unverified();
    ids.add(row.id);
    // Copy the approved fields: callers cannot mutate source records through this projection.
    const attempt:LearningAttempt={id:row.id,task_id:row.task_id,response:row.response,help_requested:row.help_requested,
      submitted_at:row.submitted_at,outcome:row.outcome,feedback:row.feedback,reviewed_at:row.reviewed_at};
    if(row.outcome===null){
      if(pending||row.feedback!==null||row.reviewed_at!==null)return unverified();
      pending=attempt;
    }else{
      const reviewed=parseZonedAcademicTimestamp(row.reviewed_at);
      if(!outcomes.has(row.outcome)||typeof row.feedback!=='string'||!row.feedback.trim()||row.feedback.length>4000||
        reviewed===null||reviewed<submitted||reviewed>now)return unverified();
    }
    history.push(attempt);
  }
  history.sort((a,b)=>parseZonedAcademicTimestamp(b.submitted_at)!-parseZonedAcademicTimestamp(a.submitted_at)!||b.id.localeCompare(a.id));
  const reviewed=history.filter(row=>row.outcome!==null),latestReview=reviewed[0]??null;
  let repeatedPractice:RepeatedPracticeEvidence|null=null;
  const distinctSubmissionTimes=new Set(history.map(row=>parseZonedAcademicTimestamp(row.submitted_at))).size===history.length;
  if(reviewed.length>=2&&distinctSubmissionTimes){
    const later=reviewed[0],earlier=reviewed[1];
    const laterSubmitted=parseZonedAcademicTimestamp(later.submitted_at)!;
    const earlierReviewed=parseZonedAcademicTimestamp(earlier.reviewed_at)!;
    const pendingAfterReviews=!pending||parseZonedAcademicTimestamp(pending.submitted_at)!>parseZonedAcademicTimestamp(later.reviewed_at)!;
    // An overlapping/delayed review, tied submission, or older unresolved import
    // cannot establish that the learner tried again after receiving feedback.
    if(pendingAfterReviews&&laterSubmitted>earlierReviewed&&earlier.response.trim().length>=10&&later.response.trim().length>=10){
      repeatedPractice={earlier,later,elapsedSinceReviewMs:laterSubmitted-earlierReviewed,
        bothIndependent:earlier.outcome==='independent'&&later.outcome==='independent'};
    }
  }
  return {verified:true,history,pending,latestReview,reviewedCount:reviewed.length,
    independentCount:reviewed.filter(row=>row.outcome==='independent').length,repeatedPractice};
}
