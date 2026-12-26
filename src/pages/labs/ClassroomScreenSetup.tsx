import {RoomLinks} from '@/components/labs/SubjectDesk';
import {useAuth} from '@/contexts/AuthContext';
import {teachingRoles} from '@/lib/labs/subjectAccess';
import TradingPracticeLab from '@/components/finance/TradingPracticeLab';
import AssignedBoard from '@/components/labs/interactive/AssignedBoard';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Mic, MonitorSmartphone, PenLine, Radio, Speaker, Video, Wifi } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { describeDisplay, panelSystem } from '@/lib/labs/classroomScreen';

const deliveryModes = [
  { id: 'online', label: 'Online only', description: 'Tutor and learners join remotely.', steps: ['Open the scheduled class in Teams classes and join from your own Windows computer.', 'Select your headset and camera in Teams; share the UniPathway whiteboard or OpenBoard window.', 'Invite learners to the same lab activity through their LMS account.'] },
  { id: 'hybrid', label: 'Hybrid', description: 'Centre and remote learners attend together.', steps: ['Use the classroom Windows PC as the room’s single Teams audio endpoint; mute microphones and speakers on additional in-room devices.', 'Select the USB camera and echo-cancelling room microphone/speaker. Share the board window and include computer sound for listening activities.', 'Open a live lab; learners join from home or in class with their own LMS accounts.'] },
  { id: 'in_class', label: 'In-class only', description: 'Everyone attends in the room; a Teams call is not needed.', steps: ['Open the LMS whiteboard or OpenBoard on the Windows PC and use the calibrated touchscreen.', 'Use the LMS live lab for activities and the authorised class register for attendance.', 'If recording is authorised, capture the teaching window and tutor audio locally with OBS; submit through the approved private lesson-media workflow, not personal cloud storage.'] },
] as const;
type DeliveryMode = typeof deliveryModes[number]['id'];



