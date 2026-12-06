import {describe,expect,it} from 'vitest';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';
import {acceptsTrainingCode,TRAINING_ENTRY_CODE,trainingRoleLabels,trainingWorkflows,workflowsForRole,newTrainingState,applyTrainingCommand,trainingStatus,trainingNext,trainingExamples,trainingTasksForRole,MAX_TRAINING_EXAMPLES} from '@/lib/demoTraining';
import type {UserRole} from '@/types/platform';

describe('isolated practice state machine',()=>{
 it('has exactly the application role catalogue, valid workflows and public entry code',()=>{
  expect(Object.keys(trainingRoleLabels).sort()).toEqual([...KNOWN_UNIPATHWAY_ROLES].sort());
  expect(new Set(trainingWorkflows.map(w=>w.id)).size).toBe(trainingWorkflows.length);
  expect(acceptsTrainingCode(' '+TRAINING_ENTRY_CODE.toLowerCase()+' ')).toBe(true);
  expect(acceptsTrainingCode('institutional-password')).toBe(false);
  for(const w of trainingWorkflows){
   expect(w.examples.length).toBeGreaterThanOrEqual(3);
   for(const s of w.steps)expect(KNOWN_UNIPATHWAY_ROLES).toContain(s.role);
  }
 });
 it('seeds an actionable case and permits adding and completing a local action for every role',()=>{
  let state=newTrainingState();
  const initial=state.records.length;
  for(const role of KNOWN_UNIPATHWAY_ROLES){
   const w=workflowsForRole(role)[0];
   expect(w).toBeDefined();
   expect(state.records.some(r=>r.workflow===w.id&&trainingNext(r)?.role===role)).toBe(true);
   const added=applyTrainingCommand(state,{kind:'add',role,workflow:w.id,entity:w.examples[0]});
   expect(added.ok).toBe(true);
   state=added.state;
   const record=state.records.at(-1)!;
   expect(trainingNext(record)?.role).toBe(role);
   const advanced=applyTrainingCommand(state,{kind:'advance',role,recordId:record.id,expectedStage:record.stage,expectedRevision:record.revision});
   expect(advanced.ok).toBe(true);
   state=advanced.state;
   expect(state.records.find(r=>r.id===record.id)?.stage).toBe(record.stage+1);
  }
  expect(state.records.length).toBe(initial+21);
  expect(state.events.length).toBe(42);
  expect(new Set(state.events.map(e=>e.role)).size).toBe(21);
 });
 it('hands the same supplier record to successive roles and rejects cross-role or stale actions',()=>{
  const initial=newTrainingState();
  const w=trainingWorkflows.find(w=>w.id==='suppliers')!;
  const added=applyTrainingCommand(initial,{kind:'add',role:'office_admin',workflow:w.id,entity:w.examples[2]});
  let state=added.state;
  const record=state.records.at(-1)!;
  expect(record.entity).toBe('Demo Cloud Services');
  expect(applyTrainingCommand(state,{kind:'advance',role:'student',recordId:record.id,expectedStage:0,expectedRevision:0}).state).toBe(state);
  for(const [stage,role] of ['office_admin','secretary','centre_director','finance_officer'].entries()){
   const next=applyTrainingCommand(state,{kind:'advance',role:role as UserRole,recordId:record.id,expectedStage:stage,expectedRevision:stage});
   expect(next.ok).toBe(true);
   state=next.state;
   expect(applyTrainingCommand(state,{kind:'advance',role:role as UserRole,recordId:record.id,expectedStage:stage,expectedRevision:stage}).ok).toBe(false);
  }
  const final=state.records.find(r=>r.id===record.id)!;
  expect(trainingStatus(final)).toBe(w.finished);
  expect(trainingNext(final)).toBeUndefined();
  expect(initial.records.some(r=>r.id===record.id)).toBe(false);
  expect(newTrainingState()).toEqual(initial);
 });
 it('rejects unknown inputs and never accepts caller supplied personal or financial data',()=>{
  const state=newTrainingState();
  for(const c of [
   {kind:'add',role:'student',workflow:'suppliers',entity:'Demo Cloud Services'},
   {kind:'add',role:'office_admin',workflow:'suppliers',entity:'real@example.invalid'},
   {kind:'advance',role:'student',recordId:'unknown',expectedStage:0,expectedRevision:0},
   {kind:'advance',role:'superadmin',recordId:state.records[0].id,expectedStage:99,expectedRevision:0},
  ] as const)expect(applyTrainingCommand(state,c).state).toBe(state);
  expect(applyTrainingCommand(state,{kind:'add',role:'not-a-role' as UserRole,workflow:'centres',entity:'Demo Jhelum Centre'}).ok).toBe(false);
 });
 it('bounds practice data per workflow and resets deterministically',()=>{
  let state=newTrainingState();
  for(let i=0;i<30;i++)state=applyTrainingCommand(state,{kind:'add',role:'office_admin',workflow:'suppliers',entity:'Demo Facilities Supply'}).state;
  expect(state.records.filter(r=>r.workflow==='suppliers')).toHaveLength(18);
  expect(applyTrainingCommand(state,{kind:'add',role:'office_admin',workflow:'suppliers',entity:'Demo Facilities Supply'}).ok).toBe(false);
  expect(newTrainingState().events).toEqual([]);
 });
});

