import {describe,it,expect} from 'vitest';
import {readSTEMCoachDigest,revisionSuggestions} from '@/lib/stemcoachDigest';
const now=Date.parse('2026-12-09T06:00:00Z');
const good=()=>({version:'stemcoach.learning-summary.v1',generatedAt:'2026-12-09T05:00:00.000Z',topicsReviewed:5,totalAttempts:14,subjects:[{curriculum:'pakistan-matric',subject:'maths',topics:2,averageMastery:42,dueTopics:0,attempts:6},{curriculum:'pakistan-matric',subject:'physics',topics:3,averageMastery:70,dueTopics:2,attempts:8}]});
describe('STEMCoach local summary',()=>{
 it('reads the actual versioned aggregate export and prioritises due topics',()=>{
 const report=readSTEMCoachDigest(good(),now)!;expect(report.topicsReviewed).toBe(5);expect(revisionSuggestions(report)[0].subject).toBe('physics');
 });
 it('rejects injected identifiers, malformed scores, inconsistent totals and future files',()=>{
 const x=good();
 for(const invalid of [{...x,userId:'private'},{...x,topicsReviewed:6},{...x,totalAttempts:15},{...x,generatedAt:'2026-12-10T06:00:00.000Z'},{...x,subjects:[{...x.subjects[0],averageMastery:101},x.subjects[1]]},{...x,subjects:[{...x.subjects[0],answers:['private']},x.subjects[1]]},{...x,subjects:[{...x.subjects[0],dueTopics:3},x.subjects[1]]}])expect(readSTEMCoachDigest(invalid,now)).toBeNull();
 });
 it('rejects duplicated subject groups and supports empty valid exports',()=>{
 const x=good();expect(readSTEMCoachDigest({...x,subjects:[x.subjects[0],x.subjects[0]],topicsReviewed:4,totalAttempts:12},now)).toBeNull();
 expect(readSTEMCoachDigest({...x,subjects:[],topicsReviewed:0,totalAttempts:0},now)?.subjects).toEqual([]);
 });
});
