import {AccessNotice,useCheckSubjects,LabBanner} from '@/components/labs/SubjectDesk';
import PracticeRound from '@/components/labs/PracticeRound';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bot, Brain, CheckCircle2, Code2, Database, Globe, LineChart, Loader2, ShieldCheck, Terminal } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import {verifiedLabScope,labPrincipalKey,type LabScope} from '@/lib/labs/labScope';
import { TECH_EXERCISES, TECH_TRACKS, exerciseById, type TrackId } from '@/data/labs/techLabCatalogue';
import { callCoach, myAttempts, saveAttempt, useLiveLab, type Attempt } from '@/lib/labs/labApi';
import LiveLabBar from '@/components/labs/interactive/LiveLabBar';
import ExerciseWorkspace, { type CheckedWork } from '@/components/labs/interactive/ExerciseWorkspace';

const TRACK_ICONS: Record<TrackId, typeof Brain> = { ai: Brain, python: Terminal, web: Globe, javascript: Code2, sql: Database, data: LineChart, cyber: ShieldCheck };

export default function TechLabStudio(){
  const {user,loading}=useAuth();
  const scope=verifiedLabScope(user);
  const access=useCheckSubjects();
  if(loading||!scope)return <DashboardLayout title="Tech Lab"><p role="status">{loading?'Checking lab access…':'A verified account and centre assignment are required.'}</p></DashboardLayout>;
  if(!access.allowed.includes('tech'))return <DashboardLayout title="Tech Lab"><AccessNotice status={access.status}/></DashboardLayout>;
  return <TechLabWorkspace key={labPrincipalKey(scope)} scope={scope}/>;
}
function TechLabWorkspace({scope}:{scope:LabScope}){
  const user=scope;
  const [params, setParams] = useSearchParams();
  const [filter,filterBy]=useState('');
  const [level,selectLevel]=useState('');
  const [remaining,showRemaining]=useState(false);
  const exerciseId = params.get('exercise');
  const track = (params.get('track') as TrackId) || 'ai';
  const view = params.get('view');
  const exercise = exerciseById(exerciseId);
  const live = useLiveLab('tech', scope);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [checking,check]=useState(true);
  const [loadError, setLoadError] = useState('');
  const lastRevision = useRef<number | null>(null);
  const loadGeneration=useRef(0);
  const active=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;loadGeneration.current++;};},[]);

  const go = useCallback((next: Record<string, string | null>) => setParams(prev => {
    const p = new URLSearchParams(prev);
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    return p;
  }), [setParams]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    if(!active.current)return;
    const token=++loadGeneration.current;check(true);
    try {
      const rows=await myAttempts(user.id,user.tenantId,'tech');
      if(active.current&&token===loadGeneration.current){setAttempts(rows);setLoadError('');}
    }catch(e){if(active.current&&token===loadGeneration.current){setAttempts([]);setLoadError(e instanceof Error?e.message:'Could not load your progress.');}}
    finally{if(active.current&&token===loadGeneration.current)check(false);}
  },[user.id,user.tenantId]);
  useEffect(() => { void load(); }, [load]);

  // Follow the exercise the teacher pushes to the class.
  useEffect(() => {
    const s = live.session;
    if (!s || s.status !== 'live') {lastRevision.current=null;return;}
    if (lastRevision.current === null) { lastRevision.current = s.activity_revision; if (s.activity_id && !exerciseId) go({ exercise: s.activity_id, view: null }); return; }
    if (s.activity_revision !== lastRevision.current) {
      lastRevision.current = s.activity_revision;
      const target = exerciseById(s.activity_id);
      if (target) { go({ exercise: target.id, track: target.track, view: null }); toast.info(`Your teacher opened “${target.title}”`); }
    }
  }, [live.session, exerciseId, go]);
  useEffect(() => { void live.sendPresence({ activity: exerciseId }); }, [exerciseId, live.sendPresence]); // eslint-disable-line react-hooks/exhaustive-deps

  const passedIds = useMemo(() => new Set(attempts.filter(a => a.passed).map(a => a.activity_id)), [attempts]);
  const best = useCallback((id: string) => Math.max(-1, ...attempts.filter(a => a.activity_id === id).map(a => Number(a.score ?? 0))), [attempts]);

  const onChecked = useCallback(async (work: CheckedWork) => {
    if (!active.current || !user?.id || !user.tenantId || !exercise) return;
    try {
      await saveAttempt({ userId: user.id, tenantId: user.tenantId, sessionId: live.session?.status === 'live' ? live.session.id : null, kind: 'tech', activityId: exercise.id, content: work.content, score: work.score, passed: work.passed, result: work.result });
      if (!active.current)return;
      if (work.passed) void live.sendPresence({ status: 'done' });
      void load();
    } catch (e) { if(active.current)toast.error(e instanceof Error ? e.message : 'Could not save your work.'); }
  }, [user?.id, user?.tenantId, exercise, live, load]);

  const feedback = attempts.filter(a => a.teacher_feedback).slice(0, 5);
  const done = TECH_EXERCISES.filter(e => passedIds.has(e.id)).length;

  return (
    <DashboardLayout title="Tech Lab" subtitle="AI, coding, web, databases, data and cyber security — marked instantly in your browser, in class or at home.">
 <LabBanner kind="tech" teacher={scope.role!=='student'}/>

      <LiveLabBar live={live} label="tech lab" />
      <PracticeRound topic="tech"/>
      <div id="lab-practice" tabIndex={-1} role="region" aria-label="Tech practice" className="scroll-mt-28">
      {checking?<p className="mb-4" role="status">Checking saved work…</p>:loadError&&<div role="alert" className="mb-4 rounded-xl border bg-card p-4">{loadError} <Button variant="outline" onClick={()=>void load()}>Retry progress</Button></div>}
      {exercise ? (
        <>
          <Button variant="ghost" className="mb-3 min-h-11" onClick={() => go({ exercise: null, track: exercise.track })}><ArrowLeft className="mr-2 size-4" />All {TECH_TRACKS.find(t => t.id === exercise.track)?.title} exercises</Button>
          <ExerciseWorkspace key={exercise.id} exercise={exercise} onChecked={onChecked} />
          {!checking&&!loadError&&<AttemptHistory attempts={attempts.filter(a => a.activity_id === exercise.id)} />}
        </>
      ) : view === 'playground' ? (
        <>
          <Button variant="ghost" className="mb-3 min-h-11" onClick={() => go({ view: null })}><ArrowLeft className="mr-2 size-4" />Back to tracks</Button>
          <AiPlayground />
        </>
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Exercises passed</p>{checking||loadError?<p className="text-sm">{checking?'Checking…':'Unavailable'}</p>:<><p className="text-2xl font-bold">{done} <span className="text-base font-normal text-muted-foreground">of {TECH_EXERCISES.length}</span></p><progress aria-label="Exercises passed" className="mt-3 h-2 w-full accent-primary" value={done} max={TECH_EXERCISES.length}/>{attempts.length===200&&<p className="mt-2 text-xs">Based on the latest 200 attempts.</p>}</>}</div>
            <button type="button" onClick={() => go({ view: 'playground' })} className="rounded-xl border bg-card p-4 text-left hover:bg-accent sm:col-span-2">
              <p className="flex items-center gap-2 font-semibold"><Bot className="size-5" />AI playground</p>
              <p className="mt-1 text-sm text-muted-foreground">Compare answers to different prompts. Use fictional examples and leave out personal details, passwords and private work.</p>
            </button>
          </div>

          <nav aria-label="Lab tracks" className="mb-4 flex flex-wrap gap-2 rounded-2xl border bg-muted/40 p-2">
            {TECH_TRACKS.map(t => { const Icon = TRACK_ICONS[t.id]; return (
              <Button key={t.id} variant={t.id === track ? 'default' : 'outline'} aria-pressed={t.id === track} className="min-h-11 h-auto whitespace-normal rounded-xl" onClick={() => { filterBy(""); selectLevel(""); go({ track: t.id }); }}><Icon className="mr-2 size-4" />{t.title}</Button>
            ); })}
          </nav>
          {(() => { const t = TECH_TRACKS.find(x => x.id === track) || TECH_TRACKS[0];
            const trackItems=TECH_EXERCISES.filter(e=>e.track===t.id);
            const choices=trackItems.filter(e=>(!level||e.level===level)&&(!remaining||checking||loadError||!passedIds.has(e.id))&&e.title.toLowerCase().includes(filter.trim().toLowerCase()));
            const retry=attempts.find(a=>!passedIds.has(a.activity_id)&&choices.some(e=>e.id===a.activity_id));
            const next=choices.find(e=>e.id===retry?.activity_id)||choices.find(e=>!passedIds.has(e.id));
            return (
            <section aria-label={t.title}>
              {next&&!checking&&!loadError&&<div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-primary p-5 text-primary-foreground shadow-sm">
              <div className="min-w-0 flex-1 basis-60">
              <p className="text-xs font-medium uppercase tracking-widest">{retry?'Try again':'Next in your selection'} · {next.minutes} min</p>
              <h2 className="my-2 text-xl font-semibold">{next.title}</h2>
              <p className="text-sm">{next.level} · {trackItems.filter(e=>passedIds.has(e.id)).length} of {trackItems.length} passed in this track</p>
              </div>
              <Button className="min-h-12 rounded-xl" variant="secondary" onClick={()=>go({exercise:next.id})}>{retry?'Retry exercise':'Start exercise'}</Button></div>}
              <p className="text-sm text-muted-foreground">{t.summary} <span className="font-medium text-foreground">{t.skills}</span></p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <input className="min-h-11 min-w-0 flex-1 basis-52 rounded-xl border bg-background px-3" type="search" value={filter} placeholder="Find an exercise in this track" aria-label="Find an exercise in this track" onChange={e=>filterBy(e.target.value)}/>
                <select aria-label="Difficulty" className="min-h-11 max-w-full rounded-xl border bg-background px-3" value={level} onChange={e=>selectLevel(e.target.value)}>
                <option value="">All levels</option>{Array.from(new Set(trackItems.map(e=>e.level))).map(l=><option key={l} value={l}>{l}</option>)}</select>
                <Button className="min-h-11" disabled={checking||!!loadError} aria-pressed={remaining&&!checking&&!loadError} variant={remaining?'default':'outline'} onClick={()=>showRemaining(!remaining)}>Still to pass</Button>
                <span className="text-sm" role="status">{choices.length} matches</span>
              </div>
              {!choices.length&&<Button className="mt-3" variant="outline" onClick={()=>{filterBy('');selectLevel('');showRemaining(false)}}>Show all exercises in this track</Button>}
              <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {choices.map(e => { const score = best(e.id); return (
                  <li key={e.id}>
                    <button type="button" onClick={() => go({ exercise: e.id })} className="flex h-full w-full flex-col rounded-xl border bg-card p-4 text-left hover:border-primary">
                      <span className="flex w-full items-start justify-between gap-2"><span className="font-semibold">{e.title}</span>{passedIds.has(e.id) && <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Passed" />}</span>
                      <span className="mt-2 line-clamp-2 text-sm text-muted-foreground">{e.brief}</span>
                      <span className="mt-auto flex flex-wrap gap-2 pt-3"><Badge variant="outline">{e.level} · {e.minutes} min</Badge><Badge variant="outline">{e.runtime === 'prompt' ? 'AI prompt' : e.runtime === 'html' ? 'HTML/CSS' : e.runtime === 'sql' ? 'SQL' : e.runtime === 'python' ? 'Python' : 'JavaScript'}</Badge>{score >= 0 && <Badge variant="secondary">Best {score}%</Badge>}</span>
                    </button>
                  </li>
                ); })}
              </ul>
            </section>
          ); })()}
          {feedback.length > 0 && <section className="mt-6 rounded-xl border bg-card p-4" aria-label="Teacher feedback">
            <h2 className="font-semibold">Latest feedback from your teacher</h2>
            <ul className="mt-2 space-y-2">{feedback.map(a => <li key={a.id} className="rounded-lg bg-secondary/50 p-3 text-sm"><p className="font-medium">{exerciseById(a.activity_id)?.title || a.activity_id}</p><p className="mt-1 whitespace-pre-wrap">{a.teacher_feedback}</p>{exerciseById(a.activity_id)&&<Button variant="outline" className="mt-2 min-h-11" onClick={()=>go({exercise:a.activity_id})}>Revisit exercise</Button>}</li>)}</ul>
          </section>}
          <p className="mt-6 text-xs text-muted-foreground">Code runs in a locked-down sandbox on your device. Python downloads once (about 10 MB), then runs without using data. Your teacher can review work submitted in their live lab. AI hints and marking use Lovable AI and are limited each day.</p>
        </>
      )}
      </div>
    </DashboardLayout>
  );
}

