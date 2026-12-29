import {useCheckSubjects,SubjectCards,AccessNotice,LabBanner} from '@/components/labs/SubjectDesk';
import LabRoster from '@/components/labs/LabRoster';
import LabPlanner from '@/components/labs/interactive/LabPlanner';
import {useSearchParams} from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';
import {db} from '@/lib/db';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Hand, Lock, MonitorSmartphone, Play, Radio, Send, Square, Unlock } from 'lucide-react';
import ClassroomScreenView from '@/components/labs/interactive/ClassroomScreenView';
import { toast } from 'sonner';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { TECH_EXERCISES, TECH_TRACKS, exerciseById } from '@/data/labs/techLabCatalogue';
import { LAB_LANGUAGES, DRILL_SENTENCES, SPEAKING_PROMPTS, promptById, sentenceById } from '@/data/labs/languageLabCatalogue';
import { recordingUrl, type Attempt, type Broadcast, type LabKind, type LiveSession, type Participant } from '@/lib/labs/labApi';
import type { Json } from '@/integrations/supabase/types';

const SESSION_COLUMNS = 'id,tenant_id,kind,title,join_code,status,activity_id,activity_revision,broadcast,locked,created_at,created_by';
const studentPath = (kind: LabKind) => (kind === 'tech' ? '/labs/tech' : '/labs/language');
const online = (iso: string) => Date.now() - Date.parse(iso) < 45000;
const activityName = (id: string | null) => {
  if (!id) return '—';
  const [mode, item] = id.includes(':') ? id.split(':') : ['', id];
  return exerciseById(id)?.title || sentenceById(item)?.text || promptById(item)?.prompt?.slice(0, 60) || (mode ? `${mode}: ${item}` : id);
};

export default function LabTeachingConsole() {
  const { sessionId } = useParams();
  const access=useCheckSubjects(); const [params]=useSearchParams();const selected=params.get('subject');
  const {user}=useAuth();
  if(!user?.id||!user.tenantId||!activeRoleVerified(user)||!['lecturer','programme_leader','centre_director','superadmin'].includes(user.role))return <DashboardLayout title="Live labs"><p role="alert">Verified teaching role and centre required.</p></DashboardLayout>;
  if (!access.allowed.length||(!sessionId&&selected!==null&&!access.allowed.some(k=>k===selected)))return <DashboardLayout title="Teaching labs"><AccessNotice status={access.status}/></DashboardLayout>;
  const key=JSON.stringify([user.id,user.tenantId,user.role,user.roles,sessionId,selected,params.get("ielts"),access.allowed]);
  return sessionId ? <SessionMonitor allowed={access.allowed} member={user.id} key={key} sessionId={sessionId} tenant={user.tenantId} /> : <SessionList member={user.id} allowed={access.allowed} initial={access.allowed.find(k=>k===selected)??(access.allowed.length===1?access.allowed[0]:null)} key={key} tenant={user.tenantId} />;
}

function useLessonPreset() {
  const [params] = useSearchParams();
  const number = params.get('ielts');
  if (params.get('subject') !== 'language' || !number || !/^([1-9]|1[0-9]|2[0-4])$/.test(number)) return null;
  const id = 'en-ielts-class-' + number;
  const mode = promptById(id)?.language === 'en' ? 'speaking' as const :
    sentenceById(id)?.language === 'en' ? 'dictation' as const : null;
  return mode ? { number, id, mode, suffix: '?subject=language&ielts=' + number } : null;
}

