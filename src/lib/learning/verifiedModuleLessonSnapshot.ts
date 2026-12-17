import type {Lesson,LessonProgress} from '@/lib/structuredLessons';
import {verifyContinueLearningSnapshot} from './verifiedContinueLearning';
import type {LearningAccount} from './offlineLessons';

const PAGE=250,MAX=10000;
type PageResult={data:unknown;error:unknown};
export async function readCompleteLearningRows<T>(page:(from:number,to:number)=>PromiseLike<PageResult>,current:()=>boolean):Promise<T[]>{
 const rows:T[]=[];
 for(let offset=0;offset<=MAX;offset+=PAGE){
  if(!current())throw Error('Learning read superseded');
  const r=await page(offset,offset+PAGE-1);
  if(!current()||r.error||!Array.isArray(r.data)||r.data.length>PAGE||rows.length+r.data.length>MAX)throw Error('Learning records could not be fully verified. Retry before syncing.');
  rows.push(...r.data as T[]);
  if(r.data.length<PAGE)return rows;
 }
 throw Error('Learning snapshot exceeds the supported limit');
}
/** The caller must first use a fresh authenticated RLS query. Reject the entire
 * response when an inconsistent module, centre, state or revision is returned.
 * An empty verified response is distinct from an incomplete/failed read. */
export function verifyCurrentModuleLessons(account:LearningAccount,module:string,rows:unknown):Lesson[]{
 verifyContinueLearningSnapshot(rows,[],{studentId:account.id,tenantId:account.tenantId,moduleIds:[module]});
 return [...rows as Lesson[]].sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
}
export function verifyCurrentModuleProgress(account:LearningAccount,module:string,lessons:Lesson[],rows:unknown):LessonProgress[]{
 return verifyContinueLearningSnapshot(lessons,rows,{studentId:account.id,tenantId:account.tenantId,moduleIds:[module]}).progress;
}
export function currentPendingProgress<T extends LessonProgress>(lessons:readonly Lesson[],pending:readonly T[]):T[]{
 const current=new Map(lessons.map(l=>[l.id,l.revision]));
 return pending.filter(p=>current.get(p.lesson_id)===p.revision);
}
