import {describe,it,expect} from 'vitest';
import {courseStarters} from '@/lib/learning/courseStarters';
import {januaryGapLessons,januaryPackLessons,januaryTargets,januaryTarget,januaryDraft,januaryReference,januaryReviewProblem} from '@/lib/learning/januaryTeachingPack';
import {lessonPreparationMarker} from '@/lib/learning/sharedTeachingObjectives';
describe('January 2027 tutor review pack',()=>{
 it('retains the 24 original lessons and adds 38 distinct authored review drafts',()=>{
  expect(courseStarters).toHaveLength(24);expect(januaryGapLessons).toHaveLength(38);
  expect(januaryPackLessons).toHaveLength(62);
  expect(new Set(januaryPackLessons.map(x=>x.id)).size).toBe(62);
  expect(new Set(januaryPackLessons.map(x=>x.title)).size).toBe(62);
  expect(januaryPackLessons.slice(0,24)).toEqual(courseStarters);
  for(const item of januaryPackLessons){
   const draft=januaryDraft(item.id)!;
   expect(draft.title).toBe(item.title);
   expect(draft.body).toContain(lessonPreparationMarker);
   expect(draft.body).toContain(januaryReference+item.id);
   for(const field of [item.objective,item.teaching,item.practice,item.review])expect(draft.body).toContain(field);
   expect(draft.body).toContain('not an official syllabus');
  }
  for(const item of januaryGapLessons){expect(item.teaching.length).toBeGreaterThan(100);expect(item.review).toMatch(/10 (internal |formative )?points/);}
  expect(januaryDraft('unknown')).toBeNull();
 });
 it('maps every item exactly once and maps only IELTS to explicit provisioning-template codes',()=>{
  expect(januaryTargets).toHaveLength(62);
  expect(new Set(januaryTargets.map(x=>x.id))).toEqual(new Set(januaryPackLessons.map(x=>x.id)));
  for(const item of januaryPackLessons){
   const target=januaryTarget(item.id)!;
   expect(target.state).toBe('proposed_tutor_review');
   expect(target.week).toBeGreaterThanOrEqual(1);
   if(item.area!=='ielts')expect(target.moduleCodes).toEqual([]);
   else expect(target.moduleCodes.length).toBeGreaterThan(0);
  }
  for(const track of ['ACADEMIC','GENERAL']){
   const codes=new Set(januaryTargets.flatMap(t=>t.moduleCodes).filter(c=>c.startsWith('UP-IELTS-'+track+'-')));
   expect([...codes].sort()).toEqual(Array.from({length:8},(_,i)=>'UP-IELTS-'+track+'-W0'+(i+1)));
   for(const code of codes)expect(januaryTargets.filter(t=>t.moduleCodes.includes(code))).toHaveLength(3);
  }
  expect(januaryTarget('jan-ielts-task1-academic')?.moduleCodes).toEqual(['UP-IELTS-ACADEMIC-W04']);
  expect(januaryTarget('jan-ielts-task1-general')?.moduleCodes).toEqual(['UP-IELTS-GENERAL-W04']);
  expect(januaryTarget('unknown')).toBeUndefined();
 });
 it('blocks unreviewed and unsaved pack publication and rejects changed or removed references',()=>{
  const draft=januaryDraft('jan-ielts-task1-academic')!.body;
  const reviewed=draft.replace(lessonPreparationMarker,'');
  expect(januaryReviewProblem(draft,undefined,false)).toBeNull();
  expect(januaryReviewProblem(draft,draft,true)).toMatch(/tutor review/);
  expect(januaryReviewProblem(reviewed,undefined,true)).toMatch(/Save this January lesson as a draft/);
  expect(januaryReviewProblem(reviewed,draft,true)).toMatch(/Save this January lesson as a draft/);
  expect(januaryReviewProblem(reviewed,reviewed,true)).toBeNull();
  expect(januaryReviewProblem('No reference',undefined,false,'jan-ielts-task1-academic')).toMatch(/reference/);
  expect(januaryReviewProblem(reviewed.replace('jan-ielts-task1-academic','jan-ielts-task1-general'),draft,true)).toMatch(/reference/);
  expect(januaryReviewProblem('No reference',draft,false)).toMatch(/reference/);
  expect(januaryReviewProblem(reviewed+'\n'+januaryReference+'jan-ielts-task1-academic',draft,true)).toMatch(/reference/);
  expect(januaryReviewProblem('Ordinary lesson',undefined,true)).toBeNull();
 });
});