function SessionList({tenant,initial,allowed,member}:{tenant:string;initial:LabKind|null;allowed:LabKind[];member:string}) {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<LiveSession[] | null>(null);
  const [error, setError] = useState('');
  const kind=initial;
  const preset = useLessonPreset();
  const [title, setTitle] = useState(preset ? 'IELTS class ' + preset.number + ' · ' + preset.mode : '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if(!kind)return;let active=true;
    void (async()=>{try{
      const {data,error:e}=await supabase.from('interactive_lab_sessions').select(SESSION_COLUMNS).eq('tenant_id',tenant).eq('created_by',member).eq('kind',kind).order('created_at',{ascending:false}).limit(30);
      if(e||!Array.isArray(data)||data.some(row=>row.tenant_id!==tenant))throw Error();
      if(active)setSessions(data as unknown as LiveSession[]);
    }catch{if(active)setError('Lab sessions could not be verified.');}})();
    return()=>{active=false;};
  }, [tenant,member,kind]);
  const open = async () => {
    if (!kind || title.trim().length < 3 || busy) return;
    setBusy(true);
    const { data, error: e } = await supabase.rpc('open_interactive_lab', { p_kind: kind, p_title: title.trim() });
    setBusy(false);
    if (e || !data || data.tenant_id!==tenant || data.kind!==kind || typeof data.id!=='string') { toast.error('Lab creation could not be confirmed. Refresh before retrying.'); return; }
    navigate(`/labs/teach/${data.id}${preset?.suffix ?? ''}`);
  };
  if(!kind)return <DashboardLayout title="Choose a teaching lab" subtitle="Select the class you are teaching today."><SubjectCards role="lecturer"/></DashboardLayout>;
  const liveRows = sessions?.filter(s => s.status === 'live') || [];
  const past = sessions?.filter(s => s.status === 'ended').slice(0, 10) || [];
  return (
    <DashboardLayout title={kind==="language"?"Teach · Language Lab":"Teach · Tech Lab"} subtitle="Run a session for assigned learners in the classroom and online."
      actions={<Button asChild variant="outline" className="min-h-11"><Link to="/classroom-screen"><MonitorSmartphone className="mr-2 size-4" />Classroom screen setup</Link></Button>}>
      <LabBanner kind={kind} teacher consoleView/>
      <section className="mb-6 rounded-xl border bg-card p-4 sm:p-5" aria-label="Open a new session">
        <h2 className="font-semibold">Open a new session</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); void open(); }}>
          <fieldset className="flex gap-2" aria-label="Lab type">
            {allowed.map(k => <Button key={k} type="button" variant={kind === k ? 'default' : 'outline'} aria-pressed={kind === k} className="min-h-11" onClick={() => navigate('/labs/teach?subject='+k)}>{k === 'tech' ? 'Tech lab' : 'Language lab'}</Button>)}
          </fieldset>
          <label className="min-w-0 flex-1 basis-64 text-sm font-medium">Session title
            <Input className="mt-1 h-11" maxLength={140} value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'tech' ? 'e.g. L4 Computing — Python loops' : 'e.g. IELTS group B — speaking Part 2'} />
          </label>
          <Button type="submit" className="min-h-11" disabled={busy || title.trim().length < 3}><Radio className="mr-2 size-4" />{busy ? 'Opening…' : 'Open session'}</Button>
        </form>
        <LabPlanner key={kind} kind={kind} apply={setTitle}/>
      </section>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!sessions && !error && <p role="status">Loading sessions…</p>}
      {sessions && <>
        <h2 className="mb-2 font-semibold">Live now</h2>
        {liveRows.length ? <ul className="mb-6 grid gap-3 md:grid-cols-2">{liveRows.map(s => <li key={s.id}><Link to={`/labs/teach/${s.id}${s.kind === "language" ? preset?.suffix ?? "" : ""}`} className="block rounded-xl border bg-card p-4 hover:border-primary">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{s.kind === 'tech' ? 'Tech lab' : 'Language lab'} · code {s.join_code}</p>
          <p className="mt-1 font-semibold">{s.title}</p>
          <p className="text-sm text-muted-foreground">Opened {new Date(s.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
        </Link></li>)}</ul> : <p className="mb-6 text-sm text-muted-foreground">You have no live sessions for this subject.</p>}
        {past.length > 0 && <><h2 className="mb-2 font-semibold">Recent sessions</h2>
          <ul className="divide-y rounded-xl border bg-card">{past.map(s => <li key={s.id}><Link to={`/labs/teach/${s.id}`} className="flex flex-wrap justify-between gap-2 p-3 text-sm hover:bg-accent"><span className="font-medium">{s.title}</span><span className="text-muted-foreground">{s.kind === 'tech' ? 'Tech' : 'Language'} · {new Date(s.created_at).toLocaleDateString('en-GB')}</span></Link></li>)}</ul></>}
      </>}
    </DashboardLayout>
  );
}

