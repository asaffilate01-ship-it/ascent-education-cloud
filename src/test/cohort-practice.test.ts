import {beforeEach,describe,expect,it,vi} from 'vitest';
import {prepareCohortPracticeBatch,runCohortPracticeBatch,type CohortPracticeBatch,type CohortPracticeInput,type CohortPracticeProgress} from '@/lib/learning/cohortPractice';
import type {LearningActor} from '@/lib/learning/cohortLearning';
import {reviewedPracticeInstruction,type PracticeApproach} from '@/lib/learning/sharedTeachingObjectives';

type Row=Record<string,unknown>;
type Query={table:string;filters:Record<string,unknown>;from:number;to:number};
const mock=vi.hoisted(()=>({tables:{} as Record<string,Row[]>,roster:[] as Row[],queries:[] as Query[],readHook:vi.fn(),rpcHook:vi.fn(),rpc:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:(table:string)=>{
 const filters:Record<string,unknown>={};
 const read=async(from=0,to=Infinity)=>{
  mock.queries.push({table,filters:{...filters},from,to});
  const override=await mock.readHook(table,{...filters},from,to);if(override!==undefined)return override;
  const rows=(mock.tables[table]||[]).filter(row=>Object.entries(filters).every(([key,value])=>Array.isArray(value)?value.includes(row[key]):row[key]===value)).sort((a,b)=>String(a.id).localeCompare(String(b.id))).slice(from,to+1);
  return {data:JSON.parse(JSON.stringify(rows)),error:null};
 };
 const q={select:()=>q,eq:(key:string,value:unknown)=>{filters[key]=value;return q;},in:(key:string,value:unknown[])=>{filters[key]=value;return q;},order:()=>q,range:(from:number,to:number)=>read(from,to),limit:(n:number)=>read(0,n-1),then:(resolve:(value:unknown)=>unknown,reject?:(error:unknown)=>unknown)=>read().then(resolve,reject)};
 return q;
}}}));

const actor:LearningActor={id:'teacher',tenantId:'centre',role:'lecturer',roles:['lecturer']};
const module={id:'maths',title:'Mathematics',tenant_id:'centre',lecturer_id:'teacher'};
const objective={
 syllabus:{id:'syllabus',tenant_id:'centre',module_id:'maths',awarding_body:'Example board',examination:'School mathematics',subject:'Mathematics',specification_version:'2026 v1',course_delivery_status:'approved_for_tuition',curriculum_reviewed_by:'academic-reviewer',curriculum_reviewed_at:'2026-11-01T09:00:00Z'},
 objective:{id:'objective',tenant_id:'centre',syllabus_id:'syllabus',objective_code:'LO1',objective_text:'Explain equivalent fractions and justify each transformation using a worked example.',topic:'Equivalent fractions',display_order:1,requires_supervised_practical:false},
};
const approaches:PracticeApproach[]=['reinforcement','guided','extension'];
const uuid=(index:number)=>`11111111-1111-4111-8111-${String(index).padStart(12,'0')}`;
function input():CohortPracticeInput{
 return {
  actor:{...actor,roles:[...actor.roles]},modules:[{...module}],
  roster:Array.from({length:4},(_,i)=>({module_id:'maths',module_title:'Mathematics',student_id:'student-'+i,student_name:'Synthetic learner '+i})),
  plans:Array.from({length:4},(_,i)=>({id:'plan-'+i,module_id:'maths',student_id:'student-'+i,goal:'Explain fraction equivalence with independent working.'})),
  moduleId:'maths',objective:{syllabus:{...objective.syllabus},objective:{...objective.objective}},
  activities:{reinforcement:'Build one half from two quarters and explain each matching area.',guided:'Use a worked example to compare two thirds and four sixths, then solve independently.',extension:'Compare three unfamiliar fraction representations and justify an efficient method.'},
  learners:approaches.map((approach,i)=>({planId:'plan-'+i,approach,baseline:i===0?'needs_support':i===1?'with_hints':'independent',diagnostic:`Class check for learner ${i}: the tutor observed and recorded the actual explanation.`})),
 };
}
function batch(value=input()){
 let next=0;return prepareCohortPracticeBatch(value,()=>uuid(++next));
}
function savedRow(review:CohortPracticeBatch,index:number):Row{
 const row=review.assignments[index];
 return {id:row.requestId,plan_id:row.planId,created_by:review.actorId,skill:row.skill,baseline:row.baseline,diagnostic_evidence:row.diagnostic,instruction:row.instruction,position:1};
}
function persist(args:Row){
 mock.tables.unipathway_learning_tasks.push({id:args.p_id,plan_id:args.p_plan,created_by:'teacher',skill:args.p_skill,baseline:args.p_baseline,diagnostic_evidence:args.p_diagnostic,instruction:args.p_instruction,position:1});
}
const writes=()=>mock.rpc.mock.calls.filter(([name])=>name==='add_unipathway_learning_task');
beforeEach(()=>{
 const value=input();
 mock.tables={modules:[{...module}],unipathway_exam_syllabuses:[{...objective.syllabus}],unipathway_syllabus_objectives:[{...objective.objective}],unipathway_learning_plans:value.plans.map(p=>({...p})),unipathway_learning_tasks:[]};
 mock.roster=value.roster.map(r=>({...r}));mock.queries=[];mock.readHook.mockReset();mock.rpcHook.mockReset();
 mock.rpc.mockReset().mockImplementation(async(name:string,args:Row)=>{
  const override=await mock.rpcHook(name,args);if(override!==undefined)return override;
  if(name==='get_unipathway_tuition_roster')return {data:JSON.parse(JSON.stringify(mock.roster)),error:null};
  if(name==='add_unipathway_learning_task'){persist(args);return {data:args.p_id,error:null};}
  throw Error('Unexpected RPC '+name);
 });
});

