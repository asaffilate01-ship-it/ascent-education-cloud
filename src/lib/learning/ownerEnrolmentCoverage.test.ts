import {describe,expect,it} from 'vitest';
import {ownerEnrolmentCoverage} from '@/lib/learning/ownerEnrolmentCoverage';
const centres=[{id:'a',students_count:100},{id:'b',students_count:1},{id:'c',students_count:null}];
const item=(id:string,tenant_id:string,student_id:string,status='active')=>({id,tenant_id,student_id,status});
describe('platform owner visible learner coverage',()=>{
 it('counts unique learner-centre memberships and keeps multiple programme enrolments distinct',()=>{
  const result=ownerEnrolmentCoverage(centres,[item('1','a','s'),item('2','a','s'),item('3','b','s')])!;
  expect(result.activeCentreLearners).toBe(2);expect(result.activeEnrolments).toBe(3);
  expect(result.byCentre.get('a')).toEqual({centreId:'a',activeLearners:1,activeEnrolments:2,recordedCounter:100});
  expect(result.byCentre.get('c')?.activeLearners).toBe(0);
  expect(result.differentCounters).toBe(1);expect(result.unknownCounters).toBe(1);
 });
 it('distinguishes verified empty visible data from invalid scope and never substitutes stored counts',()=>{
  expect(ownerEnrolmentCoverage(centres,[])?.activeCentreLearners).toBe(0);
  for(const rows of [[item('1','foreign','s')],[item('1','a','')],[item('1','a','s','withdrawn')],[item('1','a','s'),item('1','b','s')]])expect(ownerEnrolmentCoverage(centres,rows)).toBeNull();
  expect(ownerEnrolmentCoverage([...centres,centres[0]],[])).toBeNull();
 });
});
