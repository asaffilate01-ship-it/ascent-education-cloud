import {describe,it,expect} from 'vitest';
import {validProjectBrief,readProjectSnapshot,readProjectTransition,projectTargets,nextProjectStages,type WorkforceProject} from '@/lib/workforceProjectRegister';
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
 it('rejects invalid planning inputs, foreign, duplicate or extra receipt fields',()=>{
 for(const b of [{...brief,learner_target:10001},{...brief,weekly_hours:1.5},{...brief,funding_route:'awarded'},{...brief,completion_target:101},{...brief,student_id:uuid(7)}])expect(validProjectBrief(b)).toBe(false);
 expect(readProjectSnapshot(receipt,scope)?.items).toEqual([project]);
 for(const r of [{...receipt,tenant:uuid(9)},{...receipt,actor:uuid(9)},{...receipt,role:'admissions_admin'},{...receipt,enabled:false},{...receipt,items:[project,project]},{...receipt,items:[{...project,stage:'approved'}]},{...receipt,items:[{...project,review_reference:'private'}]},{...receipt,items:[{...project,revision:0}]}])expect(readProjectSnapshot(r,scope)).toBeNull();
 expect(readProjectSnapshot({...receipt,enabled:false,items:[]},scope)).toEqual({enabled:false,items:[]});
 });
});