describe('reviewed differentiated class preparation',()=>{
 it('freezes copied learner payloads and separate authored approaches without writing',()=>{
  const value=input(),review=batch(value);
  expect(mock.rpc).not.toHaveBeenCalled();expect(mock.queries).toHaveLength(0);
  expect(review.assignments).toHaveLength(3);
  expect(review.assignments.map(row=>row.requestId)).toEqual([uuid(1),uuid(2),uuid(3)]);
  for(let i=0;i<3;i++)expect(review.assignments[i]).toMatchObject({studentId:'student-'+i,planId:'plan-'+i,approach:approaches[i],instruction:reviewedPracticeInstruction(value.objective,approaches[i],value.activities[approaches[i]])});
  expect(new Set(review.assignments.map(row=>row.instruction)).size).toBe(3);
  expect(Object.isFrozen(review)).toBe(true);expect(Object.isFrozen(review.assignments)).toBe(true);expect(Object.isFrozen(review.assignments[0])).toBe(true);expect(Object.isFrozen(review.objective.syllabus)).toBe(true);expect(Object.isFrozen(review.objective.objective)).toBe(true);
  expect(Object.isFrozen(value.objective.syllabus)).toBe(false);
  value.objective.objective.topic='Changed after review';value.activities.guided='Replaced after review';value.learners[0].diagnostic='Later editor changes must not replace the reviewed observation.';
  expect(review.objective.objective.topic).toBe('Equivalent fractions');
  expect(review.assignments[0].diagnostic).toContain('Class check for learner 0');
  expect(review.assignments[1].instruction).not.toContain('Replaced after review');
 });
 it('requires current lecturer membership and an assigned same-centre module',()=>{
  for(const user of [{...actor,role:'student' as const,roles:['student','lecturer'] as const},{...actor,roles:[]},{...actor,tenantId:undefined}])expect(()=>batch({...input(),actor:user})).toThrow(/active lecturer/);
  for(const m of [{...module,tenant_id:'foreign'},{...module,lecturer_id:'other'}])expect(()=>batch({...input(),modules:[m]})).toThrow(/could not be verified/);
  expect(()=>batch({...input(),moduleId:'foreign'})).toThrow();
 });
 it('rejects missing, unreviewed and foreign objective records',()=>{
  const value=input();
  for(const parent of [{...value.objective.syllabus,module_id:'foreign'},{...value.objective.syllabus,tenant_id:'foreign'},{...value.objective.syllabus,course_delivery_status:'planned'},{...value.objective.syllabus,curriculum_reviewed_at:'invalid'}])expect(()=>batch({...value,objective:{...value.objective,syllabus:parent}})).toThrow(/could not be verified/);
 });
 it('requires unique existing plans for currently enrolled learners in this module',()=>{
  const value=input();
  expect(()=>batch({...value,learners:[value.learners[0],value.learners[0]]})).toThrow(/one verified existing plan/);
  expect(()=>batch({...value,learners:[{...value.learners[0],planId:'missing'}]})).toThrow(/one verified existing plan/);
  expect(()=>batch({...value,roster:value.roster.slice(1)})).toThrow(/one verified existing plan/);
  expect(()=>batch({...value,plans:[...value.plans,{...value.plans[0],id:'duplicate-plan'}]})).toThrow(/could not be verified/);
 });
 it('validates real per-learner observations, approach, baseline and combined activity length',()=>{
  const value=input();
  for(const diagnostic of ['Too brief','x'.repeat(4001)])expect(()=>batch({...value,learners:[{...value.learners[0],diagnostic}]})).toThrow(/diagnostic evidence/);
  expect(()=>batch({...value,learners:[{...value.learners[0],approach:'automatic' as PracticeApproach}]})).toThrow(/practice approach/);
  expect(()=>batch({...value,learners:[{...value.learners[0],baseline:'predicted_pass'}]})).toThrow(/starting point/);
  expect(()=>batch({...value,activities:{...value.activities,reinforcement:'Too brief'}})).toThrow(/concrete activity/);
  expect(()=>batch({...value,activities:{...value.activities,reinforcement:'x'.repeat(6000)}})).toThrow(/6,000/);
 });
 it('only requires templates used by selected learners and keeps supervised practical requirements',()=>{
  const value=input();value.learners=[value.learners[0]];value.activities.guided='';value.activities.extension='';value.objective.objective.requires_supervised_practical=true;
  expect(batch(value).assignments[0].instruction).toContain('Supervised practical evidence required');
 });
 it('rejects zero or more than 50 selections and invalid or duplicated request IDs',()=>{
  const value=input();
  expect(()=>batch({...value,learners:[]})).toThrow(/between 1 and 50/);
  expect(()=>batch({...value,learners:Array.from({length:51},()=>value.learners[0])})).toThrow(/between 1 and 50/);
  expect(()=>prepareCohortPracticeBatch(value,()=>uuid(1))).toThrow(/Unique activity references/);
  expect(()=>prepareCohortPracticeBatch(value,()=>'' )).toThrow(/Unique activity references/);
 });
});

