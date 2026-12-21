import {AccessNotice,useCheckSubjects,LabBanner} from '@/components/labs/SubjectDesk';
import PracticeRound from '@/components/labs/PracticeRound';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Headphones, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import {verifiedLabScope,labPrincipalKey,type LabScope} from '@/lib/labs/labScope';
import { CONVERSATIONS, DRILL_SENTENCES, LAB_LANGUAGES, SPEAKING_PROMPTS, promptById, sentenceById, type LabLanguage } from '@/data/labs/languageLabCatalogue';
import { myAttempts, recordingUrl, useLiveLab, type Attempt } from '@/lib/labs/labApi';
import { speak, speechSupported } from '@/lib/labs/speech';
import LiveLabBar from '@/components/labs/interactive/LiveLabBar';
import AudioReadinessCheck from '@/components/labs/AudioReadinessCheck';
import { ConversationPartner, Dictation, ListenRepeat, SpeakingTask } from '@/components/labs/interactive/LanguageActivities';

const MODES = [
  { id: 'repeat', label: 'Listen & repeat' },
  { id: 'dictation', label: 'Dictation' },
  { id: 'speaking', label: 'Speaking test' },
  { id: 'conversation', label: 'Conversation partner' },
  { id: 'history', label: 'My work & feedback' },
] as const;
type Mode = typeof MODES[number]['id'];

