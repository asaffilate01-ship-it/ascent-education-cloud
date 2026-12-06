import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
const durations=[2,5,10,20,25,40] as const;
export default function IELTSPracticeSprint({task}:{task:string}){
 const [minutes,setMinutes]=useState(10),[remaining,setRemaining]=useState(600000),[deadline,setDeadline]=useState<number|null>(null);
 const running=deadline!==null;
 useEffect(()=>{
  if(deadline===null)return;
  const tick=()=>{const next=Math.max(0,deadline-Date.now());setRemaining(next);if(next===0)setDeadline(null);};
  tick();const interval=window.setInterval(tick,250);
  return()=>window.clearInterval(interval);
 },[deadline]);
 const seconds=Math.ceil(remaining/1000),clock=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 function reset(){setDeadline(null);setRemaining(minutes*60000);}
 function toggle(){
  if(deadline!==null){setRemaining(Math.max(0,deadline-Date.now()));setDeadline(null);}
  else if(remaining>0)setDeadline(Date.now()+remaining);
 }
 return <section className="rounded-lg border p-3 sm:p-4 space-y-3" aria-labelledby="ielts-practice-sprint"><h5 id="ielts-practice-sprint" className="font-semibold">Focused independent practice</h5><p className="text-sm">{task}</p>
  <div className="flex flex-wrap items-end gap-3"><label className="text-sm font-medium">Practice duration<select className="mt-1 block min-h-11 rounded-lg border bg-background px-3" value={minutes} disabled={running} onChange={e=>{const next=Number(e.target.value);if(durations.includes(next as typeof durations[number])){setMinutes(next);setRemaining(next*60000);}}}>{durations.map(n=><option key={n} value={n}>{n} min</option>)}</select></label><p aria-label="Remaining practice time" className="text-2xl font-semibold tabular-nums" role="timer">{clock}</p></div>
  <div className="flex flex-wrap gap-2"><Button type="button" disabled={remaining===0} onClick={toggle}>{running?'Pause practice':remaining===minutes*60000?'Start practice':'Resume practice'}</Button><Button type="button" variant="outline" onClick={reset}>Reset timer</Button></div>
  {remaining===0&&<p role="status" className="text-sm font-medium">Time finished. Review what you practised and record your reflection in the weekly assignment.</p>}
  <p className="text-xs text-muted-foreground">A local practice timer, not a mock-exam attempt. It does not record audio, save results, call AI, or award attendance. Use the existing Speaking Practice or weekly submission to share work with your tutor.</p>
 </section>;
}
