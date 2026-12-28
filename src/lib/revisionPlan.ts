import type {ContinueLesson} from './learning/continueLearning';
import type {LessonProgress} from './structuredLessons';
import {parseZonedAcademicTimestamp} from './academicTime';

// Input has already passed verifyContinueLearningSnapshot. No course body,
// private answer or grade is cached. Recalculate when synced progress changes.
export function revisionPlan(lessons:ContinueLesson[],progress:LessonProgress[],now:number){
 const saved=new Map(progress.map(p=>[p.lesson_id+':'+p.revision,p]));
 const items=lessons.flatMap(lesson=>{
  const record=saved.get(lesson.id+':'+lesson.revision);
  if(lesson.status!=='published'||!record?.completed)return [];
  const at=parseZonedAcademicTimestamp(record.updated_at);
  if(at===null||at>now||!Number.isFinite(now))return [];
  return [{lesson,days:Math.floor((now-at)/86400000)}];
 });
 return items.sort((a,b)=>b.days-a.days||a.lesson.id.localeCompare(b.lesson.id)).slice(0,5);
}
