import {describe,it,expect} from 'vitest';
import {lessonTemplates,nextIeltsStudyWeek,IELTS_LIVE_RUN_OF_SHOW,readIeltsAgenda,ieltsClassState} from './ieltsLessonExperience';
describe('IELTS lesson experience',()=>{
 it('provides 24 distinct original lesson templates with before, live and after tasks',()=>{
  const lessons=Array.from({length:8},(_,i)=>lessonTemplates(i+1,'academic')).flat();
  expect(lessons).toHaveLength(24);expect(new Set(lessons.map(x=>x.title)).size).toBe(24);
  expect(lessons.every(l=>l.before.length>15&&l.live.length>15&&l.after.length>15)).toBe(true);
  expect(IELTS_LIVE_RUN_OF_SHOW.reduce((sum,x)=>sum+x.minutes,0)).toBe(90);
  expect(lessonTemplates(4,'academic')[0].live).toContain('visual data');
  expect(lessonTemplates(4,'general')[0].live).toContain('original letters');
  expect(()=>lessonTemplates(9,'academic')).toThrow();
 });
 it('uses saved weekly completions, not fabricated mastery',()=>{
  expect(nextIeltsStudyWeek(new Set())).toBe(1);expect(nextIeltsStudyWeek(new Set([1,2,4]))).toBe(3);
  expect(nextIeltsStudyWeek(new Set([1,2,3,4,5,6,7,8]))).toBeNull();
 });
 const row={id:'s',tenant_id:'t',module_id:'m',title:'IELTS Writing',starts_at:'2030-01-01T09:00:00Z',ends_at:'2030-01-01T10:30:00Z',delivery_mode:'hybrid',room_name:'Room 1',status:'scheduled',teams_sync_status:'setup_required'} as const;
 it('rejects foreign, duplicated, malformed and unrelated lesson results',()=>{
  expect(readIeltsAgenda([row],'t')).toEqual([row]);expect(readIeltsAgenda([],'t')).toEqual([]);
  expect(()=>readIeltsAgenda([{...row,tenant_id:'other'}],'t')).toThrow();
  expect(()=>readIeltsAgenda([row,row],'t')).toThrow();
  expect(()=>readIeltsAgenda([{...row,title:'ACCA'}],'t')).toThrow();
  expect(()=>readIeltsAgenda([{...row,teams_sync_status:null}],'t')).toThrow();
  expect(()=>readIeltsAgenda([{...row,ends_at:row.starts_at}],'t')).toThrow();
 });
 it('does not misrepresent a hybrid planning hold as a live Teams meeting',()=>{
  expect(ieltsClassState(row)).toContain('setup pending');
  expect(ieltsClassState({...row,delivery_mode:'in_class'})).toContain('no Teams required');
  expect(ieltsClassState({...row,teams_sync_status:'queued'})).toContain('not confirmed');
 });
});
