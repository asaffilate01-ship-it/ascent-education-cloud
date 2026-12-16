import {describe,it,expect,vi} from 'vitest';
import {readCompleteLearningRows,verifyCurrentModuleLessons,verifyCurrentModuleProgress,currentPendingProgress} from '@/lib/learning/verifiedModuleLessonSnapshot';
import type {Lesson} from '@/lib/structuredLessons';
const account={id:'student',tenantId:'centre'};
const lesson:Lesson={id:'l1',module_id:'m',tenant_id:'centre',title:'A lesson',body:'Original instructions for a practice activity.',position:1,status:'published',revision:2,video_url:null,resource_url:null,transcript:''};
const progress={student_id:'student',lesson_id:'l1',revision:2,position_seconds:10,completed:false,updated_at:'2026-12-14T10:00:00Z'};
describe('verified online lesson snapshots before offline reconciliation',()=>{
 it('reads every stable page before returning, preserving later lesson references',async()=>{
  const rows=Array.from({length:501},(_,i)=>({...lesson,id:'lesson-'+i,position:i+1}));
  const page=vi.fn(async(a:number,b:number)=>({data:rows.slice(a,b+1),error:null}));
  const result=await readCompleteLearningRows<Lesson>(page,()=>true);
  expect(page.mock.calls).toEqual([[0,249],[250,499],[500,749]]);
  expect(verifyCurrentModuleLessons(account,'m',result)).toHaveLength(501);
  expect(result.at(-1)?.id).toBe('lesson-500');
 });
 it('rejects failed later pages, oversized pages and superseded reads instead of returning a partial snapshot',async()=>{
  const page=vi.fn().mockResolvedValueOnce({data:Array(250).fill(lesson),error:null}).mockResolvedValueOnce({data:null,error:{message:'Unavailable'}});
  await expect(readCompleteLearningRows(page,()=>true)).rejects.toThrow(/fully verified/);
  await expect(readCompleteLearningRows(async()=>({data:Array(251).fill(lesson),error:null}),()=>true)).rejects.toThrow();
  let active=true;await expect(readCompleteLearningRows(async()=>{active=false;return {data:[lesson],error:null};},()=>active)).rejects.toThrow();
 });
 it('distinguishes empty verified access from foreign, duplicate, draft and malformed module records',()=>{
  expect(verifyCurrentModuleLessons(account,'m',[])).toEqual([]);
  for(const row of [{...lesson,tenant_id:'other'},{...lesson,module_id:'other'},{...lesson,status:'draft'},{...lesson,revision:0},{...lesson,position:0}])expect(()=>verifyCurrentModuleLessons(account,'m',[row])).toThrow();
  expect(()=>verifyCurrentModuleLessons(account,'m',[lesson,lesson])).toThrow();
 });
 it('checks ownership and revision before accepting progress and never replays stale pending revisions',()=>{
  expect(verifyCurrentModuleProgress(account,'m',[lesson],[progress])[0]).not.toHaveProperty('student_id');
  for(const row of [{...progress,student_id:'other'},{...progress,lesson_id:'foreign'},{...progress,revision:3},{...progress,updated_at:'invalid'}])expect(()=>verifyCurrentModuleProgress(account,'m',[lesson],[row])).toThrow();
  const current={...progress,mutation:'keep'},old={...progress,revision:1,mutation:'old'},foreign={...progress,lesson_id:'foreign',mutation:'foreign'};
  expect(currentPendingProgress([lesson],[old,foreign,current])).toEqual([current]);
 });
});
