import {beforeEach,describe,expect,it,vi} from 'vitest';
import {freezeLearningSave,readLearningSave,sendLearningSave,type LearningSaveRequest} from '@/lib/learning/learningSave';

const mock=vi.hoisted(()=>({rows:[] as Record<string,unknown>[],error:null as unknown,rpc:vi.fn(),reads:[] as {table:string;fields:string;filters:Record<string,string>;limit:number}[]}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:(table:string)=>{
 const read={table,fields:'',filters:{} as Record<string,string>,limit:0};
 const q={select:(fields:string)=>{read.fields=fields;return q;},eq:(key:string,value:string)=>{read.filters[key]=value;return q;},limit:async(limit:number)=>{read.limit=limit;mock.reads.push(read);return {data:mock.rows,error:mock.error};}};return q;
}}}));
const id='00000000-0000-4000-8000-000000000001',task='00000000-0000-4000-8000-000000000002';
const expected={task_id:task,response:'I explained the result with an independent example.',help_requested:false};
const request=():LearningSaveRequest=>freezeLearningSave({kind:'attempt',table:'unipathway_learning_attempts',filters:{id,task_id:task},expected,rpc:'submit_unipathway_learning_attempt',args:{p_id:id,p_task:task,p_response:expected.response,p_help:false}});
beforeEach(()=>{mock.rows=[];mock.error=null;mock.reads=[];mock.rpc.mockReset();mock.rpc.mockResolvedValue({data:null});});