describe('scoped sequential class assignment and recovery',()=>{
 it('checks every UUID before the first write and verifies exact stored receipts',async()=>{
  const review=batch(),updates:CohortPracticeProgress[][]=[];
  mock.rpcHook.mockImplementation((name:string,args:Row)=>{
   if(name==='add_unipathway_learning_task'){
    expect(new Set(mock.queries.filter(q=>q.table==='unipathway_learning_tasks').map(q=>q.filters.id))).toEqual(new Set(review.assignments.map(row=>row.requestId)));
    expect(updates[updates.length-1]?.find(row=>row.requestId===args.p_id)).toMatchObject({status:'pending',writeAttempted:true});
   }
  });
  const result=await runCohortPracticeBatch(review,actor,()=>true,rows=>updates.push(rows));
  expect(result.map(row=>row.status)).toEqual(['confirmed','confirmed','confirmed']);expect(writes()).toHaveLength(3);
  expect(writes().map(([,args])=>args.p_plan)).toEqual(['plan-0','plan-1','plan-2']);
  expect(mock.tables.unipathway_learning_tasks.some(row=>row.plan_id==='plan-3')).toBe(false);
  expect(mock.rpc.mock.calls.every(([name])=>['get_unipathway_tuition_roster','add_unipathway_learning_task'].includes(name))).toBe(true);
  expect(Object.isFrozen(result)).toBe(true);expect(Object.isFrozen(result[0])).toBe(true);
 });
 it('recovers matching existing records without resending their task RPC',async()=>{
  const review=batch();mock.tables.unipathway_learning_tasks=[savedRow(review,0),savedRow(review,1)];
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.every(row=>row.status==='confirmed')).toBe(true);
  expect(writes()).toHaveLength(1);expect(writes()[0][1].p_id).toBe(uuid(3));
  expect(result[0].writeAttempted).toBe(false);
 });
 it.each(['learner name','module title','withdrawn learner'])('confirms all original receipts after a changed %s without requiring a current roster or sending new work',async(kind)=>{
  const review=batch();mock.tables.unipathway_learning_tasks=review.assignments.map((_,i)=>savedRow(review,i));
  if(kind==='learner name')mock.roster[1].student_name='Updated learner display name';
  if(kind==='module title')mock.tables.modules[0].title='Updated mathematics module title';
  if(kind==='withdrawn learner')mock.roster=mock.roster.filter(row=>row.student_id!=='student-1');
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.map(row=>row.status)).toEqual(['confirmed','confirmed','confirmed']);
  expect(result.every(row=>row.writeAttempted===false)).toBe(true);
  expect(mock.rpc).not.toHaveBeenCalled();
  const moduleRead=mock.queries.find(row=>row.table==='modules');
  expect(moduleRead?.filters).toEqual({id:review.moduleId,tenant_id:review.tenantId,lecturer_id:review.actorId});
  const planRead=mock.queries.find(row=>row.table==='unipathway_learning_plans');
  expect(planRead?.filters).toEqual({module_id:review.moduleId,id:review.assignments.map(row=>row.planId)});
  expect(mock.queries.filter(row=>row.table==='unipathway_learning_tasks').map(row=>row.filters.id)).toEqual(review.assignments.map(row=>row.requestId));
 });
 it.each(['learner name','module title','withdrawn learner'])('preserves confirmed receipts but blocks every unsent activity after a changed %s',async(kind)=>{
  const review=batch();mock.tables.unipathway_learning_tasks=[savedRow(review,0)];
  if(kind==='learner name')mock.roster[1].student_name='Updated learner display name';
  if(kind==='module title')mock.tables.modules[0].title='Updated mathematics module title';
  if(kind==='withdrawn learner')mock.roster=mock.roster.filter(row=>row.student_id!=='student-1');
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.map(row=>row.status)).toEqual(['confirmed','uncertain','pending']);
  expect(result.every(row=>row.writeAttempted===false)).toBe(true);
  expect(result[1].message).toContain('could not be verified');
  expect(writes()).toHaveLength(0);
  expect(mock.tables.unipathway_learning_tasks).toEqual([savedRow(review,0)]);
 });
 it.each(['missing plan','plan learner','plan module','module lecturer','module tenant'])('refuses receipt reads when the original %s identity is no longer verified',async(kind)=>{
  const review=batch();mock.tables.unipathway_learning_tasks=review.assignments.map((_,i)=>savedRow(review,i));
  if(kind==='missing plan')mock.tables.unipathway_learning_plans=mock.tables.unipathway_learning_plans.filter(row=>row.id!=='plan-1');
  if(kind==='plan learner')mock.tables.unipathway_learning_plans[1].student_id='different-learner';
  if(kind==='plan module')mock.tables.unipathway_learning_plans[1].module_id='different-module';
  if(kind==='module lecturer')mock.tables.modules[0].lecturer_id='different-tutor';
  if(kind==='module tenant')mock.tables.modules[0].tenant_id='different-centre';
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.map(row=>row.status)).toEqual(['uncertain','pending','pending']);
  expect(mock.queries.some(row=>row.table==='unipathway_learning_tasks')).toBe(false);
  expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('stops on a lost second receipt, then resumes the same batch without duplicating saved learners',async()=>{
  const review=batch();let failRead=false;
  mock.rpcHook.mockImplementation((name:string,args:Row)=>{
   if(name==='add_unipathway_learning_task'&&args.p_id===uuid(2)){persist(args);failRead=true;return {data:null,error:null};}
  });
  mock.readHook.mockImplementation((table:string,filters:Row)=>{
   if(table==='unipathway_learning_tasks'&&filters.id===uuid(2)&&failRead){failRead=false;return {data:null,error:{message:'Private backend diagnostic must not be displayed'}};}
  });
  const first=await runCohortPracticeBatch(review,actor,()=>true);
  expect(first.map(row=>row.status)).toEqual(['confirmed','uncertain','pending']);expect(writes()).toHaveLength(2);
  expect(first[1]).toMatchObject({requestId:uuid(2),writeAttempted:true});expect(first[1].message).not.toContain('Private backend');
  const retry=await runCohortPracticeBatch(review,actor,()=>true);
  expect(retry.map(row=>row.status)).toEqual(['confirmed','confirmed','confirmed']);
  expect(writes().map(([,args])=>args.p_id)).toEqual([uuid(1),uuid(2),uuid(3)]);
  expect(mock.tables.unipathway_learning_tasks).toHaveLength(3);
 });
 it('uses stored truth after a rejected RPC even if its response never arrived',async()=>{
  const review=batch();
  mock.rpcHook.mockImplementation((name:string,args:Row)=>{if(name==='add_unipathway_learning_task'){persist(args);throw Error('Connection dropped after commit');}});
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.every(row=>row.status==='confirmed')).toBe(true);expect(writes()).toHaveLength(3);
 });
 it('does not treat a successful UUID response without a matching saved row as confirmation',async()=>{
  const review=batch();mock.rpcHook.mockImplementation((name:string,args:Row)=>name==='add_unipathway_learning_task'?{data:args.p_id,error:null}:undefined);
  const first=await runCohortPracticeBatch(review,actor,()=>true);
  expect(first.map(row=>row.status)).toEqual(['uncertain','pending','pending']);expect(writes()).toHaveLength(1);
  mock.rpcHook.mockReset();const retry=await runCohortPracticeBatch(review,actor,()=>true);
  expect(retry.every(row=>row.status==='confirmed')).toBe(true);
  expect(writes().map(([,args])=>args.p_id)).toEqual([uuid(1),uuid(1),uuid(2),uuid(3)]);
 });
 it('retains an unresolved possible write through withdrawal and retries until its exact receipt becomes visible',async()=>{
  const review=batch();
  mock.rpcHook.mockImplementation((name:string,args:Row)=>name==='add_unipathway_learning_task'&&args.p_id===uuid(2)?{data:null,error:{message:'Connection outcome unknown'}}:undefined);
  const first=await runCohortPracticeBatch(review,actor,()=>true);
  expect(first.map(row=>row.status)).toEqual(['confirmed','uncertain','pending']);
  expect(first[1]).toMatchObject({requestId:uuid(2),writeAttempted:true});
  mock.roster=mock.roster.filter(row=>row.student_id!=='student-1');
  for(let retry=0;retry<2;retry++){
   const result=await runCohortPracticeBatch(review,actor,()=>true);
   expect(result.map(row=>row.status)).toEqual(['confirmed','uncertain','pending']);
   expect(result[1]).toMatchObject({requestId:uuid(2),writeAttempted:true});
   expect(result[2]).toMatchObject({requestId:uuid(3),writeAttempted:false});
   expect(writes().map(([,args])=>args.p_id)).toEqual([uuid(1),uuid(2)]);
  }
  // A late matching stored result is recoverable even though enrolment ended.
  // The final unsent learner still needs a freshly reviewed, current batch.
  mock.tables.unipathway_learning_tasks.push(savedRow(review,1));
  const recovered=await runCohortPracticeBatch(review,actor,()=>true);
  expect(recovered.map(row=>row.status)).toEqual(['confirmed','confirmed','uncertain']);
  expect(recovered[1]).toMatchObject({requestId:uuid(2),writeAttempted:true});
  expect(recovered[2]).toMatchObject({requestId:uuid(3),writeAttempted:false});
  expect(writes()).toHaveLength(2);
 });
 it.each(['created_by','plan_id','skill','baseline','diagnostic_evidence','instruction'])('blocks a stored UUID with mismatching %s before sending any new activity',async(key)=>{
  const review=batch();mock.tables.unipathway_learning_tasks=[{...savedRow(review,1),[key]:'unexpected private value'}];
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.map(row=>row.status)).toEqual(['pending','uncertain','pending']);expect(writes()).toHaveLength(0);
  expect(result[1].message).toContain('does not match');expect(result[1].message).not.toContain('unexpected private');
 });
 it.each(['error','null','duplicate','wrong-id'])('blocks a %s exact-ID read without guessing that nothing was saved',async(kind)=>{
  const review=batch();
  mock.readHook.mockImplementation((table:string,filters:Row)=>{
   if(table!=='unipathway_learning_tasks'||filters.id!==uuid(1))return;
   return kind==='error'?{data:null,error:{message:'Internal diagnostic'}}:kind==='null'?{data:null,error:null}:kind==='duplicate'?{data:[savedRow(review,0),savedRow(review,0)],error:null}:{data:[{...savedRow(review,0),id:'wrong-id'}],error:null};
  });
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result[0]).toMatchObject({status:'uncertain',writeAttempted:false});expect(writes()).toHaveLength(0);
  expect(JSON.stringify(result)).not.toContain('Internal diagnostic');
 });
 it('keeps a pure preflight failure distinguishable from a sent request',async()=>{
  const review=batch();mock.rpcHook.mockImplementation((name:string)=>name==='get_unipathway_tuition_roster'?{data:null,error:{message:'Confidential failure'}}:undefined);
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result[0]).toMatchObject({status:'uncertain',writeAttempted:false});expect(result.slice(1).every(row=>row.status==='pending')).toBe(true);
  expect(writes()).toHaveLength(0);expect(JSON.stringify(result)).not.toContain('Confidential');
 });
 it('blocks a changed objective before writing and retains already confirmed learners on later drift',async()=>{
  const review=batch();mock.tables.unipathway_syllabus_objectives[0].objective_text='A different reviewed curriculum outcome that requires fresh preparation.';
  const first=await runCohortPracticeBatch(review,actor,()=>true);
  expect(first[0].message).toContain('curriculum objective');expect(writes()).toHaveLength(0);
  mock.tables.unipathway_syllabus_objectives=[{...objective.objective}];
  mock.rpcHook.mockImplementation((name:string,args:Row)=>{if(name==='add_unipathway_learning_task'&&args.p_id===uuid(1)){persist(args);mock.tables.unipathway_syllabus_objectives[0].objective_text='Changed between the first and second assignment; fresh review is required.';return {data:args.p_id,error:null};}});
  const second=await runCohortPracticeBatch(review,actor,()=>true);
  expect(second.map(row=>row.status)).toEqual(['confirmed','uncertain','pending']);expect(writes()).toHaveLength(1);
 });
 it.each(['role','membership','account','centre','workspace'])('stops without reads or writes when the %s no longer matches the reviewed batch',async(kind)=>{
  const review=batch();const changed:LearningActor={...actor,roles:[...actor.roles]};
  if(kind==='role')changed.role='student';if(kind==='membership')changed.roles=[];if(kind==='account')changed.id='other';if(kind==='centre')changed.tenantId='foreign';
  const result=await runCohortPracticeBatch(review,changed,()=>kind!=='workspace');
  expect(result[0].status).toBe('uncertain');expect(mock.queries).toHaveLength(0);expect(mock.rpc).not.toHaveBeenCalled();
 });
 it('stops after role loss during a pending RPC and recovers its original UUID when access returns',async()=>{
  const review=batch(),liveActor={...actor,roles:[...actor.roles]};let current=true;
  mock.rpcHook.mockImplementation((name:string,args:Row)=>{if(name==='add_unipathway_learning_task'){persist(args);liveActor.role='student';current=false;return {data:args.p_id,error:null};}});
  const first=await runCohortPracticeBatch(review,liveActor,()=>current);
  expect(first[0]).toMatchObject({status:'uncertain',writeAttempted:true});expect(writes()).toHaveLength(1);
  expect(mock.tables.unipathway_learning_tasks).toHaveLength(1);
  mock.rpcHook.mockReset();current=true;liveActor.role='lecturer';
  const retry=await runCohortPracticeBatch(review,liveActor,()=>current);
  expect(retry.every(row=>row.status==='confirmed')).toBe(true);expect(writes()).toHaveLength(3);
 });
 it.each(['roster','plan','module','name'])('rechecks live %s before the next learner is assigned',async(kind)=>{
  const review=batch();
  mock.rpcHook.mockImplementation((name:string,args:Row)=>{
   if(name!=='add_unipathway_learning_task')return;
   persist(args);
   if(kind==='roster')mock.roster=mock.roster.filter(row=>row.student_id!=='student-1');
   if(kind==='plan')mock.tables.unipathway_learning_plans[1].student_id='different-student';
   if(kind==='module')mock.tables.modules[0].lecturer_id='different-tutor';
   if(kind==='name')mock.roster[1].student_name='Changed learner identity';
   return {data:args.p_id,error:null};
  });
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.map(row=>row.status)).toEqual(['confirmed','uncertain','pending']);expect(writes()).toHaveLength(1);
 });
 it('shares an in-flight run for the same immutable batch instead of double-sending it',async()=>{
  const review=batch();const first=runCohortPracticeBatch(review,actor,()=>true),second=runCohortPracticeBatch(review,actor,()=>true);
  expect(second).toBe(first);await Promise.all([first,second]);expect(writes()).toHaveLength(3);
 });
 it('does not recreate a previously confirmed task that has disappeared',async()=>{
  const review=batch();await runCohortPracticeBatch(review,actor,()=>true);
  mock.tables.unipathway_learning_tasks=mock.tables.unipathway_learning_tasks.filter(row=>row.id!==uuid(2));
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result[1].status).toBe('uncertain');expect(result[1].message).toContain('previously confirmed');expect(writes()).toHaveLength(3);
 });
 it('can confirm completed original receipts after the source changes without assigning any new practice',async()=>{
  const review=batch();mock.tables.unipathway_learning_tasks=review.assignments.map((_,i)=>savedRow(review,i));
  mock.tables.unipathway_syllabus_objectives[0].objective_text='This objective has since been revised by the academic team.';
  const result=await runCohortPracticeBatch(review,actor,()=>true);
  expect(result.every(row=>row.status==='confirmed')).toBe(true);expect(writes()).toHaveLength(0);
 });
});