export default function ClassroomScreenSetup() {
  const system = panelSystem(navigator.userAgent);
  const [mode, setMode] = useState<DeliveryMode>('hybrid');
  const {user}=useAuth();
  if(!user?.id||!user.roles?.includes(user.role)||!teachingRoles.includes(user.role))return <DashboardLayout title="Classroom screen"><p role="alert">A verified teaching role is required.</p></DashboardLayout>;
  const selectedMode = deliveryModes.find(item => item.id === mode)!;
  return (
    <DashboardLayout title="Classroom screen" subtitle="Set up a Windows touchscreen, Teams lessons, recordings, live labs and whiteboard teaching">
      <div className="space-y-6">
        <RoomLinks mode={mode}/>
        <details className="my-4 min-w-0 rounded-xl border p-4"><summary className="cursor-pointer py-2 text-sm font-semibold">Between lessons</summary><p className="my-2 max-w-prose text-sm leading-6">Prepare a welcome notice for a dedicated display. Keep Teams, assessments and teaching materials on the classroom computer. Choose the workspace and audience in Omniqora. A second reviewer must approve the notice.</p><a className="inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2" href="https://omniqora.itechlounge.co.uk/app/connected-operations#screens/classroom" target="_blank" rel="noopener noreferrer">Prepare notice in Omniqora ↗</a></details>
        <section className="rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="delivery-setup">
          <h2 id="delivery-setup" className="font-semibold">Teaching mode setup</h2>
          <p className="mt-1 text-sm text-muted-foreground">Choose a local equipment checklist. This does not change the timetable, invitations or recording permissions.</p>
          <fieldset className="mt-4 grid gap-2 sm:grid-cols-3">
            <legend className="sr-only">Teaching mode</legend>
            {deliveryModes.map(item => <label key={item.id} className={`flex cursor-pointer gap-2 rounded-lg border p-3 ${mode === item.id ? 'border-primary bg-primary/5' : ''}`}>
              <input type="radio" name="classroom-setup-mode" checked={mode === item.id} onChange={() => setMode(item.id)} />
              <span><strong className="block text-sm">{item.label}</strong><span className="text-xs text-muted-foreground">{item.description}</span></span>
            </label>)}
          </fieldset>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">{selectedMode.steps.map(step => <li key={step}>{step}</li>)}</ol>
        </section>
        <AssignedBoard />
        <details className="rounded-xl border bg-card p-4 sm:p-5">
          <summary className="cursor-pointer py-3 font-semibold">Trading tutor · three-screen practice</summary>
          <p className="my-3 text-sm">Connect three independent video outputs and three USB overlays. In Tablet PC Settings, use Setup to map each touch input. Check all four corners on each screen. Share only the simulation windows and keep the class list private.</p>
          <TradingPracticeLab multi />
        </details>
        <section className="rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="hardware-setup">
          <h2 id="hardware-setup" className="font-semibold">Windows classroom hardware</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Connect the mini-PC to the TV using HDMI; select PC mode and verify 3840 × 2160 at 60 Hz in Windows display settings.</li>
            <li>Connect the matching USB HID touch frame, align it with the active display, calibrate touch in Windows and test the corners and writing surface.</li>
            <li>Install the Teams desktop app, OpenBoard and OBS on the approved classroom computer. Use Microsoft Whiteboard for collaborative editing where available.</li>
            <li>Use wired Ethernet where possible. Test actual Teams audio and screen sharing with a remote participant before teaching.</li>
            <li>For local recording, start with 1080p at 30 fps and hardware encoding where supported; verify audio, dropped frames, privacy and storage before using 4K.</li>
          </ul>
        </section>
        <section aria-labelledby="check-heading" className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 id="check-heading" className="font-semibold">Check this screen</h2>
          <p className="mt-1 text-sm text-muted-foreground">Open this page in the browser on the classroom screen before the first lesson of the day. Nothing is recorded or saved.</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <DisplayCheck system={system} />
            <ConnectionCheck />
            <CameraMicCheck key={JSON.stringify([user.id,user.tenantId,user.role])} />
            <SpeakerCheck />
          </div>
        </section>

        <section aria-labelledby="guide-heading" className="space-y-4">
          <h2 id="guide-heading" className="font-semibold">Teaching with the screen</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            <Guide icon={Video} title="Teams lessons (in class and online together)" steps={[
              'Use the Teams app on the Windows mini-PC or OPS computer and sign in with the teacher’s school Microsoft account.',
              'In Teams settings › Devices, choose the connected room camera, microphone and speakers. Use auto-framing if supported.',
              'Open the class from Teams classes in this site and join the meeting. Home learners join the same meeting from their own Teams classes page.',
              'Share only the teaching window in Teams when you write on the board or show a lab, so home learners see exactly what the room sees.',
            ]} />
            <Guide icon={Radio} title="Recording a lesson" steps={[
              'Tell the class before you start, and record only lessons that the class has been told are recorded.',
              'In the Teams meeting, choose More › Record and transcribe › Start recording. Teams saves it to the school’s Microsoft account, not to the screen.',
              'Release it to students from Recorded lessons. Recordings stay private to the invited class.',
              'For authorised local-only recording, use OBS with the teaching window and tutor microphone; keep files private and follow the lesson-media approval workflow. Never record learners without the required notice and permissions.',
            ]} />
            <Guide icon={MonitorSmartphone} title="Live tech and language labs" steps={[
              'Open Run a live lab on the screen, start a session and press Show on classroom screen.',
              'Students scan the QR code or type the code. In the room they choose In class, at home they choose From home.',
              'Send an exercise or a listening activity to every device. The screen shows only class totals, never names or marks.',
              'Watch individual progress and raised hands on your own laptop or tablet with the same session open.',
            ]} />
            <Guide icon={PenLine} title="Whiteboard and casting" steps={[
              'Use OpenBoard for local writing and PDF export, or the LMS Whiteboards page when the board should be saved for the class. Share its window in Teams for remote viewing.',
              'Save board work to the approved class resource location. Do not let students scan the board onto personal phones if it shows names or marks.',
              'Use Teams screen sharing or an approved compatible wireless receiver. Miracast and AirPlay support vary; LocalSend transfers files rather than mirroring screens.',
            ]} />
          </div>
          {system === 'android' && <p role="note" className="rounded-xl border border-primary/40 bg-primary/5 p-4 text-sm">This page is open on Android. Use the connected Windows mini-PC or OPS computer for Teams desktop, calibrated touch and approved local recording.</p>}
          <section className="rounded-xl border bg-card p-4 sm:p-5">
            <h3 className="font-semibold">Start-of-day checklist</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {['Screen switched to the Windows PC input and signed in to the teacher account', 'Check this screen: camera, microphones, speakers and connection all green', 'Teams meeting open for the timetabled class (online learners)', 'Live lab session opened if the lesson uses the tech or language lab', 'Sign out of Teams and this site at the end of the day'].map(t => <li key={t} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{t}</li>)}
            </ul>
          </section>
        </section>
      </div>
    </DashboardLayout>
  );
}

