import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import PracticeEvidence from '@/components/tuition/PracticeEvidence';
import {buildPracticeEvidence} from '@/lib/learning/practiceEvidence';
import type {LearningAttempt,LearningTask} from '@/lib/tuitionLearning';

const now=Date.parse('2026-11-30T12:00:00Z');
const task:LearningTask={id:'task-a',plan_id:'plan-a',skill:'Explain simultaneous equations',baseline:'with_hints',
  diagnostic_evidence:'The learner explained elimination with tutor support.',instruction:'Solve a fresh pair of equations and explain each step.',position:1};
const attempt=(patch:Partial<LearningAttempt>={}):LearningAttempt=>({id:'first',task_id:task.id,response:'My first elimination method with worked equations.',help_requested:false,
  submitted_at:'2026-11-20T10:00:00Z',outcome:'with_hints',feedback:'Check each sign when subtracting the second equation.',reviewed_at:'2026-11-20T12:00:00Z',...patch});
const second=()=>attempt({id:'second',response:'My revised independent working explains every sign.',submitted_at:'2026-11-29T09:00:00Z',
  reviewed_at:'2026-11-29T10:00:00Z',outcome:'independent',feedback:'Your elimination and final substitution are both correct.'});
const pending=(patch:Partial<LearningAttempt>={})=>attempt({id:'pending',response:'My latest response explains a new pair of equations.',submitted_at:'2026-11-30T10:00:00Z',outcome:null,feedback:null,reviewed_at:null,...patch});
afterEach(cleanup);