describe('practice directory and reviewer decisions',()=>{
 it('creates a separate generated example for every workflow and preserves it across roles',()=>{
  let state=newTrainingState();
  for(const w of trainingWorkflows){
   const role=w.steps[0].role, before=trainingExamples(state,w.id).length;
   const result=applyTrainingCommand(state,{kind:'add_example',role,workflow:w.id});
   expect(result.ok).toBe(true);
   state=result.state;
   const catalogue=trainingExamples(state,w.id);
   expect(catalogue).toHaveLength(before+1);
   expect(catalogue.at(-1)).toMatch(/^Demo /);
   const added=applyTrainingCommand(state,{kind:'add',role,workflow:w.id,entity:catalogue.at(-1)!});
   expect(added.ok).toBe(true);
   state=added.state;
   expect(state.records.at(-1)?.entity).toBe(catalogue.at(-1));
  }
  expect(state.events.filter(e=>e.kind==='catalogue')).toHaveLength(trainingWorkflows.length);
  expect(newTrainingState().examples).not.toEqual(state.examples);
 });
 it('lets the current reviewer correct a supplier, return to the previous role and prevents stale replay',()=>{
  const w=trainingWorkflows.find(w=>w.id==='suppliers')!;
  let state=newTrainingState();
  state=applyTrainingCommand(state,{kind:'add_example',role:'office_admin',workflow:w.id}).state;
  const added=applyTrainingCommand(state,{kind:'add',role:'office_admin',workflow:w.id,entity:w.examples[0]});
  state=added.state;
  const id=state.records.at(-1)!.id;
  const read=()=>state.records.find(r=>r.id===id)!;
  const sample=trainingExamples(state,w.id).at(-1)!;
  const staleAdvance={kind:'advance',role:'office_admin',recordId:id,expectedStage:0,expectedRevision:0} as const;
  const edit={kind:'edit',role:'office_admin',recordId:id,expectedStage:0,expectedRevision:0,expectedEntity:w.examples[0],entity:sample} as const;
  expect(applyTrainingCommand(state,{...edit,role:'student'}).ok).toBe(false);
  expect(applyTrainingCommand(state,{...edit,entity:'real@example.invalid'}).ok).toBe(false);
  state=applyTrainingCommand(state,edit).state;
  expect(read().entity).toBe(sample);
  expect(applyTrainingCommand(state,staleAdvance).ok).toBe(false);
  state=applyTrainingCommand(state,{...staleAdvance,expectedRevision:1}).state;
  expect(trainingNext(read())?.role).toBe('secretary');
  state=applyTrainingCommand(state,{kind:'return',role:'secretary',recordId:id,expectedStage:1,expectedRevision:2}).state;
  expect(trainingNext(read())?.role).toBe('office_admin');
  expect(read().revision).toBe(3);
  expect(applyTrainingCommand(state,{...staleAdvance,expectedRevision:1}).ok).toBe(false);
  expect(state.events.map(e=>e.kind).slice(0,3)).toEqual(['return','advance','edit']);
 });
 it('executes each new and existing exercise from first step through all handoffs',()=>{
  for(const w of trainingWorkflows){
   let state=newTrainingState();
   state=applyTrainingCommand(state,{kind:'add',role:w.steps[0].role,workflow:w.id,entity:w.examples[0]}).state;
   const id=state.records.at(-1)!.id;
   for(const [stage,step] of w.steps.entries()){
    const record=state.records.find(r=>r.id===id)!;
    expect(record.stage).toBe(stage);
    const result=applyTrainingCommand(state,{kind:'advance',role:step.role,recordId:id,expectedStage:stage,expectedRevision:record.revision});
    expect(result.ok).toBe(true);state=result.state;
   }
   expect(trainingStatus(state.records.find(r=>r.id===id)!)).toBe(w.finished);
  }
 });
 it('caps the directory and rejects unknown workflow and unrelated roles',()=>{
  let state=newTrainingState();
  expect(applyTrainingCommand(state,{kind:'add_example',role:'student',workflow:'suppliers'}).ok).toBe(false);
  for(let i=0;i<20;i++)state=applyTrainingCommand(state,{kind:'add_example',role:'office_admin',workflow:'suppliers'}).state;
  expect(trainingExamples(state,'suppliers')).toHaveLength(MAX_TRAINING_EXAMPLES);
  expect(applyTrainingCommand(state,{kind:'add_example',role:'office_admin',workflow:'suppliers'}).state).toBe(state);
 });
});