describe('verified learning-save receipts',()=>{
 it('looks up the exact identity, verifies all stored fields and performs no write',async()=>{
  mock.rows=[{id,...expected}];
  await expect(readLearningSave(request(),()=>true)).resolves.toEqual({id,kind:'attempt'});
  expect(mock.reads).toHaveLength(1);expect(mock.reads[0]).toMatchObject({table:'unipathway_learning_attempts',filters:{id,task_id:task},limit:2});
  expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('keeps a missing receipt distinct from a confirmed record',async()=>{
  await expect(readLearningSave(request(),()=>true)).resolves.toBeNull();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it.each([
  {rows:[{id,...expected,response:'Different saved work'}]},
  {rows:[{id,...expected,task_id:'another-task'}]},
  {rows:[{id:'invalid-reference',...expected}]},
  {rows:[{id,...expected},{id,...expected}]},
 ])('rejects conflicting or ambiguous readback without sending another attempt',async({rows})=>{
  mock.rows=rows;
  await expect(sendLearningSave(request(),()=>true,vi.fn())).rejects.toThrow();
  expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('refuses a failed receipt read before sending anything',async()=>{
  mock.error={message:'Unavailable'};const sending=vi.fn();
  await expect(sendLearningSave(request(),()=>true,sending)).rejects.toThrow('could not be checked');
  expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('confirms an existing original receipt without repeating the RPC or curriculum preflight',async()=>{
  mock.rows=[{id,...expected}];const beforeSend=vi.fn(),sending=vi.fn();
  await expect(sendLearningSave({...request(),beforeSend},()=>true,sending)).resolves.toEqual({id,kind:'attempt'});
  expect(beforeSend).not.toHaveBeenCalled();expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('can confirm a committed record after a rejected transport response',async()=>{
  mock.rpc.mockImplementation(async()=>{mock.rows=[{id,...expected}];throw Error('Connection lost');});
  const sending=vi.fn();
  await expect(sendLearningSave(request(),()=>true,sending)).resolves.toEqual({id,kind:'attempt'});
  expect(sending).toHaveBeenCalledOnce();expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('submit_unipathway_learning_attempt',request().args);
 });
 it('never accepts an RPC response as a substitute for a matching stored receipt',async()=>{
  mock.rpc.mockResolvedValue({data:id});const sending=vi.fn();
  await expect(sendLearningSave(request(),()=>true,sending)).rejects.toThrow('No matching receipt');
  expect(sending).toHaveBeenCalledOnce();expect(mock.rpc).toHaveBeenCalledOnce();
 });
 it('rechecks optional curriculum scope before a new write and stops if it changed',async()=>{
  const sending=vi.fn();
  await expect(sendLearningSave({...request(),beforeSend:async()=>{throw Error('Objective changed');}},()=>true,sending)).rejects.toThrow('Objective changed');
  expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('stops before sending when the workspace changes during preflight',async()=>{
  let current=true;const sending=vi.fn();
  await expect(sendLearningSave({...request(),beforeSend:async()=>{current=false;}},()=>current,sending)).rejects.toThrow('workspace changed');
  expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('ignores a late matching write after the original workspace has ended',async()=>{
  let current=true;mock.rpc.mockImplementation(async()=>{current=false;mock.rows=[{id,...expected}];return {data:id};});
  await expect(sendLearningSave(request(),()=>current,vi.fn())).rejects.toThrow('workspace changed');
  expect(mock.reads).toHaveLength(1);
 });
 it('retains copied primitive values when callers edit the original form payload',()=>{
  const args={...request().args},filters={...request().filters},fields={...expected};
  const frozen=freezeLearningSave({...request(),args,filters,expected:fields});
  args.p_response='Later edits';filters.id='different';fields.response='Changed';
  expect(frozen.args.p_response).toBe(expected.response);expect(frozen.filters.id).toBe(id);expect(frozen.expected.response).toBe(expected.response);
  expect(Object.isFrozen(frozen.args)).toBe(true);
 });
 it('reopens an existing exact learner-module plan without overwriting its agreed goal',async()=>{
  const plan:LearningSaveRequest={kind:'plan',table:'unipathway_learning_plans',filters:{module_id:'module',student_id:'learner'},expected:{module_id:'module',student_id:'learner'},rpc:'create_unipathway_learning_plan',args:{p_module:'module',p_student:'learner',p_goal:'A later proposed goal'}};
  mock.rows=[{id,module_id:'module',student_id:'learner',goal:'The original agreed goal'}];
  await expect(sendLearningSave(plan,()=>true,vi.fn())).resolves.toEqual({id,kind:'plan'});expect(mock.rpc).not.toHaveBeenCalled();
 });
});

describe('immutable tutor review receipts',()=>{
 const review=():LearningSaveRequest=>({kind:'review',table:'unipathway_learning_attempts',filters:{id,task_id:task},expected:{task_id:task,outcome:'independent',feedback:'The learner explained every step without hints.',reviewed_by:'tutor'},rpc:'review_unipathway_learning_attempt',args:{p_attempt:id,p_outcome:'independent',p_feedback:'The learner explained every step without hints.'}});
 const row=()=>({id,...expected,outcome:null,feedback:null,reviewed_by:null,reviewed_at:null,submitted_at:'2026-11-20T10:00:00Z'});
 it('recognises an exactly scoped unreviewed attempt without mistaking it for a conflicting receipt',async()=>{
  mock.rows=[row()];await expect(readLearningSave(review(),()=>true)).resolves.toBeNull();
 });
 it('does not review a missing or reparented attempt after an empty exact-task lookup',async()=>{
  const sending=vi.fn();
  await expect(sendLearningSave(review(),()=>true,sending)).rejects.toThrow('exact practice record is unavailable');
  expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
  mock.rows=[{...row(),task_id:'different-task'}];
  await expect(sendLearningSave(review(),()=>true,sending)).rejects.toThrow('reference does not match');
  expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('will not review pending evidence that changed after the tutor read it',async()=>{
  mock.rows=[{...row(),response:'Changed learner evidence'}];const sending=vi.fn();
  const frozen={...review(),expected:{...review().expected,response:expected.response,help_requested:false,submitted_at:'2026-11-20T10:00:00Z'}};
  await expect(sendLearningSave(frozen,()=>true,sending)).rejects.toThrow('practice record does not match');
  expect(sending).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('sends a review only from the verified existing pending record',async()=>{
  mock.rows=[row()];mock.rpc.mockImplementation(async()=>{mock.rows=[{...row(),...review().expected,reviewed_at:'2026-11-20T11:00:00Z'}];return {data:null};});
  await expect(sendLearningSave(review(),()=>true,vi.fn())).resolves.toEqual({id,kind:'review'});
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('review_unipathway_learning_attempt',review().args);
 });
 it('requires the exact tutor, outcome, feedback and coherent review timestamp',async()=>{
  mock.rows=[{...row(),...review().expected,reviewed_at:'2026-11-20T11:00:00Z'}];
  await expect(readLearningSave(review(),()=>true)).resolves.toEqual({id,kind:'review'});
  mock.rows[0].reviewed_by='another-tutor';await expect(readLearningSave(review(),()=>true)).rejects.toThrow('do not match');
  mock.rows[0].reviewed_by='tutor';mock.rows[0].reviewed_at='2026-11-20T09:00:00Z';await expect(readLearningSave(review(),()=>true)).rejects.toThrow('dates');
  mock.rows[0].reviewed_at='2099-01-01T10:00:00Z';await expect(readLearningSave(review(),()=>true)).rejects.toThrow('dates');
 });
 it('rejects a partial pending-review record instead of overwriting it',async()=>{
  mock.rows=[{...row(),reviewed_by:'another-tutor'}];
  await expect(sendLearningSave(review(),()=>true,vi.fn())).rejects.toThrow();expect(mock.rpc).not.toHaveBeenCalled();
 });
});