describe('exact-task practice evidence',()=>{
  it('distinguishes a verified first activity from evidence that could not be checked',()=>{
    expect(buildPracticeEvidence(task.id,[],now)).toEqual({verified:true,history:[],pending:null,latestReview:null,reviewedCount:0,independentCount:0,repeatedPractice:null});
    expect(buildPracticeEvidence('',[],now)).toMatchObject({verified:false,reviewedCount:null,independentCount:null});
    expect(buildPracticeEvidence(task.id,[],NaN).verified).toBe(false);
  });

  it('returns only the requested task and ignores even malformed records from another task',()=>{
    const own=attempt(),foreign=attempt({id:'foreign',task_id:'another-task',response:'Another learner private answer',reviewed_at:'not a date'});
    const result=buildPracticeEvidence(task.id,[foreign,own],now);
    expect(result.verified).toBe(true);
    expect(result.history).toEqual([own]);
    expect(result.reviewedCount).toBe(1);
    expect(JSON.stringify(result)).not.toContain(foreign.response);
  });

  it('orders submissions, not review operations, and does not mutate source records',()=>{
    const earlier=attempt({reviewed_at:'2026-11-30T11:00:00Z'}),later=second(),records=[earlier,later];
    const result=buildPracticeEvidence(task.id,records,now);
    expect(result.history.map(row=>row.id)).toEqual(['second','first']);
    expect(result.latestReview?.id).toBe('second');
    expect(result.repeatedPractice).toBeNull();
    expect(records.map(row=>row.id)).toEqual(['first','second']);
    result.history[0].response='Changed projection';
    expect(later.response).toBe('My revised independent working explains every sign.');
  });

  it('keeps an older pending response authoritative despite a newer reviewed import',()=>{
    const unresolved=pending({submitted_at:'2026-11-19T09:00:00Z',help_requested:true});
    const result=buildPracticeEvidence(task.id,[attempt(),second(),unresolved],now);
    expect(result).toMatchObject({verified:true,pending:unresolved,latestReview:second(),reviewedCount:2,independentCount:1,repeatedPractice:null});
    expect(result.history[0].id).toBe('second');
  });

  it('records a repeated demonstration only after the previous tutor review',()=>{
    const earlier=attempt({outcome:'independent'}),later=second();
    const result=buildPracticeEvidence(task.id,[later,earlier],now);
    expect(result).toMatchObject({verified:true,reviewedCount:2,independentCount:2});
    expect(result.repeatedPractice).toEqual({earlier,later,bothIndependent:true,
      elapsedSinceReviewMs:Date.parse(later.submitted_at)-Date.parse(earlier.reviewed_at!)});
    expect(result).not.toHaveProperty('mastery');
    expect(result).not.toHaveProperty('retentionScore');
  });

  it('preserves reviewed facts while a new response is awaiting review without counting that response',()=>{
    const result=buildPracticeEvidence(task.id,[pending(),second(),attempt()],now);
    expect(result).toMatchObject({verified:true,reviewedCount:2,independentCount:1,pending:{id:'pending'},repeatedPractice:{bothIndependent:false}});
  });

  it('does not describe changed outcomes as progress or retention',()=>{
    const result=buildPracticeEvidence(task.id,[attempt({outcome:'independent'}),secondPatch('needs_support')],now);
    expect(result.repeatedPractice).toMatchObject({bothIndependent:false,earlier:{outcome:'independent'},later:{outcome:'needs_support'}});
    expect(result.independentCount).toBe(1);
  });

  it('uses a stable display order for tied submissions without claiming a repeat after feedback',()=>{
    const a=attempt({id:'a'}),z=attempt({id:'z'});
    for(const records of [[a,z],[z,a]]){
      const result=buildPracticeEvidence(task.id,records,now);
      expect(result.verified).toBe(true);
      expect(result.history.map(row=>row.id)).toEqual(['z','a']);
      expect(result.repeatedPractice).toBeNull();
    }
    expect(buildPracticeEvidence(task.id,[second(),a,z],now).repeatedPractice).toBeNull();
  });

  it('compares explicit offsets as instants and excludes the exact feedback instant from a repeat',()=>{
    const earlier=attempt({reviewed_at:'2026-11-20T17:00:00+05:00'});
    const sameInstant=secondPatch('independent',{submitted_at:'2026-11-20T12:00:00Z'});
    expect(buildPracticeEvidence(task.id,[earlier,sameInstant],now).repeatedPractice).toBeNull();
    const later=secondPatch('independent',{submitted_at:'2026-11-20T17:00:01+05:00'});
    expect(buildPracticeEvidence(task.id,[earlier,later],now).repeatedPractice?.elapsedSinceReviewMs).toBe(1000);
  });

  it.each([
    ['ambiguous submission time',{submitted_at:'2026-11-20T10:00:00'}],
    ['date-only review',{reviewed_at:'2026-11-20'}],
    ['invalid review',{reviewed_at:'invalid'}],
    ['future submission',{submitted_at:'2026-12-01T10:00:00Z',reviewed_at:'2026-12-01T11:00:00Z'}],
    ['future review',{reviewed_at:'2026-12-01T11:00:00Z'}],
    ['review before submission',{reviewed_at:'2026-11-19T10:00:00Z'}],
    ['unknown outcome',{outcome:'passed'}],
    ['missing feedback',{feedback:null}],
    ['missing identity',{id:''}],
    ['no response or help request',{response:''}],
    ['invalid help flag',{help_requested:'yes' as unknown as boolean}],
  ])('fails closed on %s without exposing partial counts or feedback',(_,patch)=>{
    const result=buildPracticeEvidence(task.id,[attempt(patch as Partial<LearningAttempt>),second()],now);
    expect(result).toEqual({verified:false,history:[],pending:null,latestReview:null,reviewedCount:null,independentCount:null,repeatedPractice:null});
  });

  it('rejects duplicate identities, multiple pending attempts and inconsistent pending review fields',()=>{
    const invalid=[[attempt(),attempt()], [pending(),pending({id:'another-pending'})],
      [pending({feedback:'Feedback without a recorded outcome.'})],[pending({reviewed_at:'2026-11-30T11:00:00Z'})]];
    for(const rows of invalid)expect(buildPracticeEvidence(task.id,rows,now).verified).toBe(false);
  });

  it('accepts a help request with no answer while keeping it outside reviewed evidence',()=>{
    const result=buildPracticeEvidence(task.id,[pending({response:'',help_requested:true})],now);
    expect(result).toMatchObject({verified:true,pending:{help_requested:true,response:''},reviewedCount:0,independentCount:0,latestReview:null});
  });

  it('does not turn a reviewed help-only request into evidence of repeated practice',()=>{
    const result=buildPracticeEvidence(task.id,[attempt({response:'',help_requested:true}),second()],now);
    expect(result).toMatchObject({verified:true,reviewedCount:2,independentCount:1,repeatedPractice:null});
  });
});

function secondPatch(outcome:string,patch:Partial<LearningAttempt>={}):LearningAttempt{return {...second(),outcome,...patch};}

