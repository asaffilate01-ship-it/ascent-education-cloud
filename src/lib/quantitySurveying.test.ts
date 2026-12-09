import {describe,it,expect} from 'vitest';
import {QS_COURSES,QS_ACADEMY_NAME,qsCourseTitle,knownQSCourse,qsInterest,filterQSCourses,practiceBOQ} from '@/lib/quantitySurveying';
import {courseInterestFromParams,courseInterestEnquiryUrl,courseInterestEditUrl,courseEnquiryPrefill} from '@/lib/courseInterest';
describe('Pakistan quantity surveying academy',()=>{
 it('retains the full independent skills catalogue with unique IDs and bounded outlines',()=>{
  expect(QS_COURSES).toHaveLength(20);
  expect(new Set(QS_COURSES.map(c=>c.id)).size).toBe(20);
  for(const c of QS_COURSES){expect(c.topics.length).toBeGreaterThan(0);expect(c.weeks).toBeGreaterThanOrEqual(4);expect(c.weeks).toBeLessThanOrEqual(12);expect(knownQSCourse(qsCourseTitle(c))).toBe(c);}
  expect(filterQSCourses('retrofit','Digital & retrofit').some(c=>c.id==='retrofit')).toBe(true);
  expect(filterQSCourses('NEC4','Contracts & commercial').some(c=>c.id==='nec4')).toBe(true);
  expect(filterQSCourses('','Foundations').length).toBe(4);
 });
 it('keeps every selected course and mode through review, contact and edit',()=>{
  for(const course of QS_COURSES){
   const url=new URL(qsInterest(course.id,'centre'),'https://example.invalid');
   const choice=courseInterestFromParams(url.searchParams);
   expect(choice).toEqual({area:'construction',level:'short',mode:'centre',course:qsCourseTitle(course)});
   const contact=new URL(courseInterestEnquiryUrl(choice),'https://example.invalid');
   expect(contact.searchParams.get('course')).toBe(qsCourseTitle(course));
   expect(courseEnquiryPrefill(contact.searchParams).message).toContain(qsCourseTitle(course));
   expect(courseInterestFromParams(new URL(courseInterestEditUrl(contact.searchParams),'https://example.invalid').searchParams)).toEqual(choice);
  }
  expect(qsInterest('unknown')).toBe('/quantity-surveying');
  expect(courseInterestFromParams(new URLSearchParams({area:'construction',course:'forged@private.invalid'})).course).toBeUndefined();
  expect(new URL(courseInterestEnquiryUrl({area:'accounting',course:QS_ACADEMY_NAME+' — '+QS_COURSES[0].title}),'https://example.invalid').searchParams.has('course')).toBe(false);
 });
 it('calculates example amounts in exact integer paisa without confusing allowance with actual cost',()=>{
  expect(practiceBOQ('25','850','5')).toEqual({baseMinor:2125000,allowanceMinor:106250,totalMinor:2231250});
  expect(practiceBOQ('1.005','1.00','0')).toEqual({baseMinor:101,allowanceMinor:0,totalMinor:101});
  expect(practiceBOQ('0.5','0.01','100')).toEqual({baseMinor:1,allowanceMinor:0,totalMinor:1});
  expect(practiceBOQ('999999.999','9999999.99','100')?.totalMinor).toBe(1999999996000000);
  for(const values of [['0','1','1'],['-1','2','5'],['1.0001','2','0'],['1','1.001','0'],['1','2','100.1'],['1','2','-1'],['1e3','2','0']])expect(practiceBOQ(values[0],values[1],values[2])).toBeNull();
 });
});