function AttemptHistory({ attempts }: { attempts: Attempt[] }) {
  if (!attempts.length) return null;
  return (
    <section className="mt-6 rounded-xl border bg-card p-4" aria-label="Your attempts">
      <h3 className="font-semibold">Your saved attempts</h3>
      <ul className="mt-2 divide-y">{attempts.slice(0, 8).map(a => <li key={a.id} className="py-2 text-sm">
        <span className="font-medium">{a.passed ? 'Passed' : 'Not yet'} · {Number(a.score ?? 0)}%</span>
        <span className="ml-2 text-muted-foreground">{new Date(a.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone:'Asia/Karachi' })} PKT{a.session_id ? ' · live class' : ''}</span>
        {a.teacher_feedback && <p className="mt-1 rounded bg-secondary/60 p-2"><strong>Teacher:</strong> {a.teacher_feedback}</p>}
      </li>)}</ul>
    </section>
  );
}

function AiPlayground() {
  const [system, setSystem] = useState('You are a friendly tutor for students in Pakistan. Use UK English.');
  const [prompt, setPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <section className="space-y-4" aria-label="AI playground">
      <div className="rounded-xl border bg-card p-4">
        <h2 className="text-xl font-semibold">AI playground</h2>
        <p className="mt-1 text-sm text-muted-foreground">Change the instructions and the prompt to see how an AI model responds. Don’t share personal information.</p>
        <label className="mt-4 block text-sm font-medium">Instructions (how the AI should behave)
          <Textarea className="mt-1" rows={3} maxLength={2000} value={system} onChange={e => setSystem(e.target.value)} />
        </label>
        <label className="mt-3 block text-sm font-medium">Your prompt
          <Textarea className="mt-1" rows={5} maxLength={4000} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="e.g. Explain what a neural network is using a cricket example." />
        </label>
        <Button className="mt-3 min-h-11" disabled={busy || prompt.trim().length < 3} onClick={async () => {
          setBusy(true); setOutput('');
          try { setOutput((await callCoach<{ output: string }>({ action: 'playground', system, prompt })).output); }
          catch (e) { toast.error(e instanceof Error ? e.message : 'The AI is unavailable.'); }
          finally { setBusy(false); }
        }}>{busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Bot className="mr-2 size-4" />}Send to AI</Button>
      </div>
      {output && <div role="status" className="whitespace-pre-wrap rounded-xl border bg-card p-4 text-sm">{output}</div>}
    </section>
  );
}
