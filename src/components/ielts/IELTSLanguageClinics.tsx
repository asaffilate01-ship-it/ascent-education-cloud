import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {grammarDrills,grammarResult,pronunciationDrills,localEnglishVoices} from '@/lib/ieltsLanguageClinics';
export default function IELTSLanguageClinics({week}:{week:number}){
 const [mode,setMode]=useState<'grammar'|'pronunciation'>(week===6?'pronunciation':'grammar');
 const [g,setG]=useState(0),[p,setP]=useState(0),[answers,setAnswers]=useState<Record<string,string>>({}),[reviewed,setReviewed]=useState<Record<string,boolean>>({});
 const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]),[playing,setPlaying]=useState(false),[notice,setNotice]=useState('');
 const utterance=useRef<SpeechSynthesisUtterance|null>(null);
 const grammar=grammarDrills[g],pronunciation=pronunciationDrills[p],result=grammarResult(answers);
 useEffect(()=>{
  if(typeof window.speechSynthesis==='undefined')return;
  const synth=window.speechSynthesis;
  function load(){setVoices(synth.getVoices().filter(v=>localEnglishVoices([v]).length>0));}
  load();synth.addEventListener('voiceschanged',load);
  return()=>{synth.removeEventListener('voiceschanged',load);if(utterance.current){utterance.current.onend=null;utterance.current.onerror=null;synth.cancel();utterance.current=null;}};
 },[]);
 function stop(){
  if(utterance.current){utterance.current.onend=null;utterance.current.onerror=null;window.speechSynthesis.cancel();utterance.current=null;}
  setPlaying(false);
 }
 function play(){
  stop();setNotice('');
  if(!voices.length||typeof SpeechSynthesisUtterance==='undefined'){setNotice('No on-device English voice is available. Read the text aloud or ask your tutor for a model.');return;}
  const u=new SpeechSynthesisUtterance(pronunciation.text);u.voice=voices[0];u.lang=voices[0].lang;u.rate=0.85;utterance.current=u;setPlaying(true);
  const clear=()=>{if(utterance.current===u){utterance.current=null;setPlaying(false);}};
  u.onend=clear;u.onerror=()=>{clear();setNotice('Local playback unavailable. Read the text aloud or ask your tutor for a model.');};
  try{window.speechSynthesis.speak(u);}catch{clear();setNotice('Local playback unavailable.');}
 }
 function selectMode(next:'grammar'|'pronunciation'){stop();setNotice('');setMode(next);}
 return <details className="rounded-lg border p-3 sm:p-4 space-y-3" onToggle={e=>{if(!e.currentTarget.open&&playing)stop();}}>
  <summary className="cursor-pointer font-semibold">Grammar and pronunciation clinics</summary>
  <p className="text-sm text-muted-foreground">Short independent activities to strengthen English between IELTS lessons. These original drills use no paid AI or provider calls and do not estimate an IELTS band.</p>
  <div role="group" aria-label="Practice clinic" className="flex flex-wrap gap-2"><Button variant={mode==='grammar'?'default':'outline'} aria-pressed={mode==='grammar'} type="button" onClick={()=>selectMode('grammar')}>Grammar</Button><Button variant={mode==='pronunciation'?'default':'outline'} aria-pressed={mode==='pronunciation'} type="button" onClick={()=>selectMode('pronunciation')}>Pronunciation</Button></div>
  {mode==='grammar'?<div className="rounded-lg border p-3 space-y-3">
   <label className="block text-sm font-medium">Grammar activity<select value={g} onChange={e=>setG(Number(e.target.value))} className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2">{grammarDrills.map((q,i)=><option value={i} key={q.id}>{i+1}. {q.focus}</option>)}</select></label>
   <fieldset className="space-y-1"><legend className="font-medium text-sm mb-2">{grammar.prompt}</legend>{grammar.options.map(option=><label className="flex min-h-11 items-center gap-2 text-sm" key={option}><input type="radio" name="ielts-grammar-answer" checked={answers[grammar.id]===option} onChange={()=>setAnswers(a=>({...a,[grammar.id]:option}))}/>{option}</label>)}</fieldset>
   {answers[grammar.id]&&<div role="status" className="rounded-lg bg-secondary/40 p-3 text-sm"><p className="font-semibold">{answers[grammar.id]===grammar.correct?'Correct':'Review this answer'}</p><p className="mt-1">{grammar.explanation}</p></div>}
   <p className="text-sm">Current practice: {result.correct} correct · {result.attempted} attempted of {result.total} original questions.</p>
   <div className="flex gap-2 flex-wrap"><Button type="button" variant="outline" disabled={g===0} onClick={()=>setG(n=>n-1)}>Previous</Button><Button type="button" disabled={g===grammarDrills.length-1} onClick={()=>setG(n=>n+1)}>Next</Button><Button type="button" variant="outline" onClick={()=>{setAnswers({});setG(0);}}>Reset practice</Button></div>
  </div>:<div className="rounded-lg border p-3 space-y-3">
   <label className="block text-sm font-medium">Pronunciation activity<select value={p} onChange={e=>{stop();setNotice('');setP(Number(e.target.value));}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2">{pronunciationDrills.map((q,i)=><option key={q.id} value={i}>{q.focus}</option>)}</select></label>
   <p className="font-medium text-base">{pronunciation.text}</p><p className="text-sm text-muted-foreground">{pronunciation.instruction}</p>
   <div className="flex gap-2 flex-wrap"><Button type="button" variant="outline" disabled={!voices.length||playing} onClick={play}>Listen using device voice</Button>{playing&&<Button type="button" variant="outline" onClick={stop}>Stop playback</Button>}</div>
   {!voices.length&&<p className="text-xs text-muted-foreground">An on-device English voice is not available. No network voice will be used; practise the text aloud instead.</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
   <fieldset className="space-y-1"><legend className="font-medium text-sm">My practice checklist</legend>{pronunciation.review.map((label,i)=><label className="flex min-h-11 items-center gap-2 text-sm" key={label}><input type="checkbox" checked={!!reviewed[pronunciation.id+':'+i]} onChange={e=>setReviewed(a=>({...a,[pronunciation.id+':'+i]:e.target.checked}))}/>{label}</label>)}</fieldset>
   <p className="text-xs text-muted-foreground">This is self-review only. It does not access your microphone, upload audio, analyse your accent or assess pronunciation. Use the existing consented Speaking Practice tool or a tutor for observed feedback.</p>
  </div>}
  <p className="text-xs text-muted-foreground">Practice results remain in this open page. You may reflect on what you learnt in the existing weekly submission; no completion, attendance or certificate is automatically awarded.</p>
 </details>;
}