function Guide({ icon: Icon, title, steps }: { icon: typeof Video; title: string; steps: string[] }) {
  return <section className="rounded-xl border bg-card p-4 sm:p-5">
    <h3 className="flex items-center gap-2 font-semibold"><Icon className="size-5" aria-hidden />{title}</h3>
    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">{steps.map(s => <li key={s}>{s}</li>)}</ol>
  </section>;
}

function CheckCard({ icon: Icon, title, children }: { icon: typeof Video; title: string; children: React.ReactNode }) {
  return <div className="rounded-xl border p-4"><h3 className="flex items-center gap-2 font-semibold"><Icon className="size-5" aria-hidden />{title}</h3><div className="mt-2 space-y-2 text-sm">{children}</div></div>;
}

function DisplayCheck({ system }: { system: ReturnType<typeof panelSystem> }) {
  const [info, setInfo] = useState(() => describeDisplay({ cssWidth: window.screen.width, cssHeight: window.screen.height, pixelRatio: window.devicePixelRatio || 1, touchPoints: navigator.maxTouchPoints || 0 }));
  useEffect(() => {
    const update = () => setInfo(describeDisplay({ cssWidth: window.screen.width, cssHeight: window.screen.height, pixelRatio: window.devicePixelRatio || 1, touchPoints: navigator.maxTouchPoints || 0 }));
    window.addEventListener('resize', update); return () => window.removeEventListener('resize', update);
  }, []);
  return <CheckCard icon={MonitorSmartphone} title="Display and touch">
    <p>Resolution: <strong>{info.pixels}</strong>{info.isUltraHd ? ' (4K)' : ''}</p>
    <p>Touch: <strong>{info.touchLabel}</strong></p>
    <p>System: <strong>{system === 'windows' ? 'Windows mini-PC or OPS' : system === 'android' ? 'Built-in Android' : 'Other device'}</strong></p>
    <Button variant="outline" className="min-h-11" onClick={() => document.documentElement.requestFullscreen?.().catch(() => undefined)}>Test full screen</Button>
  </CheckCard>;
}

function ConnectionCheck() {
  const [state, setState] = useState<{ ms?: number; error?: string; busy?: boolean }>({});
  const run = async () => {
    setState({ busy: true });
    const start = performance.now();
    const { error } = await supabase.from('interactive_lab_sessions').select('id', { head: true, count: 'exact' }).limit(1);
    const ms = Math.round(performance.now() - start);
    setState(error ? { error: 'The site could not be reached. Check the screen’s network cable or Wi-Fi.' } : { ms });
  };
  useEffect(() => { void run(); }, []);
  return <CheckCard icon={Wifi} title="Connection">
    {state.busy && <p role="status">Checking…</p>}
    {state.error && <p role="alert" className="text-destructive">{state.error}</p>}
    {state.ms !== undefined && <p role="status">Site responded in <strong>{state.ms} ms</strong> — LMS response time only; verify Teams bandwidth, jitter and packet loss separately.</p>}
    <Button variant="outline" className="min-h-11" disabled={state.busy} onClick={() => void run()}>Check again</Button>
  </CheckCard>;
}

