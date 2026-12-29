import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PersonalBooks from '@/components/tuition/PersonalBooks';
import classes from '@/lib/ieltsClasses.json';
import type { IeltsSkill, IeltsTrack } from '@/lib/ieltsCurriculum';

type Props = {
  track: IeltsTrack;
  role?: string | null;
  teacher: boolean;
  onSubmit: (week: number, skill: IeltsSkill, text: string) => Promise<void>;
};

const control = 'inline-flex min-h-11 items-center rounded-xl border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50';

function ListeningPlayer({script}:{script:string}) {
  const lines = script.split(/ \/ |(?<=[.!?])\s+/);
  const [line, setLine] = useState(0);
  const [rate, speed] = useState(1);
  const [running, play] = useState(false);
  const [failed, fail] = useState(false);
  const generation = useRef(0);
  const owned = useRef(false);
  useEffect(()=>()=> {
    generation.current++;
    if(owned.current) window.speechSynthesis?.cancel();
  },[]);
  function stop(){
    generation.current++;
    if(owned.current) window.speechSynthesis?.cancel();
    owned.current=false;
    play(false);
  }
  function start(n:number){
    stop();
    const token=generation.current;
    if(!window.speechSynthesis || !window.SpeechSynthesisUtterance){fail(true);return;}
    function next(i:number){
      if(token!==generation.current)return;
      if(i>=lines.length){stop();setLine(0);return;}
      setLine(i);
      const voice=new SpeechSynthesisUtterance(lines[i]);
      voice.lang='en-GB';
      voice.rate=rate;
      voice.onend=()=>next(i+1);
      voice.onerror=()=>{if(token===generation.current){stop();fail(true);}};
      owned.current=true;
      window.speechSynthesis.speak(voice);
    }
    fail(false);play(true);next(n);
  }
  return <div className="flex flex-wrap items-center gap-2">
    <span>Device voice · sentence {line+1} of {lines.length}</span>
    <button type="button" className={control} onClick={()=>running?stop():start(line)}>{running?'Pause':'Play from sentence'}</button>
    <button type="button" className={control} onClick={()=>start(Math.max(0,line-1))}>Previous sentence</button>
    <button type="button" className={control} onClick={()=>start(0)}>Replay</button>
    <select className={control} aria-label="Playback speed" value={rate} disabled={running} onChange={e=>speed(Number(e.target.value))}>
      {[0.75,1,1.25].map(n=><option value={n} key={n}>{n}×</option>)}
    </select>
    {failed&&<p role="alert">Voice unavailable. Ask a partner to read the transcript aloud.</p>}
  </div>;
}