describe('practice evidence presentation',()=>{
  it('shows current feedback while keeping all earlier learner answers collapsed for recall',()=>{
    render(<PracticeEvidence task={task} attempts={[attempt(),second()]} teacher={false} now={now}/>);
    const region=screen.getByRole('region',{name:`Practice evidence for ${task.skill}`});
    const feedback=within(region).getByRole('region',{name:'Latest tutor feedback'});
    expect(within(feedback).getByText(second().feedback!)).toBeVisible();
    expect(within(region).getByText(attempt().response)).not.toBeVisible();
    expect(within(region).getByText(second().response)).not.toBeVisible();
    const summary=within(region).getByText('Previous work and tutor reviews');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
    expect(within(region).getByText(attempt().response)).toBeVisible();
    expect(within(region).getByText(second().response)).toBeVisible();
  });

  it('shows a pending response and its help state without exposing a learner review action',()=>{
    const review=vi.fn(()=> <button>Save tutor review</button>);
    render(<PracticeEvidence task={task} attempts={[attempt(),pending({help_requested:true})]} teacher={false} now={now} reviewForm={review}/>);
    const current=screen.getByRole('region',{name:'Tutor help requested'});
    expect(within(current).getByText(pending().response)).toBeVisible();
    expect(current).toHaveTextContent('before you submit another attempt');
    expect(review).not.toHaveBeenCalled();
    expect(screen.queryByRole('button',{name:'Save tutor review'})).toBeNull();
  });

  it('shows tutors the exact pending answer alongside the prior reviewed answer and feedback',()=>{
    const review=vi.fn((row:LearningAttempt)=><button>Review response {row.id}</button>);
    render(<PracticeEvidence task={task} attempts={[attempt(),pending()]} teacher now={now} reviewForm={review}/>);
    expect(within(screen.getByRole('region',{name:'Awaiting tutor review'})).getByText(pending().response)).toBeVisible();
    const feedback=screen.getByRole('region',{name:'Latest tutor feedback'});
    expect(within(feedback).getByText(attempt().response)).toBeVisible();
    expect(within(feedback).getByText(attempt().feedback!)).toBeVisible();
    expect(review).toHaveBeenCalledTimes(1);
    expect(review).toHaveBeenCalledWith(pending());
    expect(screen.getByRole('button',{name:'Review response pending'})).toBeVisible();
  });

  it('makes older pending imports explicit without treating a later review as their resolution',()=>{
    render(<PracticeEvidence task={task} attempts={[second(),pending({submitted_at:'2026-11-19T10:00:00Z'})]} teacher now={now}/>);
    expect(screen.getByText('This reviewed work does not resolve the older pending response shown alongside it.')).toBeVisible();
    expect(screen.getByRole('region',{name:'Awaiting tutor review'})).toBeVisible();
  });

  it('labels repeated human reviews as recorded activity facts, with no calculated retention claim',()=>{
    render(<PracticeEvidence task={task} attempts={[attempt({outcome:'independent'}),second()]} teacher={false} now={now}/>);
    const history=screen.getByRole('region',{name:'Reviewed practice history'});
    expect(history).toHaveTextContent('Reviewed attempts2');
    expect(history).toHaveTextContent('Reviews marked independent2');
    expect(history).toHaveTextContent('Repeated practice recorded');
    expect(history).toHaveTextContent('Both attempts were marked demonstrated independently by a tutor.');
    expect(history).toHaveTextContent('They do not measure retention or curriculum mastery.');
    expect(history.textContent).not.toMatch(/\d+\s*%/);
  });

  it('formats every evidence date in Pakistan time with canonical time elements',()=>{
    const row=attempt({submitted_at:'2026-11-20T20:30:00Z',reviewed_at:'2026-11-21T02:00:00+05:00'});
    render(<PracticeEvidence task={task} attempts={[row]} teacher={false} now={now}/>);
    const feedback=screen.getByRole('region',{name:'Latest tutor feedback'});
    const times=feedback.querySelectorAll('time');
    expect(times).toHaveLength(2);
    expect(times[0]).toHaveAttribute('datetime','2026-11-20T20:30:00.000Z');
    expect(times[1]).toHaveAttribute('datetime','2026-11-20T21:00:00.000Z');
    for(const time of times){expect(time).toHaveTextContent(/21[- ]Nov[- ]2026/);expect(time).toHaveTextContent('(Pakistan time)');}
  });

  it('shows an evidence-check state without partial answers, counts or tutor controls',()=>{
    const review=vi.fn();
    render(<PracticeEvidence task={task} attempts={[attempt({reviewed_at:'invalid'}),pending()]} teacher now={now} reviewForm={review}/>);
    expect(screen.getByRole('status')).toHaveTextContent('Practice evidence needs checking');
    expect(screen.queryByRole('region',{name:'Reviewed practice history'})).toBeNull();
    expect(screen.queryByRole('region',{name:'Latest tutor feedback'})).toBeNull();
    expect(screen.queryByText(pending().response)).toBeNull();
    expect(review).not.toHaveBeenCalled();
  });

  it('separates a verified empty activity from malformed evidence and hidden previous work',()=>{
    render(<PracticeEvidence task={task} attempts={[]} teacher={false} now={now}/>);
    expect(screen.getByText(/No attempts submitted yet/)).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('Previous work and tutor reviews')).toBeNull();
    expect(screen.queryByRole('region',{name:'Reviewed practice history'})).toBeNull();
  });

  it('resets the previous-work disclosure when the exact activity changes',()=>{
    const other={...task,id:'task-b',skill:'Explain substitution'};
    const otherAttempt=attempt({id:'other',task_id:other.id,response:'The exact other activity response is separate.'});
    const records=[attempt(),otherAttempt];
    const {rerender}=render(<PracticeEvidence task={task} attempts={records} teacher={false} now={now}/>);
    fireEvent.click(screen.getByText('Previous work and tutor reviews'));
    expect(screen.getByText(attempt().response)).toBeVisible();
    rerender(<PracticeEvidence task={other} attempts={records} teacher={false} now={now}/>);
    expect(screen.queryByText(attempt().response)).toBeNull();
    expect(screen.getByText(otherAttempt.response)).not.toBeVisible();
    expect(screen.getByText('Previous work and tutor reviews').closest('details')).not.toHaveAttribute('open');
  });
});
