import {describe,it,expect} from 'vitest';
import {centreEnrolmentCoverage} from './centreEnrolmentCoverage';
const p=[{id:'p1',tenant_id:'a'},{id:'p2',tenant_id:'a'},{id:'p3',tenant_id:'a'}];
const row=(id:string,programme_id:string,student_id:string,status='active',tenant_id='a')=>({id,programme_id,student_id,status,tenant_id});
describe('centre dashboard enrolment coverage',()=>{
 it('counts learners once across the centre and once in each visible programme',()=>{
  const result=centreEnrolmentCoverage('a',p,[row('e1','p1','s1'),row('e2','p1','s1'),row('e3','p2','s1'),row('e4','p2','s2')]);
  expect(result?.learners).toBe(2);
  expect(result?.enrolments).toBe(4);
  expect([...result!.byProgramme]).toEqual([['p1',1],['p2',2],['p3',0]]);
 });
 it('does not confuse zero valid enrolments with unavailable evidence',()=>{
  expect(centreEnrolmentCoverage('a',p,[])?.learners).toBe(0);
  expect(centreEnrolmentCoverage('a',p,[row('e1','unknown','s1')])).toBeNull();
  expect(centreEnrolmentCoverage('a',p,[row('e1','p1','s1','active','b')])).toBeNull();
  expect(centreEnrolmentCoverage('a',p,[row('e1','p1','s1','withdrawn')])).toBeNull();
  expect(centreEnrolmentCoverage('a',p,[row('e1','p1','s1'),row('e1','p2','s2')])).toBeNull();
  expect(centreEnrolmentCoverage('a',p,[row('e1','p1','')])).toBeNull();
  expect(centreEnrolmentCoverage('a',[...p,p[0]],[])).toBeNull();
  expect(centreEnrolmentCoverage('a',[{id:'p1',tenant_id:'b'}],[])).toBeNull();
 });
});
