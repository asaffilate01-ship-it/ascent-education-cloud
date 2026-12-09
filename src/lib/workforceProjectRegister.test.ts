import {describe,it,expect} from 'vitest';
import {validProjectBrief,readProjectSnapshot,readProjectTransition,projectTargets,nextProjectStages,summariseWorkforcePlanning,discoverWorkforceProjects,type WorkforceProject} from '@/lib/workforceProjectRegister';
const uuid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope={tenant:uuid(1),actor:uuid(2),role:'centre_director' as const};
const brief={title:'Skills feasibility',organisation_label:'Synthetic employer',sector:'technology',funding_route:'unconfirmed',learner_target:25,teaching_weeks:8,weekly_hours:3,completion_target:80};
const project:WorkforceProject={...brief,id:uuid(3),stage:'prospect',revision:1,updated_at:'2026-12-09T14:00:00Z'};
const receipt={version:'unipathway-workforce-v1',...scope,enabled:true,items:[project]};
describe('institutional workforce projects',()=>{
 it('calculates only indicative plan targets and enforces sequential review',()=>{
 expect(validProjectBrief(brief)).toBe(true);expect(projectTargets(brief)).toEqual({contactHours:24,learnerHours:600,completions:20});
 expect(nextProjectStages('prospect')).toEqual(['scoping','withdrawn']);expect(nextProjectStages('closed')).toEqual([]);
 expect(readProjectTransition({id:project.id,revision:2,stage:'scoping'},project,'scoping')).toBe(true);
 expect(readProjectTransition({id:project.id,revision:3,stage:'scoping'},project,'scoping')).toBe(false);
 });
 it('summarises only open planning records in the bounded visible sample',()=>{
 const rows:WorkforceProject[]=[project,{...project,id:uuid(4),stage:'delivery_planning',learner_target:40},{...project,id:uuid(5),stage:'closed',learner_target:100},{...project,id:uuid(6),stage:'withdrawn',learner_target:200}];
 expect(summariseWorkforcePlanning(rows)).toEqual({shown:4,open:2,closed:1,withdrawn:1,learnerPlaces:65,learnerHours:1560,completionTarget:52});
 expect(summariseWorkforcePlanning([])).toEqual({shown:0,open:0,closed:0,withdrawn:0,learnerPlaces:0,learnerHours:0,completionTarget:0});
 expect(summariseWorkforcePlanning(Array.from({length:51},(_,i)=>({...project,id:uuid(100+i)}))).shown).toBe(50);
 });
 it('rejects invalid planning inputs, foreign, duplicate or extra receipt fields',()=>{
 for(const b of [{...brief,learner_target:10001},{...brief,weekly_hours:1.5},{...brief,funding_route:'awarded'},{...brief,completion_target:101},{...brief,student_id:uuid(7)}])expect(validProjectBrief(b)).toBe(false);
 expect(readProjectSnapshot(receipt,scope)?.items).toEqual([project]);
 for(const r of [{...receipt,tenant:uuid(9)},{...receipt,actor:uuid(9)},{...receipt,role:'admissions_admin'},{...receipt,enabled:false},{...receipt,items:[project,project]},{...receipt,items:[{...project,stage:'approved'}]},{...receipt,items:[{...project,review_reference:'private'}]},{...receipt,items:[{...project,revision:0}]}])expect(readProjectSnapshot(r,scope)).toBeNull();
 expect(readProjectSnapshot({...receipt,enabled:false,items:[]},scope)).toEqual({enabled:false,items:[]});
 });
});

describe('workforce project discovery',()=>{
 const filters={stage:'all',sector:'all',funding:'all',search:'',sort:'loaded' as const};
 const small={...project,id:uuid(10),title:'A community skills plan',sector:'community',funding_route:'csr',learner_target:10};
 const large={...project,id:uuid(11),title:'Z technology plan',learner_target:70,teaching_weeks:2};
 const rows=[project,large,small];
 it('matches words across display labels and combines stage, sector and funding filters',()=>{
  expect(discoverWorkforceProjects(rows,{...filters,search:'  CSR   community '})).toEqual([small]);
  expect(discoverWorkforceProjects(rows,{...filters,search:'synthetic technology prospect'})).toEqual([project,large]);
  expect(discoverWorkforceProjects(rows,{...filters,sector:'community',funding:'employer'})).toEqual([]);
  expect(discoverWorkforceProjects(rows,{...filters,stage:'closed'})).toEqual([]);
 });
 it('sorts a copy deterministically without changing the verified loaded sample',()=>{
  expect(discoverWorkforceProjects(rows,{...filters,sort:'title'})).toEqual([small,project,large]);
  expect(discoverWorkforceProjects(rows,{...filters,sort:'learner_places'})).toEqual([large,project,small]);
  expect(discoverWorkforceProjects(rows,{...filters,sort:'learner_hours'})).toEqual([project,large,small]);
  expect(rows).toEqual([project,large,small]);
  const many=[...Array.from({length:50},(_,i)=>({...project,id:uuid(100+i)})),small];
  expect(discoverWorkforceProjects(many,{...filters,search:'community'})).toEqual([]);
 });
});