export default function IELTSClassroom({track,role,teacher,onSubmit}: Props) {
  const [stream,choose] = useState(track);
  const [index,select] = useState(0);
  const [notes,edit] = useState<Record<number,string>>({});
  const [notice,tell] = useState('');
  const [pending,wait] = useState(false);
  const locked = useRef(false);
  const route = teacher ? stream : track;
  const lessons = classes.filter(row=>row.r !== (route==='academic'?'G':'A'));
  const lesson = lessons[index];
  const number = index+1;
  const week = Math.floor(index/3)+1;
  const skill = lesson.skill.toLowerCase() as IeltsSkill;
  const speaking = skill==='speaking';
  const prompt = 'en-ielts-class-'+number;
  const activity = speaking ? 'speaking&prompt='+prompt :
    skill==='listening' ? 'dictation&sentence='+prompt : 'conversation';
  const response = notes[index] || '';
  const [shown,reveal] = useState(false);
  function reset() {tell('');reveal(false);}
  async function submit() {
    if(teacher||locked.current||response.trim().length<10)return;
    locked.current=true;wait(true);tell('');
    try {
      await onSubmit(week,skill,'[IELTS 36 / '+route+' / class '+number+' / '+lesson.title+']\n'+response.trim());
      edit(old=>({...old,[index]:''}));tell('Submission confirmed. Check your feedback history after tutor review.');
    } catch {tell('Save unconfirmed. Your response is still here. Check recent submissions before retrying.');}
    finally {locked.current=false;wait(false);}
  }
  return <section className="surface-card min-w-0 space-y-4 p-4 sm:p-6" aria-label="36-hour IELTS classroom">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-xl font-bold">Classroom · 24 lessons</h3>
      {teacher ? <select aria-label="Teaching route" className={control} value={route} onChange={e=>{choose(e.target.value as IeltsTrack);reset();}}>
        <option value="academic">Academic</option><option value="general">General Training</option>
      </select> : <span>{route==='academic'?'Academic':'General Training'}</span>}
    </header>
    <p className="text-sm text-muted-foreground">Three 90-minute classes per week. The weekly self-study tasks below are additional practice.</p>
    <select className={control+' w-full min-w-0'} aria-label="Class" disabled={pending} value={index} onChange={e=>{select(Number(e.target.value));reset();}}>
      {lessons.map((row,i)=><option key={i} value={i}>{i+1} · {row.title}</option>)}
    </select>
    <div className="space-y-3 rounded-xl bg-secondary/60 p-4">
      <p className="text-sm font-semibold">Week {week} · {lesson.skill} · 90 minutes</p>
      <h4 className="text-lg font-bold">{lesson.title}</h4><p>{lesson.goal}</p>
      {skill==='listening' && <ListeningPlayer key={'audio-'+route+number} script={lesson.src}/>}
      {skill==='listening' && <button type="button" className={control} onClick={()=>reveal(!shown)}>{shown?'Hide transcript':'Show transcript after listening'}</button>}
      {(skill!=='listening'||shown)&&<blockquote className="border-l-2 border-primary pl-3">{lesson.src}</blockquote>}
      <p>{lesson.lab}</p>
      <details key={route+number}><summary className="cursor-pointer font-semibold">Teaching explanation and extension</summary><p>{lesson.ex}</p><p>{lesson.case}</p></details>
      <strong className="block">Assignment</strong><p>{lesson.hw}</p>
    </div>
    <div className="flex flex-wrap gap-2">
      <Link className={control} to="/live-classroom" target="_blank" rel="noopener">Live classroom</Link>
      {teacher ? <Link className={control} to={'/labs/teach?subject=language'+(speaking||skill==='listening'?'&ielts='+number:'')} target="_blank" rel="noopener">Teach a live lab</Link> :
       <><Link className={control} to={'/labs/language?lang=en&mode='+activity} target="_blank" rel="noopener">{speaking?'Speaking practice':skill==='listening'?'Related dictation':'Conversation practice'}</Link>
       <Link className={control} to="/labs/language?lang=en&mode=history" target="_blank" rel="noopener">Lab recordings and feedback</Link></>}
    </div>
    {teacher && <p className="text-sm">For Listening or Speaking, check the preselected activity for class {number} before sending it. Use Practice review for submissions. Keep individual work off the shared screen.</p>}
    {role==='student'||role==='lecturer'?<PersonalBooks role={role} lessonTitle={"IELTS "+route+" class "+number}/>:null}
    {!teacher&&<div className="space-y-2">
      <label className="block font-semibold">Class {number} response
        <textarea className="mt-2 w-full rounded-xl border bg-background p-3 font-normal" rows={5} maxLength={14000} disabled={pending}
          value={response} onChange={e=>{edit({...notes,[index]:e.target.value});tell('');}} />
      </label>
      <p className="text-sm text-muted-foreground">Only this response goes to tutors. Save longer drafts in your private notebook before leaving this workspace.</p>
      <button type="button" className={control} disabled={pending||response.trim().length<10} onClick={()=>void submit()}>{pending?'Sending…':'Submit class response'}</button>
      <p role="status">{notice}</p>
    </div>}
  </section>;
}
