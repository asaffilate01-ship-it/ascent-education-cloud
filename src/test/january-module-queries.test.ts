import {describe,it,expect,vi} from 'vitest';
import {verifiedJanuaryModule,confirmJanuaryModule} from '@/lib/learning/januaryModuleQueries';
import type {LearningActor} from '@/lib/learning/cohortLearning';
const mock=vi.hoisted(()=>({rows:{} as Record<string,unknown>,calls:[] as string[]}));
vi.mock('@/lib/db',()=>({db:{from:(table:string)=>{mock.calls.push(table);const q={select:()=>q,eq:()=>q,limit:()=>Promise.resolve({data:mock.rows[table],error:null})};return q;}}}));
const actor:LearningActor={id:'tutor',tenantId:'jhelum-demo',role:'lecturer',roles:['lecturer']};
const m={id:'module',tenant_id:'jhelum-demo',programme_id:'programme',title:'Task 1',code:'UP-IELTS-ACADEMIC-W04',lecturer_id:'tutor'};
const p={id:'programme',tenant_id:'jhelum-demo',title:'Academic Preparation',awarding_body:'INDEPENDENT_PREPARATION',course_number:'UP-IELTS-ACADEMIC'};
const check=(modules:unknown=[m],programmes:unknown=[p],id='jan-ielts-task1-academic',user=actor)=>verifiedJanuaryModule(modules,programmes,user,'module',id);
describe('January pack module receipt',()=>{
 it('matches the exact track, week and parent rather than a similar title',()=>{
  expect(check().module.id).toBe('module');
  expect(()=>check([m],[p],'jan-ielts-task1-general')).toThrow(/exact independent/);
  expect(()=>check([{...m,code:'UP-IELTS-ACADEMIC-W05'}])).toThrow(/exact independent/);
  expect(()=>check([m],[{...p,course_number:'UP-IELTS-GENERAL'}])).toThrow(/exact independent/);
  expect(()=>check([m],[{...p,awarding_body:'OTHM'}])).toThrow(/exact independent/);
  expect(()=>check([m],[p],'tech-python')).toThrow(/non-IELTS/);
 });
 it('rejects foreign, unassigned, duplicate and mismatched receipts',()=>{
  expect(()=>check([{...m,tenant_id:'foreign'}])).toThrow(/scope/);
  expect(()=>check([{...m,lecturer_id:'another'}])).toThrow(/scope/);
  expect(()=>check([m],[{...p,tenant_id:'foreign'}])).toThrow(/scope/);
  expect(()=>check([m],[{...p,id:'other'}])).toThrow(/scope/);
  expect(()=>check([m,m])).toThrow(/could not be verified/);
  expect(()=>check([m],[p],'jan-ielts-task1-academic',{...actor,roles:['student']})).toThrow(/role/);
 });
 it('checks the module before reading a programme and fails on a superseded request',async()=>{
  mock.calls=[];mock.rows={modules:[{...m,tenant_id:'foreign'}],programmes:[p]};
  await expect(confirmJanuaryModule(actor,'module','jan-ielts-task1-academic',()=>true)).rejects.toThrow(/assignment/);
  expect(mock.calls).toEqual(['modules']);
  mock.calls=[];mock.rows={modules:[m],programmes:[p]};
  await expect(confirmJanuaryModule(actor,'module','jan-ielts-task1-academic',()=>true)).resolves.toMatchObject({module:m,programme:p});
  expect(mock.calls).toEqual(['modules','programmes']);
  await expect(confirmJanuaryModule(actor,'module','jan-ielts-task1-academic',()=>false)).rejects.toThrow(/role/);
 });
});
