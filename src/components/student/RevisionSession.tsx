import {useState} from 'react';
import {Link} from 'react-router-dom';
import {continueLessonPath,type ContinueLesson} from '@/lib/learning/continueLearning';
import type {LessonProgress} from '@/lib/structuredLessons';
import {revisionPlan} from '@/lib/revisionPlan';
import {Button} from '@/components/ui/button';

export default function RevisionSession({lessons,progress}:{lessons:ContinueLesson[];progress:LessonProgress[]}){
 const [urdu,setUrdu]=useState(false);
 const [answers,setAnswers]=useState<Record<string,boolean>>({});
 const plan=revisionPlan(lessons,progress,Date.now());
 if(!plan.length)return null;
 const next=plan.find(({lesson})=>answers[lesson.id]===undefined);
 const revisit=plan.filter(({lesson})=>answers[lesson.id]===false);
 const done=plan.filter(({lesson})=>answers[lesson.id]!==undefined).length;
 return <details className="mt-4 rounded-xl border p-3 sm:p-4">
  <summary className="min-h-11 cursor-pointer py-3 font-semibold">Quick revision · {plan.length} {plan.length===1?'lesson':'lessons'} / دہرائی</summary>
  <div className="flex flex-wrap items-center justify-between gap-2">
   <progress className="max-w-full accent-primary" aria-label="Revision progress" value={done} max={plan.length}/>
   <Button variant="outline" className="min-h-11" onClick={()=>setUrdu(!urdu)}>{urdu?'English':'اردو'}</Button>
  </div>
  <div lang={urdu?'ur':'en'} dir={urdu?'rtl':'ltr'} className="space-y-3 py-2 leading-loose">
   <p className="text-sm leading-relaxed text-muted-foreground">{urdu?'مکمل اسباق میں سے پہلے پرانے سبق دہرائیں۔ یہ مشق عارضی ہے اور اس کے نمبر نہیں ہیں۔':'Oldest completed lessons first. Your self-check lasts for this visit and does not affect grades.'}</p>
   <div aria-live="polite" aria-atomic="true">
    {next?<><p className="font-bold">{done+1} / {plan.length} · <bdi>{next.lesson.title}</bdi></p>
    <p>{urdu?'کتاب بند کر کے ایک اہم خیال بیان کریں، ایک مثال دیں اور پھر سبق سے تصدیق کریں۔':'Explain one key idea from memory and give an example. Check your explanation against the lesson.'}</p></>:<p>{urdu?'دہرائی مکمل ہوئی۔':'Revision round complete.'}</p>}
   </div>
   {next?<div className="flex flex-wrap gap-2">
    <Button className="min-h-11" onClick={()=>setAnswers({...answers,[next.lesson.id]:true})}>{urdu?'یاد ہے':'I remember'}</Button>
    <Button className="min-h-11" variant="outline" onClick={()=>setAnswers({...answers,[next.lesson.id]:false})}>{urdu?'دوبارہ پڑھیں':'Review again'}</Button>
    <Link className="inline-flex min-h-11 items-center underline" to={continueLessonPath(next.lesson)}>{urdu?'سبق کھولیں':'Check lesson'}</Link>
   </div>:<Button className="min-h-11" onClick={()=>setAnswers({})}>{urdu?'دوبارہ شروع کریں':'Start again'}</Button>}
   {revisit.length>0&&<div className="border-t pt-3"><h4 className="font-semibold">{urdu?'دوبارہ پڑھنے کے اسباق':'Your review list'}</h4>
    {revisit.map(({lesson})=><Link key={lesson.id} className="flex min-h-11 items-center underline" to={continueLessonPath(lesson)}><bdi>{lesson.title}</bdi></Link>)}</div>}
  </div>
 </details>;
}