export default function LanguageLabStudio(){
  const {user,loading}=useAuth();
  const scope=verifiedLabScope(user);
  const access=useCheckSubjects();
  if(loading||!scope)return <DashboardLayout title="Language Lab"><p role="status">{loading?'Checking lab access…':'A verified account and centre assignment are required.'}</p></DashboardLayout>;
  if(!access.allowed.includes('language'))return <DashboardLayout title="Language Lab"><AccessNotice status={access.status}/></DashboardLayout>;
  return <LanguageLabWorkspace key={labPrincipalKey(scope)} scope={scope}/>;
}
function LanguageLabWorkspace({scope}:{scope:LabScope}){
  const [params, setParams] = useSearchParams();
  const mode: Mode = MODES.find(m=>m.id===params.get('mode'))?.id || 'repeat';
  const lang: LabLanguage = LAB_LANGUAGES.find(l => l.id === params.get('lang'))?.id || 'en';
  const set = (k: string, v: string) => setParams(prev => { const p = new URLSearchParams(prev); p.set(k, v); return p; });
  const live = useLiveLab('language', scope);

  const sentences = DRILL_SENTENCES.filter(s => s.language === lang);
  const prompts = SPEAKING_PROMPTS.filter(p => p.language === lang);
  const sentenceId=params.get('sentence'),promptId=params.get('prompt'),scenarioId=params.get('scenario');
  const setSentenceId=(id:string)=>set('sentence',id);
  const setPromptId=(id:string)=>set('prompt',id);
  const setScenarioId=(id:string)=>set('scenario',id);
  function retry(next:Record<string,string>){
    setParams(prev=>{const p=new URLSearchParams(prev);Object.entries(next).forEach(([key,value])=>p.set(key,value));return p});
    requestAnimationFrame(()=>document.getElementById('practice-task')?.focus());
  }
  const sentence = sentences.find(s => s.id === sentenceId) || sentences[0];
  const prompt = prompts.find(p => p.id === promptId) || prompts[0];
  const scenario = CONVERSATIONS.find(c => c.id === scenarioId)||CONVERSATIONS[0];
  const index = sentences.findIndex(s => s.id === sentence?.id);

  return (
    <DashboardLayout title="Language Lab" subtitle="Listen, repeat, write and speak with instant feedback — on your own or in a live class led by your teacher.">
 <LabBanner kind="language" teacher={scope.role!=='student'}/>

      <details className="mb-4 rounded-xl border bg-card p-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Check headphones and microphone before practice</summary><AudioReadinessCheck/></details>
      <LiveLabBar live={live} label="language lab" />
      <PracticeRound topic="language"/>
      {live.session?.status === 'live' && <TeacherBroadcast key={live.session.id} live={live} />}

      <div id="lab-practice" tabIndex={-1} className="mb-4 flex scroll-mt-28 flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
        <fieldset className="flex flex-wrap gap-2" aria-label="Language">
          {LAB_LANGUAGES.map(l => <Button key={l.id} variant={l.id === lang ? 'default' : 'outline'} aria-pressed={l.id === lang} className="min-h-11" onClick={() => set('lang', l.id)}>{l.label}</Button>)}
        </fieldset>
        <p className="flex items-center gap-1 text-sm text-muted-foreground"><Headphones className="size-4" />Use headphones in class so you don’t disturb others.</p>
      </div>
      <nav aria-label="Activities" className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border bg-muted/40 p-2 sm:flex sm:flex-wrap">
        {MODES.map(m => <Button key={m.id} variant={m.id === mode ? 'default' : 'outline'} aria-pressed={m.id === mode} className="min-h-12 h-auto flex-1 whitespace-normal rounded-xl px-3 py-2" onClick={() => set('mode', m.id)}>{m.label}</Button>)}
      </nav>

      <section id="practice-task" tabIndex={-1} className="scroll-mt-24 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        {mode!=='history'&&<div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <h2 className="font-semibold">{LAB_LANGUAGES.find(l=>l.id===lang)?.label} · {MODES.find(m=>m.id===mode)?.label}</h2>
        <span className="rounded-full bg-secondary px-3 py-1 text-sm">{mode==='speaking'?prompts.length+' prompts':mode==='conversation'?CONVERSATIONS.length+' scenarios':sentences.length+' sentences'}</span></div>}
        {(mode === 'repeat' || mode === 'dictation') && sentence && <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 text-sm font-medium">Sentence
              <select className="mt-1 block h-11 w-full rounded-lg border bg-background px-3" value={sentence.id} onChange={e => setSentenceId(e.target.value)}>
                {sentences.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {s.topic} · {s.level}{mode === 'repeat' ? ` — ${s.text.slice(0, 40)}${s.text.length > 40 ? '…' : ''}` : ''}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="min-h-11" disabled={index<=0} onClick={()=>setSentenceId(sentences[index-1]?.id)}>Previous sentence</Button>
            <span className="text-sm tabular-nums" aria-live="polite">{index+1} / {sentences.length}</span>
            <Button variant="outline" className="min-h-11" disabled={index >= sentences.length - 1} onClick={() => setSentenceId(sentences[index + 1]?.id)}>Next sentence</Button></div>
          </div>
          {mode === 'repeat' ? <ListenRepeat key={sentence.id} sentence={sentence} /> : <Dictation key={sentence.id} sentence={sentence} />}
        </>}
        {mode === 'speaking' && prompt && <>
          <label className="mb-4 block text-sm font-medium">Speaking task
            <select className="mt-1 block h-11 w-full rounded-lg border bg-background px-3" value={prompt.id} onChange={e => setPromptId(e.target.value)}>
              {prompts.map(p => <option key={p.id} value={p.id}>{p.part} — {p.prompt.slice(0, 60)}{p.prompt.length > 60 ? '…' : ''}</option>)}
            </select>
          </label>
          <SpeakingTask key={prompt.id} prompt={prompt} />
        </>}
        {mode === 'conversation' && <>
          <label className="mb-4 block text-sm font-medium">Role-play
            <select className="mt-1 block h-11 w-full rounded-lg border bg-background px-3" value={scenario.id} onChange={e => setScenarioId(e.target.value)}>
              {CONVERSATIONS.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <ConversationPartner key={lang+scenario.id} scenario={scenario} lang={lang} />
        </>}
        {mode === 'history' && <History retry={retry} userId={scope.id} tenantId={scope.tenantId} />}
      </section>
      <p className="mt-4 text-xs text-muted-foreground">Sentences are read by your device’s voice. Speech checking, speaking feedback and the conversation partner use the configured AI service when authorised and available; usage is limited each day. Your live lab tutor can review recordings submitted in their session.</p>
    </DashboardLayout>
  );
}

function TeacherBroadcast({ live }: { live: ReturnType<typeof useLiveLab> }) {
  const b = live.session?.broadcast || {};
  const [audioOn, setAudioOn] = useState(false);
  const lastPlay = useRef<number | undefined>(undefined);
  const sentence = sentenceById(b.item_id), prompt = promptById(b.item_id);
  const text = sentence?.text || prompt?.prompt;
  const lang = LAB_LANGUAGES.find(l => l.id === (sentence?.language || prompt?.language))?.voice || 'en-GB';
  const play = useCallback(() => { if (text) void speak(text, lang, b.rate || 0.95); }, [text, lang, b.rate]);
  useEffect(() => {
    if (lastPlay.current === undefined) { lastPlay.current = b.play_revision; return; }
    if (b.play_revision !== lastPlay.current) { lastPlay.current = b.play_revision; if (audioOn) play(); else toast.info('Your teacher played audio. Turn on class audio to hear it.'); }
  }, [b.play_revision, audioOn, play]);
  useEffect(() => { void live.sendPresence({ activity: b.item_id ? `${b.mode}:${b.item_id}` : null }); }, [b.item_id, b.mode, live.sendPresence]);
  if (!b.mode || !b.item_id || !text) return <p className="mb-5 rounded-xl border bg-card p-4 text-sm text-muted-foreground" role="status">Connected. Waiting for your teacher to send the first activity…</p>;
  return (
    <section aria-label="Activity from your teacher" className="mb-6 rounded-xl border-2 border-primary/40 bg-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="flex-1 text-xs font-semibold uppercase tracking-wide text-primary">From your teacher · {b.mode === 'repeat' ? 'Listen & repeat' : b.mode === 'dictation' ? 'Dictation' : 'Speaking'}</p>
        {speechSupported() && <Button variant={audioOn ? 'default' : 'outline'} className="min-h-11" aria-pressed={audioOn} onClick={() => { const next = !audioOn; setAudioOn(next); if (next) play(); }}>
          <Volume2 className="mr-2 size-4" />{audioOn ? 'Class audio on' : 'Turn on class audio'}
        </Button>}
      </div>
      {b.mode === 'repeat' && sentence && <ListenRepeat key={`${sentence.id}-${b.revision}`} sentence={sentence} sessionId={live.session!.id} />}
      {b.mode === 'dictation' && sentence && <Dictation key={`${sentence.id}-${b.revision}`} sentence={sentence} sessionId={live.session!.id} />}
      {b.mode === 'speaking' && prompt && <SpeakingTask key={`${prompt.id}-${b.revision}`} prompt={prompt} sessionId={live.session!.id} />}
    </section>
  );
}

function label(activity: string) {
  const [mode, id] = activity.split(':');
  const name = sentenceById(id)?.text || promptById(id)?.prompt || CONVERSATIONS.find(c => c.id === id)?.title || id;
  return `${mode === 'repeat' ? 'Listen & repeat' : mode === 'dictation' ? 'Dictation' : mode === 'speaking' ? 'Speaking' : 'Conversation'} — ${name}`;
}

function retryTarget(a:Attempt):Record<string,string>|null{
  const [mode,id]=a.activity_id.split(':');
  const sentence=sentenceById(id),prompt=promptById(id);
  if((mode==='dictation'||mode==='repeat')&&sentence)return {mode,lang:sentence.language,sentence:sentence.id};
  if(mode==='speaking'&&prompt)return {mode,lang:prompt.language,prompt:prompt.id};
  const language=LAB_LANGUAGES.find(l=>l.id===a.result?.language);
  if(mode==='conversation'&&language&&CONVERSATIONS.some(c=>c.id===id))return {mode,lang:language.id,scenario:id};
  return null;
}

function History({userId,tenantId,retry}:{userId:string;tenantId:string;retry:(next:Record<string,string>)=>void}){
  const [query,search]=useState('');
  const [feedback,onlyFeedback]=useState(false);
  const [rows, setRows] = useState<Attempt[] | null>(null);
  const [error, setError] = useState('');
  const [audio, setAudio] = useState<Record<string, string>>({});
  const [refresh,reload]=useState(0);
  const generation=useRef(0);
  useEffect(()=>{
    const token=++generation.current;
    void myAttempts(userId,tenantId,'language',60).then(result=>{if(generation.current===token)setRows(result);}).catch(()=>{if(generation.current===token)setError('Your saved language work could not be verified.');});
    return()=>{generation.current++;};
  },[userId,tenantId,refresh]);
  if (error) return <p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" onClick={()=>{setError('');reload(v=>v+1)}}>Retry history</Button></p>;
  if (!rows) return <p role="status">Loading your work…</p>;
  if (!rows.length) return <p>No saved language work yet. Try a speaking test or dictation.</p>;
  const results=rows.filter(a=>(!feedback||a.teacher_feedback)&&[label(a.activity_id),a.teacher_feedback,a.content].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <><div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/50 p-3">
    <input aria-label="Search work and feedback" type="search" placeholder="Search work and feedback" value={query} onChange={e=>search(e.target.value)} className="min-h-11 min-w-0 flex-1 basis-52 rounded-xl border bg-background px-3"/>
    <Button className="min-h-11" aria-pressed={feedback} variant={feedback?'default':'outline'} onClick={()=>onlyFeedback(!feedback)}>Teacher feedback ({rows.filter(a=>a.teacher_feedback).length})</Button>
    <span role="status" className="text-sm">{results.length} of {rows.length} recent attempts</span>
  </div>
  {!results.length&&<Button variant="outline" className="mt-3" onClick={()=>{search('');onlyFeedback(false)}}>No matches · Clear filters</Button>}
  <ul className="divide-y">{results.map(a => {const target=retryTarget(a);return <li key={a.id} className="break-words py-3 text-sm">
    <p className="font-medium">{label(a.activity_id)}</p>
    <p className="text-muted-foreground">{a.score !== null ? `${Number(a.score)}% · ` : ''}{new Date(a.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone:'Asia/Karachi' })} PKT{a.session_id ? ' · live class' : ''}</p>
    {a.content && <p className="mt-1 line-clamp-3 whitespace-pre-wrap">{a.content}</p>}
    {a.audio_path && (audio[a.id] ? <audio controls src={audio[a.id]} className="mt-2 max-w-full" aria-label="Your recording" />
      : <Button variant="link" className="h-auto p-0" onClick={async () => { try { const url = await recordingUrl(a.audio_path!); setAudio(m => ({ ...m, [a.id]: url })); } catch { toast.error('Recording unavailable.'); } }}>Play my recording</Button>)}
    {a.teacher_feedback && <p className="mt-2 rounded bg-secondary/60 p-2"><strong>Teacher:</strong> {a.teacher_feedback}</p>}
    {target&&<Button className="mt-3 min-h-11" variant="outline" onClick={()=>retry(target)}>Practise again</Button>}
  </li>})}</ul></>;
}