function SessionMonitor({ sessionId,tenant,allowed,member }: { sessionId: string;tenant:string;allowed:LabKind[];member:string }) {
  const [lesson,setLesson]=useState<string|null>(null);
  const active=useRef(false),loading=useRef(false),epoch=useRef(0);
  const [session, setSession] = useState<LiveSession | null>(null);
  const [people, setPeople] = useState<Participant[]>([]);
  const [attempts, setAttempts] = useState<(Attempt & { tenant_id?: string })[]>([]);
  const [error, setError] = useState('');
  const [projector, setProjector] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exercise, setExercise] = useState(TECH_EXERCISES[0].id);
  const preset = useLessonPreset();
  const [mode, setMode] = useState<'repeat' | 'dictation' | 'speaking'>(preset?.mode ?? 'repeat');
  const [language,selectLanguage]=useState('en');
  const [selection,setItem]=useState(preset?.id ?? '');
  const prompts=SPEAKING_PROMPTS.filter(p=>p.language===language);
  const sentences=DRILL_SENTENCES.filter(p=>p.language===language);
  const options=mode==='speaking'?prompts:sentences;
  const item=options.find(p=>p.id===selection)?.id||options[0]?.id;
  const [query,search]=useState('');
  const [queue,filterQueue]=useState('all');
  const [rate, setRate] = useState(0.95);

  const load = useCallback(async () => {
    if(!active.current||loading.current)return;
    loading.current=true;const token=epoch.current;
    const current=()=>active.current&&epoch.current===token;
    try{
      const [s,p,a]=await Promise.all([
        supabase.from('interactive_lab_sessions').select(SESSION_COLUMNS).eq('id',sessionId).eq('tenant_id',tenant).maybeSingle(),
        supabase.from('interactive_lab_participants').select('*').eq('session_id',sessionId).eq('tenant_id',tenant).order('display_name'),
        supabase.from('interactive_lab_attempts').select('id,tenant_id,user_id,session_id,lab_kind,activity_id,content,score,passed,result,audio_path,teacher_feedback,feedback_at,created_at').eq('session_id',sessionId).eq('tenant_id',tenant).order('created_at',{ascending:false}).limit(200),
      ]);
      if(s.error||p.error||a.error||!s.data||s.data.created_by!==member||!allowed.some(k=>k===s.data!.kind)||s.data.id!==sessionId||s.data.tenant_id!==tenant||!Array.isArray(p.data)||!Array.isArray(a.data)||p.data.some(row=>row.session_id!==sessionId||row.tenant_id!==tenant)||a.data.some(row=>row.session_id!==sessionId||row.tenant_id!==tenant||row.lab_kind!==s.data!.kind))throw Error();
      if(!current())return;
      setError('');setSession(s.data as unknown as LiveSession);setPeople(p.data as Participant[]);setAttempts(a.data as unknown as Attempt[]);
    }catch{if(current()){setSession(null);setPeople([]);setAttempts([]);setProjector(false);setError('Session, learner access or submitted work could not be verified.');}}
    finally{if(current())loading.current=false;}
  }, [sessionId,tenant,member,allowed]);
  useEffect(()=>{
    active.current=true;const generation=++epoch.current;loading.current=false;void load();
    const t=setInterval(load,4000);return()=>{active.current=false;epoch.current=generation+1;clearInterval(t);};
  },[load]);
  useEffect(()=>{
    let current=true;
    void (async()=>{try{const r=await db.rpc('get_uni_lab_lesson',{p_lab:sessionId});if(current&&!r.error&&typeof r.data==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(r.data))setLesson(r.data);}catch{/* Standalone lab remains available. */}})();
    return()=>{current=false;};
  },[sessionId]);

  const update = async (patch: Record<string, unknown>, ok?: string) => {
    if (!session || busy) return;
    setBusy(true);
    const {data,error:e}=await supabase.from('interactive_lab_sessions').update(patch).eq('id',session.id).eq('tenant_id',tenant).eq('status','live').eq('activity_revision',session.activity_revision).select('id,tenant_id').single();
    setBusy(false);
    if (e||data?.id!==session.id||data.tenant_id!==tenant) { toast.error('That change could not be confirmed. Refresh before retrying.');void load();return; }
    if (ok) toast.success('Lab controls saved. '+ok.replace('Sent to every student’s screen','Activity queued for connected learners').replace('Sent to every student','Activity queued for connected learners').replace('Playing on every device with class audio on','Playback signal saved for connected devices'));
    void load();
  };
  const b: Broadcast = session?.broadcast || {};
  const sendTech = () => update({ activity_id: exercise, activity_revision: (session?.activity_revision || 0) + 1 }, 'Sent to every student’s screen');
  const sendLanguage = () => update({ broadcast: { mode, item_id: item, revision: (b.revision || 0) + 1, play_revision: b.play_revision || 0, rate } as unknown as Json, activity_id: `${mode}:${item}`, activity_revision: (session?.activity_revision || 0) + 1 }, 'Sent to every student');
  const playAll = () => update({ broadcast: { ...b, rate, play_revision: (b.play_revision || 0) + 1 } as unknown as Json }, 'Playing on every device with class audio on');
  const closeScreen = useCallback(() => setProjector(false), []);
  const lowerHand = async (p: Participant) => { const {data,error:e}=await supabase.from('interactive_lab_participants').update({hand_raised:false,status:'working'}).eq('id',p.id).eq('session_id',sessionId).eq('tenant_id',tenant).select('id').single();if(e||data?.id!==p.id)toast.error('Hand status could not be confirmed.');void load(); };

  const names = useMemo(() => new Map(people.map(p => [p.user_id, p.display_name])), [people]);
  const currentId = session?.activity_id || null;
  const matches=attempts.filter(a=>(queue==='all'||(queue==='pending'&&!a.teacher_feedback)||(queue==='returned'&&a.teacher_feedback)||(queue==='audio'&&a.audio_path)||(queue==='current'&&currentId===a.activity_id))&&
    ((names.get(a.user_id)||'Student')+' '+activityName(a.activity_id)).toLowerCase().includes(query.trim().toLowerCase()));
  const shown=new Set(matches.map(a=>a.id));
  const currentStats = useMemo(() => {
    if (!currentId) return null;
    const rows = attempts.filter(a => a.activity_id === currentId);
    const users = new Set(rows.map(r => r.user_id));
    const passed = new Set(rows.filter(r => r.passed).map(r => r.user_id));
    return { tried: users.size, passed: passed.size };
  }, [attempts, currentId]);

  if (error) return <DashboardLayout title="Live lab"><p role="alert">{error}</p><Button asChild variant="outline" className="mt-3"><Link to="/labs/teach">All sessions</Link></Button></DashboardLayout>;
  if (!session) return <DashboardLayout title="Live lab"><p role="status">Loading session…</p></DashboardLayout>;
  const joinUrl = `${window.location.origin}${studentPath(session.kind)}?code=${session.join_code}`;
  const ended = session.status === 'ended';
  const hands = people.filter(p => p.hand_raised);

  return (
    <DashboardLayout title={session.title} subtitle={`${session.kind === 'tech' ? 'Tech lab' : 'Language lab'} · ${ended ? 'ended' : 'live'} · ${people.length} joined`}
      actions={<Button asChild variant="ghost" className="min-h-11"><Link to="/labs/teach"><ArrowLeft className="mr-2 size-4" />All sessions</Link></Button>}>
      {lesson&&<Link className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline" to={'/classroom/teaching/'+lesson}><ArrowLeft className="size-4" aria-hidden="true"/>Return to linked lesson</Link>}
      {projector && <ClassroomScreenView session={session} people={people} attempts={attempts} joinUrl={joinUrl} joinPath={studentPath(session.kind)}
        activityName={currentId ? activityName(currentId) : null} canPlay={session.kind === 'language' && !ended && !!b.item_id} busy={busy} onPlay={() => void playAll()} onClose={closeScreen} />}

      <div hidden={projector}>
      <section className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Join code</p>
          <p className="font-mono text-4xl font-bold tracking-widest">{session.join_code}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setProjector(true)}><MonitorSmartphone className="mr-2 size-4" />Show on classroom screen</Button>
            <Button variant="outline" className="min-h-11" onClick={() => navigator.clipboard.writeText(joinUrl).then(() => toast.success('Join link copied — share it with remote students'), () => toast.error('Copy failed'))}><Copy className="mr-2 size-4" />Copy join link</Button>
          </div>
          {!ended && <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => void update({ locked: !session.locked }, session.locked ? 'Joining reopened' : 'Joining closed')}>{session.locked ? <><Unlock className="mr-2 size-4" />Allow joining</> : <><Lock className="mr-2 size-4" />Close joining</>}</Button>
            <Button variant="destructive" className="min-h-11" disabled={busy} onClick={() => { if (confirm('End this session for everyone? Saved work is kept.')) void update({ status: 'ended' }, 'Session ended'); }}><Square className="mr-2 size-4" />End session</Button>
          </div>}
        </div>

        <div className="rounded-xl border bg-card p-4">
          <h2 className="font-semibold">Send an activity to the class</h2>
          {session.kind === 'tech' ? <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 basis-64 text-sm font-medium">Exercise
              <select className="mt-1 block h-11 w-full rounded-lg border bg-background px-3" value={exercise} onChange={e => setExercise(e.target.value)} disabled={ended}>
                {TECH_TRACKS.map(t => <optgroup key={t.id} label={t.title}>{TECH_EXERCISES.filter(e => e.track === t.id).map(e => <option key={e.id} value={e.id}>{e.title} ({e.level})</option>)}</optgroup>)}
              </select>
            </label>
            <Button className="min-h-11" disabled={busy || ended} onClick={() => void sendTech()}><Send className="mr-2 size-4" />Send to all screens</Button>
          </div> : <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm font-medium">Activity
                <select className="mt-1 block h-11 rounded-lg border bg-background px-3" value={mode} disabled={ended} onChange={e => { const m = e.target.value as typeof mode; setMode(m); setItem(''); }}>
                  <option value="repeat">Listen & repeat</option><option value="dictation">Dictation</option><option value="speaking">Speaking task</option>
                </select>
              </label>
              <label className="text-sm font-medium">Language<select value={language} disabled={ended} className="mt-1 block h-11 rounded-lg border bg-background px-3" onChange={e=>{selectLanguage(e.target.value);setItem('')}}>{LAB_LANGUAGES.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
              <label className="min-w-0 flex-1 basis-64 text-sm font-medium">{mode === 'speaking' ? 'Prompt' : 'Sentence'}
                <select className="mt-1 block h-11 w-full rounded-lg border bg-background px-3" value={item} disabled={ended} onChange={e => setItem(e.target.value)}>
                  {mode === 'speaking' ? prompts.map(p => <option key={p.id} value={p.id}>{p.language.toUpperCase()} · {p.part} — {p.prompt.slice(0, 70)}</option>)
                    : sentences.map(s => <option key={s.id} value={s.id}>{s.language.toUpperCase()} · {s.level} — {s.text}</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Button className="min-h-11" disabled={busy || ended} onClick={() => void sendLanguage()}><Send className="mr-2 size-4" />Send to all students</Button>
              <label className="text-sm font-medium">Speed
                <select className="mt-1 block h-11 rounded-lg border bg-background px-3" value={rate} onChange={e => setRate(Number(e.target.value))}><option value={0.65}>Slow</option><option value={0.95}>Normal</option><option value={1.1}>Fast</option></select>
              </label>
              <Button variant="outline" className="min-h-11" disabled={busy || ended || !b.item_id} onClick={() => void playAll()}><Play className="mr-2 size-4" />Play on every device</Button>
            </div>
            <p className="text-xs text-muted-foreground">Audio is spoken by each student’s own device and headphones, in the classroom or at home.</p>
          </div>}
          {currentId && <p className="mt-3 text-sm" role="status">Now on screens: <strong>{activityName(currentId)}</strong>{currentStats && <> · {currentStats.tried} tried · {currentStats.passed} passed</>}</p>}
        </div>
      </section>

      {hands.length > 0 && <section className="mb-5 rounded-xl border border-primary/50 bg-primary/5 p-4" aria-label="Raised hands">
        <h2 className="flex items-center gap-2 font-semibold"><Hand className="size-5" />{hands.length} {hands.length === 1 ? 'student needs' : 'students need'} help</h2>
        <ul className="mt-2 flex flex-wrap gap-2">{hands.map(p => <li key={p.id}><Button variant="outline" className="min-h-11" onClick={() => void lowerHand(p)}>{p.display_name} ({p.location === 'in_class' ? 'in class' : 'remote'}) · lower hand</Button></li>)}</ul>
      </section>}

      <section className="mb-5 rounded-xl border bg-card" aria-label="Students">
        <h2 className="border-b p-4 font-semibold">Students ({people.length})</h2>
        {!people.length ? <p className="p-4 text-sm text-muted-foreground">No one has joined yet. Share the code {session.join_code}.</p> : <LabRoster key={session.id} people={people} attempts={attempts} activity={currentId} label={activityName} online={online}/>}
      </section>

      <section className="rounded-xl border bg-card" aria-label="Student work">
        <div className="space-y-3 border-b bg-secondary/40 p-4">
        <h2 className="text-lg font-semibold">Submitted work ({attempts.length})</h2>
        <div className="flex flex-wrap gap-2">
        <input type="search" className="min-h-11 min-w-0 flex-1 basis-56 rounded-xl border bg-background px-3" placeholder="Find a student or activity" aria-label="Find a student or activity" value={query} onChange={e=>search(e.target.value)}/>
        <select className="min-h-11 max-w-full rounded-xl border bg-background px-3" aria-label="Review queue" value={queue} onChange={e=>filterQueue(e.target.value)}>
        <option value="all">All submissions</option><option value="pending">Awaiting feedback ({attempts.filter(a=>!a.teacher_feedback).length})</option><option value="current">Current activity</option><option value="audio">Recordings</option><option value="returned">Feedback sent</option>
        </select></div>
        <p role="status" className="text-sm text-muted-foreground">{matches.length} shown · Latest 200 submissions</p>
        {!!attempts.length&&!matches.length&&<Button variant="outline" onClick={()=>{search('');filterQueue('all')}}>No matches · Clear filters</Button>}</div>
        {!attempts.length ? <p className="p-4 text-sm text-muted-foreground">Checked code, prompts, dictations and recordings appear here as students submit them.</p>
          : <ul className="divide-y">{attempts.map(a => <WorkRow hidden={!shown.has(a.id)} key={a.id} attempt={a} name={names.get(a.user_id) || 'Student'} tenant={tenant} onSaved={load} />)}</ul>}
      </section>
      </div>
    </DashboardLayout>
  );
}

function WorkRow({ hidden, attempt: a, name, tenant, onSaved }: { hidden:boolean; attempt: Attempt; name: string;tenant:string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [draft,edit]=useState<{text:string;original:string|null}|null>(null);
  const note=draft?.text??a.teacher_feedback??'';
  const stale=!!draft&&draft.original!==a.teacher_feedback;
  const [audio, setAudio] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if(!a.session_id||stale||saving||(!note.trim()&&!window.confirm('Remove this feedback from the student’s history?')))return;
    setSaving(true);
    try{
      const change=supabase.from('interactive_lab_attempts').update({teacher_feedback:note.trim()||null}).eq('id',a.id).eq('tenant_id',tenant).eq('session_id',a.session_id);
      const {data,error}=await (a.teacher_feedback==null?change.is('teacher_feedback',null):change.eq('teacher_feedback',a.teacher_feedback)).select('id').single();
      if(error||data?.id!==a.id)throw new Error();
      edit(null);toast.success(`Feedback saved for ${name}`);
    }catch{toast.error('Save unconfirmed. Check the latest feedback before retrying.')}
    finally{setSaving(false);onSaved()}
  };
  return <li hidden={hidden} className="p-4 text-sm">
    <button type="button" className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={open} onClick={() => setOpen(o => !o)}>
      <span className="font-semibold">{name}</span><span className="text-muted-foreground">{activityName(a.activity_id)}</span>
      <span className="ml-auto flex gap-2">{a.score !== null && <Badge variant={a.passed ? 'default' : 'outline'}>{Number(a.score)}%</Badge>}{a.teacher_feedback && <Badge variant="secondary">Feedback given</Badge>}<span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></span>
    </button>
    {open && <div className="mt-3 space-y-3">
      {a.content && <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-secondary/50 p-3 font-mono text-xs">{a.content}</pre>}
      {typeof a.result?.target === 'string' && <p><span className="text-muted-foreground">Target:</span> {a.result.target}</p>}
      {typeof a.result?.overall === 'number' && <p><span className="text-muted-foreground">AI practice estimate:</span> overall {a.result.overall as number}</p>}
      {a.audio_path && (audio ? <audio controls src={audio} className="max-w-full" aria-label={`${name}'s recording`} />
        : <Button variant="outline" className="min-h-11" onClick={async () => { try { setAudio(await recordingUrl(a.audio_path!)); } catch { toast.error('Recording unavailable.'); } }}><Play className="mr-2 size-4" />Play recording</Button>)}
      <label className="block font-medium">Feedback to {name}
        <Textarea className="mt-1" rows={2} maxLength={3000} disabled={saving} value={note} onChange={e => edit({text:e.target.value,original:draft?draft.original:a.teacher_feedback})} placeholder="Short, specific feedback the student will see in their lab history" />
      </label>
      {stale&&<div role="alert" className="rounded-xl border p-3">This feedback changed while you were writing. Latest feedback <p>{a.teacher_feedback||'None'}</p><Button variant="outline" onClick={()=>edit(null)}>Discard draft and reload</Button></div>}
      <Button className="min-h-11" disabled={saving || stale || note.trim() === (a.teacher_feedback || '')} onClick={() => void save()}>{saving ? 'Saving…' : a.teacher_feedback&&!note.trim()?'Remove feedback':'Send feedback'}</Button>
    </div>}
  </li>;
}
