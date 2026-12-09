/** Exact STEMCoach Education Bridge v1 local-file contract. Not a signed receipt. */
export const STEMCOACH_SUMMARY_MAX_BYTES=128*1024;
const exact=(value:unknown,keys:readonly string[]):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(value,k));
const integer=(value:unknown,max=Number.MAX_SAFE_INTEGER):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max;
const code=(value:unknown,pattern:RegExp):value is string=>typeof value==='string'&&pattern.test(value);
export type SubjectDigest={curriculum:string;subject:string;topics:number;averageMastery:number;dueTopics:number;attempts:number};
export type LearningDigest={version:'stemcoach.learning-summary.v1';generatedAt:string;topicsReviewed:number;totalAttempts:number;subjects:SubjectDigest[]};
export function readSTEMCoachDigest(value:unknown,now=Date.now()):LearningDigest|null{
 if(!Number.isFinite(now)||!exact(value,['version','generatedAt','topicsReviewed','totalAttempts','subjects'])||value.version!=='stemcoach.learning-summary.v1'||
 typeof value.generatedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.generatedAt)||!Number.isFinite(Date.parse(value.generatedAt))||Date.parse(value.generatedAt)>now+5*60000||
 !integer(value.topicsReviewed,500)||!integer(value.totalAttempts)||!Array.isArray(value.subjects)||value.subjects.length>30)return null;
 const seen=new Set<string>(),subjects:SubjectDigest[]=[];let topics=0,attempts=0;
 for(const item of value.subjects){
  if(!exact(item,['curriculum','subject','topics','averageMastery','dueTopics','attempts'])||
  !code(item.curriculum,/^[a-z0-9_-]{2,80}$/i)||!code(item.subject,/^[a-z0-9-]{1,64}$/)||
  !integer(item.topics,500)||item.topics===0||!integer(item.averageMastery,100)||!integer(item.dueTopics,item.topics)||!integer(item.attempts))return null;
  const key=item.curriculum+':'+item.subject;if(seen.has(key))return null;seen.add(key);
  topics+=item.topics;attempts+=item.attempts;if(!Number.isSafeInteger(attempts)||topics>500)return null;
  subjects.push({curriculum:item.curriculum,subject:item.subject,topics:item.topics,averageMastery:item.averageMastery,dueTopics:item.dueTopics,attempts:item.attempts});
 }
 if(topics!==value.topicsReviewed||attempts!==value.totalAttempts)return null;
 return {version:'stemcoach.learning-summary.v1',generatedAt:value.generatedAt,topicsReviewed:topics,totalAttempts:attempts,subjects};
}
export function revisionSuggestions(digest:LearningDigest){
 return [...digest.subjects].sort((a,b)=>Number(b.dueTopics>0)-Number(a.dueTopics>0)||b.dueTopics-a.dueTopics||a.averageMastery-b.averageMastery||a.subject.localeCompare(b.subject)||a.curriculum.localeCompare(b.curriculum)).slice(0,6);
}
