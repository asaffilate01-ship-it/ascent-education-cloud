import type {PracticeScenario} from './januaryScenarios';
type Decision=readonly [question:string,correct:string,incorrect:string,explanation:string];
export type ScenarioDraft=readonly [lessonId:string,title:string,objective:string,context:string,remedy:string,reflection:string,start:Decision,support:Decision,challenge:Decision];
// A bounded, original formative decision path. Correct answers are alternated
// between positions; every incorrect answer receives specific instructional feedback.
export function buildScenarioDrafts(drafts:readonly ScenarioDraft[]):PracticeScenario[]{
 return drafts.map(([lessonId,title,objective,context,remedy,reflection,start,support,challenge],i)=>{
  const choices=(d:Decision,success:'challenge'|'complete',failure:'support'|'review',reverse:boolean)=>{
   const correct={text:d[1],feedback:d[3],next:success},wrong={text:d[2],feedback:d[3],next:failure};
   return reverse?[wrong,correct]:[correct,wrong];
  };
  return {lessonId,title,objective,context,remedy,reflection,steps:[
   {id:'start',prompt:start[0],choices:choices(start,'challenge','support',i%2===1)},
   {id:'support',prompt:support[0],choices:choices(support,'challenge','review',i%2===0)},
   {id:'challenge',prompt:challenge[0],choices:choices(challenge,'complete','review',i%2===1)}
  ]};
 });
}
