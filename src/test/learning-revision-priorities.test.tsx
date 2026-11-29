import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import RevisionPriorityDesk from '@/components/tuition/RevisionPriorityDesk';
import {buildRevisionPriorities,retentionIntervalDays,revisionPriorityTotals} from '@/lib/learning/revisionPriorities';
import {latestAttempt,nextLearningTask,type LearningAttempt,type LearningPlan,type LearningTask} from '@/lib/tuitionLearning';
import {individualLearningSummaries} from '@/lib/learning/cohortLearning';
const day=86400000,now=Date.parse('2026-11-29T10:00:00Z');
const plans:LearningPlan[]=[{id:'plan-a',module_id:'maths',student_id:'a',goal:'Demonstrate algebra skills'},{id:'plan-b',module_id:'physics',student_id:'b',goal:'Demonstrate practical reasoning'}];
const task=(id:string,plan_id='plan-a',position=1):LearningTask=>({id,plan_id,position,skill:'Activity '+id,baseline:'not_assessed',diagnostic_evidence:'Tutor observed class activity',instruction:'Explain and demonstrate the method'});
const attempt=(id:string,task_id:string,outcome:string|null,reviewed:number,help_requested=false):LearningAttempt=>({id,task_id,outcome,help_requested,response:'Independent practice evidence',submitted_at:new Date(reviewed-3600000).toISOString(),reviewed_at:outcome?new Date(reviewed).toISOString():null,feedback:outcome?'Individual tutor feedback':null});
const tasks=[task('help'),task('waiting','plan-a',2),task('reinforce','plan-a',3),task('guided','plan-a',4),task('due','plan-a',5),task('new','plan-b',1),task('future','plan-b',2)];
const attempts=[attempt('help-1','help',null,now-day,true),attempt('waiting-1','waiting',null,now-day),attempt('r','reinforce','needs_support',now-day),attempt('g','guided','with_hints',now-day),attempt('d','due','independent',now-8*day),attempt('f','future','independent',now-day)];
const rows=()=>buildRevisionPriorities(plans,tasks,attempts,now);
afterEach(cleanup);
describe('recorded formative evidence and suggested revision priorities',()=>{
 it('separates help, pending review, new practice, reinforcement and independent retention',()=>{
  expect(rows().map(row=>row.kind)).toEqual(['help_requested','awaiting_review','reinforcement','guided_practice','retention_due','new_practice','retention_upcoming']);
  expect(revisionPriorityTotals(rows())).toEqual({total:7,tutor:2,practice:3,revision:2,revisitNow:1,help:1});
  expect(rows().find(row=>row.task.id==='due')?.revisitAt).toBe(now-day);
  expect(rows().find(row=>row.task.id==='future')?.revisitAt).toBe(now+(retentionIntervalDays-1)*day);
 });
 it('uses the most recent reviewed attempt, not a historic independent outcome or a diagnostic baseline',()=>{
  const activity=task('a'),first=attempt('first','a','independent',now-10*day),second=attempt('second','a','needs_support',now-day);
  expect(buildRevisionPriorities(plans,[activity],[first,second],now)[0]).toMatchObject({kind:'reinforcement',revisitAt:null,latest:second});
  expect(buildRevisionPriorities(plans,[{...activity,baseline:'independent'}],[],now)[0]).toMatchObject({kind:'new_practice',revisitAt:null});
 });
 it('does not schedule retention from ambiguous dates, future reviews or reviews before submission',()=>{
  const activity=task('a'),base=attempt('first','a','independent',now-day);
  for(const record of [{...base,reviewed_at:'invalid'},{...base,reviewed_at:new Date(now+day).toISOString()},{...base,reviewed_at:new Date(now-2*day).toISOString()}]){
   expect(buildRevisionPriorities(plans,[activity],[record],now)[0]).toMatchObject({kind:'verify_evidence',revisitAt:null});
  }
 });
 it('prefers an unresolved attempt over a later reviewed import consistently across plan guidance',()=>{
  const activity=task('a'),pending=attempt('pending','a',null,now-10*day,true),reviewed=attempt('reviewed','a','independent',now-day);
  const records=[pending,reviewed];
  expect(latestAttempt('a',records)).toEqual(pending);
  expect(nextLearningTask([activity],records)).toBeUndefined();
  expect(individualLearningSummaries(plans,[activity],records).get('plan-a')).toMatchObject({awaitingReview:1,helpRequests:1,independent:0,next:null});
  expect(buildRevisionPriorities(plans,[activity],records,now)[0]).toMatchObject({kind:'help_requested',revisitAt:null});
 });
 it('uses timezone-qualified instants and treats the exact revisit boundary as a suggestion now',()=>{
  const activity=task('a'),record={...attempt('a','a','independent',now-7*day),reviewed_at:'2026-11-22T15:00:00+05:00'};
  expect(buildRevisionPriorities(plans,[activity],[record],now-1)[0].kind).toBe('retention_upcoming');
  expect(buildRevisionPriorities(plans,[activity],[record],now)[0].kind).toBe('retention_due');
 });
 it('ignores activities and attempts outside the provided verified plan snapshot',()=>{
  const foreign=task('foreign','unavailable'),record=attempt('foreign-a','foreign','independent',now-day);
  expect(buildRevisionPriorities([plans[0]],[foreign,task('own')],[record],now).map(row=>row.task.id)).toEqual(['own']);
 });
});
const props={rows:rows(),moduleTitle:(id:string)=>id==='maths'?'Mathematics':'Physics',learnerName:(id:string)=>id==='a'?'Learner A':'Learner B'};
it('shows learner practice and retention filters without revealing other learner names',()=>{
 const open=vi.fn();render(<RevisionPriorityDesk {...props} teacher={false} onOpen={open}/>);
 const region=screen.getByRole('region',{name:'My practice and revision'});
 expect(within(region).getByText('7 of 7 assigned practice activities shown')).toBeInTheDocument();
 expect(within(region).queryByText('Learner A')).toBeNull();
 expect(region).toHaveTextContent('not a compulsory deadline');
 fireEvent.change(within(region).getByLabelText('Practice priority'),{target:{value:'due'}});
 expect(within(region).getByText('1 of 7 assigned practice activities shown')).toBeInTheDocument();
 fireEvent.click(within(region).getByRole('button',{name:'Open practice record for Activity due'}));
 expect(open).toHaveBeenCalledWith('plan-a','due');
 expect(within(region).queryByText('Activity future')).toBeNull();
});
it('opens the tutor intervention queue on demand and directs review to the exact learner task',()=>{
 const open=vi.fn();render(<RevisionPriorityDesk {...props} teacher onOpen={open}/>);
 const region=screen.getByRole('region',{name:'Practice and intervention queue'});
 expect(within(region).queryByText('Activity help')).toBeNull();
 fireEvent.click(within(region).getByRole('button',{name:'Open practice queue'}));
 fireEvent.change(within(region).getByLabelText('Practice priority'),{target:{value:'tutor'}});
 expect(region).toHaveTextContent('Mathematics · Learner A');
 expect(within(region).getByText('2 of 7 assigned practice activities shown')).toBeInTheDocument();
 fireEvent.click(within(region).getByRole('button',{name:'Open practice record for Activity help'}));
 expect(open).toHaveBeenCalledWith('plan-a','help');
});
it('paginates larger practice queues and preserves overall counts after searching',()=>{
 const list=Array.from({length:23},(_,i)=>task(String(i).padStart(2,'0'),'plan-a',i+1));
 render(<RevisionPriorityDesk {...props} rows={buildRevisionPriorities(plans,list,[],now)} teacher={false} onOpen={vi.fn()}/>);
 expect(screen.getAllByRole('button',{name:/Open practice record for/})).toHaveLength(10);
 fireEvent.click(screen.getByRole('button',{name:'Next activities'}));
 expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Find practice activity'),{target:{value:'Mathematics 22'}});
 expect(screen.getByText('1 of 23 assigned practice activities shown')).toBeInTheDocument();
});