describe('cross-workflow practice task inbox',()=>{
 it('shows current actionable records for every role, exactly once and no completed records',()=>{
  const state=newTrainingState();
  for(const role of KNOWN_UNIPATHWAY_ROLES){
   const tasks=trainingTasksForRole(state,role);
   expect(tasks.length).toBeGreaterThan(0);
   expect(new Set(tasks.map(t=>t.record.id)).size).toBe(tasks.length);
   expect(tasks.every(t=>trainingNext(t.record)?.role===role&&t.step===t.record.stage+1&&t.step<=t.totalSteps)).toBe(true);
   expect(tasks.map(t=>t.record.id).sort()).toEqual(state.records.filter(r=>trainingNext(r)?.role===role).map(r=>r.id).sort());
  }
 });
 it('moves a task to the next role, returns it for corrections and removes it after completion',()=>{
  let state=newTrainingState();
  const task=trainingTasksForRole(state,'office_admin').find(t=>t.record.workflow==='suppliers')!;
  const id=task.record.id;
  const has=(role:UserRole)=>trainingTasksForRole(state,role).some(t=>t.record.id===id);
  const advance=(role:UserRole,stage:number,revision:number)=>{const result=applyTrainingCommand(state,{kind:'advance',role,recordId:id,expectedStage:stage,expectedRevision:revision});expect(result.ok).toBe(true);state=result.state;};
  expect(has('office_admin')).toBe(true);
  advance('office_admin',0,0);
  expect(has('office_admin')).toBe(false);expect(has('secretary')).toBe(true);
  const returned=applyTrainingCommand(state,{kind:'return',role:'secretary',recordId:id,expectedStage:1,expectedRevision:1});
  expect(returned.ok).toBe(true);state=returned.state;
  expect(has('secretary')).toBe(false);expect(has('office_admin')).toBe(true);
  advance('office_admin',0,2);advance('secretary',1,3);advance('centre_director',2,4);advance('finance_officer',3,5);
  for(const role of KNOWN_UNIPATHWAY_ROLES)expect(has(role)).toBe(false);
  expect(trainingTasksForRole(newTrainingState(),'office_admin').some(t=>t.record.id===id)).toBe(true);
 });
});