export function CameraMicCheck() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const frame = useRef(0);
  const audioCtx = useRef<AudioContext | null>(null);
  const [level, setLevel] = useState(0);
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]);
  const [camera,setCamera]=useState(''),[mic,setMic]=useState('');
  const [error, setError] = useState('');
  const [on, setOn] = useState(false);
  const [starting,setStarting]=useState(false);
  const active=useRef(false),generation=useRef(0),pending=useRef(false);
  const stop = () => {
    generation.current++;pending.current=false;
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
    void audioCtx.current?.close().catch(() => undefined); audioCtx.current = null;
    if(video.current)video.current.srcObject=null;
    if(active.current){setOn(false);setLevel(0);setStarting(false);}
  };
  useEffect(()=>{active.current=true;return()=>{active.current=false;stop();};},[]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden) stop()};
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',stop);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',stop);
    };
  },[]);
  const start = async () => {
    if(!active.current||pending.current||stream.current)return;
    pending.current=true;setStarting(true);setError('');const token=++generation.current;
    const current=()=>active.current&&generation.current===token;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video:camera?{deviceId:{exact:camera}}:true,
        audio:mic?{deviceId:{exact:mic}}:true
      });
      if(!current()){s.getTracks().forEach(t=>t.stop());return;}
      stream.current = s;
      for(const track of s.getTracks())track.addEventListener('ended',()=>{
        if(current()){stop();setError('An input disconnected. Choose a device and test again.')}
      },{once:true});
      setOn(true);
      if (video.current) { video.current.srcObject = s; void video.current.play().catch(() => undefined); }
      const list = await navigator.mediaDevices.enumerateDevices();
      if(!current())return;
      setDevices(list.filter(d=>d.deviceId && ['videoinput','audioinput'].includes(d.kind)));
      const ctx = new AudioContext(); audioCtx.current = ctx;
      const analyser = ctx.createAnalyser(); analyser.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => { if(!current())return;analyser.getByteTimeDomainData(data); let peak = 0; for (const v of data) peak = Math.max(peak, Math.abs(v - 128)); setLevel(Math.min(100, Math.round(peak / 1.28))); frame.current = requestAnimationFrame(tick); };
      tick();
    } catch {
      if(current()){stop();setError('The camera or microphones could not be opened. Allow access in the browser, and close Teams if it is using them.');}
    } finally {if(current()){pending.current=false;setStarting(false);}}
  };
  return <CheckCard icon={Camera} title="Camera and microphones">
    {devices.length>0&&<div className="grid min-w-0 gap-2">
      {(['videoinput','audioinput'] as const).map(kind=>{
        const isVideo=kind==='videoinput';
        const label=isVideo?'Camera':'Microphone';
        return <label key={kind} className="min-w-0">{label}
          <select className="block min-h-11 w-full rounded-lg border bg-background px-2" disabled={starting}
            value={isVideo?camera:mic} onChange={e=>{stop();setError('');(isVideo?setCamera:setMic)(e.target.value)}}>
            <option value="">System default</option>
            {devices.filter(d=>d.kind===kind).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||label+' '+(i+1)}</option>)}
          </select>
        </label>
      })}
    </div>}
    <video ref={video} muted playsInline className={on ? 'aspect-video max-h-72 w-full rounded-lg border bg-muted object-cover' : 'hidden'} aria-label="Camera preview" />
    {on && <>
      <p className="flex items-center gap-2"><Mic className="size-4" aria-hidden />Speak from the back of the room:</p>
      <div className="h-3 w-full overflow-hidden rounded-full bg-muted" role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={level}><div className="h-full bg-primary transition-[width]" style={{ width: `${level}%` }} /></div>
      <p>Stop the preview before opening Teams or OBS. Switching inputs stops the test.</p>
    </>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <Button variant="outline" className="min-h-11" onClick={() => (on||starting ? stop() : void start())}>{on||starting ? 'Stop test' : 'Test camera and microphones'}</Button>
  </CheckCard>;
}

function SpeakerCheck() {
  const [played, setPlayed] = useState(false);
  const play = () => {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('This is the classroom speaker test. Students at the back of the room should hear this clearly.');
      u.lang = 'en-GB'; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    }
    setPlayed(true);
  };
  return <CheckCard icon={Speaker} title="Speakers">
    <p className="text-muted-foreground">Plays a short spoken sentence through the screen’s speakers.</p>
    {played && <p role="status">If the back row heard it clearly, the speakers are ready for Teams and listening activities.</p>}
    <Button variant="outline" className="min-h-11" onClick={play}>Play speaker test</Button>
  </CheckCard>;
}
