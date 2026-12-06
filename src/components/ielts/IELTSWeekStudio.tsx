import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {lessonTemplates,IELTS_LIVE_RUN_OF_SHOW} from '@/lib/ieltsLessonExperience';
import type {IeltsTrack} from '@/lib/ieltsCurriculum';
import IELTSPracticeSprint from '@/components/ielts/IELTSPracticeSprint';
import IELTSLanguageClinics from '@/components/ielts/IELTSLanguageClinics';
export default function IELTSWeekStudio({week,track,teacher}:{week:number;track:IeltsTrack;teacher:boolean}){
 return <Week key={week+':'+track} week={week} track={track} teacher={teacher}/>;
}
function Week({week,track,teacher}:{week:number;track:IeltsTrack;teacher:boolean}){
 const [selected,setSelected]=useState(0);
 const lessons=lessonTemplates(week,track),lesson=lessons[selected];
 return <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-lesson-journey">
  <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Week {week} · guided cohort</p><h4 id="ielts-lesson-journey" className="mt-1 text-lg font-semibold">Before, during and after each lesson</h4><p className="mt-1 text-sm text-muted-foreground">Three suggested 90-minute lessons. These are teaching templates, not confirmed appointments or separate completion records.</p></div>
  <div role="group" aria-label="Weekly lesson templates" className="grid gap-2 sm:grid-cols-3">{lessons.map((item,index)=><button key={item.title} aria-pressed={selected===index} type="button" onClick={()=>setSelected(index)} className={'min-h-14 min-w-0 rounded-lg border p-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring '+(selected===index?'border-primary bg-primary/5 font-semibold':'hover:bg-secondary/40')}><span className="block text-xs text-muted-foreground">Lesson {index+1}</span>{item.title}</button>)}</div>
  <div className="space-y-3" aria-live="polite"><h5 className="font-semibold">{lesson.title}</h5>
   {[{name:'Prepare before class',detail:lesson.before},{name:'Practise with your tutor',detail:lesson.live},{name:'Consolidate after class',detail:lesson.after}].map((step,index)=><div key={step.name} className="flex gap-3 rounded-lg border p-3"><span className="shrink-0 text-sm font-semibold text-primary">{String(index+1).padStart(2,'0')}</span><div className="min-w-0"><p className="font-medium">{step.name}</p><p className="mt-1 text-sm text-muted-foreground">{step.detail}</p></div></div>)}
  </div>
  {teacher?<details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">Suggested 90-minute teaching plan</summary><dl className="mt-3 divide-y">{IELTS_LIVE_RUN_OF_SHOW.map(step=><div key={step.label} className="flex justify-between gap-3 py-2 text-sm"><dt>{step.label}</dt><dd className="shrink-0 font-medium">{step.minutes} min</dd></div>)}</dl><Button className="mt-3" asChild variant="outline"><Link to="/lecturer/class-scheduler">Open class scheduling</Link></Button></details>:<div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/labs/language">Language lab practice</Link></Button><Button asChild variant="outline"><a href="#ielts-class-agenda">Check my next class</a></Button></div>}
  {!teacher&&<IELTSPracticeSprint key={selected} task={lesson.after}/>}
  <IELTSLanguageClinics week={week}/>
  <p className="text-xs text-muted-foreground">Use the existing weekly assignment and tutor feedback below. Independent exercises are not official test scores; no AI or paid provider call is made by this lesson guide.</p>
 </section>;
}
