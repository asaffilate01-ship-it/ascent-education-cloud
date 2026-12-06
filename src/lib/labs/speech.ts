import { useCallback, useEffect, useRef, useState } from 'react';

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function pickVoice(lang: string) {
  const voices = window.speechSynthesis.getVoices();
  const base = lang.split('-')[0];
  return voices.find(v => v.lang === lang) || voices.find(v => v.lang.replace('_', '-').startsWith(base)) || null;
}

/** Speaks text with the device voice. Resolves when finished (or immediately if unsupported). */
export function speak(text: string, lang: string, rate = 1): Promise<void> {
  return new Promise(resolve => {
    if (!speechSupported()) { resolve(); return; }
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = rate;
    const voice = pickVoice(lang); if (voice) u.voice = voice;
    u.onend = () => resolve(); u.onerror = () => resolve();
    synth.speak(u);
  });
}
export const stopSpeaking = () => { if (speechSupported()) window.speechSynthesis.cancel(); };

export type RecorderState = 'idle' | 'requesting' | 'recording' | 'paused';
export type MicrophoneListState='checking'|'available'|'unavailable';
/** Browser device identifiers are used only for local selection, never sent to a service. */
export function microphoneInputs(list:readonly MediaDeviceInfo[]):MediaDeviceInfo[]{
 const seen=new Set<string>();
 return list.filter(device=>{
  if(device.kind!=='audioinput'||!device.deviceId||device.deviceId==='default'||seen.has(device.deviceId))return false;
  seen.add(device.deviceId);return true;
 });
}
export function microphoneFailureMessage(error:unknown,explicitDevice:boolean):string{
 const name=error&&typeof error==='object'&&'name' in error?String(error.name):'';
 if(name==='NotAllowedError'||name==='SecurityError')return 'Microphone access was not allowed. Check this browser or app’s microphone permission and try again.';
 if(name==='NotFoundError'||name==='DevicesNotFoundError'||name==='OverconstrainedError'||name==='ConstraintNotSatisfiedError')return explicitDevice?'The selected microphone is not available. Reconnect it, refresh the list, or choose another microphone.':'No usable microphone was found. Connect a microphone or headset and try again.';
 if(name==='NotReadableError'||name==='TrackStartError'||name==='AbortError')return 'The microphone could not start. Close other apps using it, check the connection and retry.';
 return 'Recording could not start. Check your microphone, connection and browser support, then retry.';
}
/** Microphone recorder with a hard time limit. Audio stays on the device until the learner submits it. */
export function useRecorder(maxSeconds = 120) {
  const [state, setState] = useState<RecorderState>('idle');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [deviceId,setDeviceId] = useState('');
  const [devices,setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceListState,setDeviceListState]=useState<MicrophoneListState>('checking');
  const enumerationGeneration=useRef(0);
  const refreshDevices=useCallback(async()=>{
    const token=++enumerationGeneration.current;
    setDeviceListState('checking');
    try{
      if(!navigator.mediaDevices?.enumerateDevices)throw Error('Device listing unsupported');
      const list=await navigator.mediaDevices.enumerateDevices();
      if(token!==enumerationGeneration.current)return;
      setDevices(microphoneInputs(list));setDeviceListState('available');
    }catch{
      if(token!==enumerationGeneration.current)return;
      setDevices([]);setDeviceListState('unavailable');
    }
  },[]);
  useEffect(()=>{
    void refreshDevices();
    const media=navigator.mediaDevices;
    const changed=()=>{void refreshDevices();};
    media?.addEventListener?.('devicechange',changed);
    return()=>{enumerationGeneration.current++;media?.removeEventListener?.('devicechange',changed);};
  },[refreshDevices]);
  const rec = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), timer = useRef<ReturnType<typeof setInterval>>(), urlRef = useRef('');
  const generation = useRef(0);
  const requesting = useRef(false);
  const release = () => { clearInterval(timer.current); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  const clear = useCallback(() => { generation.current++; requesting.current=false; if(rec.current && rec.current.state !== 'inactive') { rec.current.onstop=null; rec.current.stop(); } rec.current=null; release(); setState('idle'); if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = ''; setUrl(''); setBlob(null); setElapsed(0); }, []);
  useEffect(() => () => { generation.current++; requesting.current=false; if (rec.current && rec.current.state !== 'inactive') { rec.current.onstop=null; rec.current.stop(); } release(); if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  const stop = useCallback(() => { if (rec.current && rec.current.state !== 'inactive') rec.current.stop(); }, []);
  const pause = useCallback(() => { if(rec.current?.state==='recording'){rec.current.pause();setState('paused');} }, []);
  const resume = useCallback(() => { if(rec.current?.state==='paused'){rec.current.resume();setState('recording');} }, []);
  const start = useCallback(async () => {
    if (state !== 'idle' || requesting.current) return;
    setError(''); clear();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setError('Recording needs a recent browser such as Chrome, Edge or Safari.'); return; }
    requesting.current=true;
    const token=++generation.current;
    setState('requesting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, ...(deviceId ? {deviceId:{exact:deviceId}} : {}) } });
      if(token!==generation.current){s.getTracks().forEach(t=>t.stop());return;}
      requesting.current=false;
      stream.current = s;
      void refreshDevices();
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported?.(t));
      const r = new MediaRecorder(s, type ? { mimeType: type } : undefined); rec.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        if(token!==generation.current)return;
        release(); setState('idle');
        const b = new Blob(chunks, { type: (r.mimeType || 'audio/webm').split(';')[0].replace('video/', 'audio/') });
        if (!b.size) { setError('No sound was recorded. Check your microphone is not muted.'); return; }
        urlRef.current = URL.createObjectURL(b); setUrl(urlRef.current); setBlob(b);
      };
      r.start(250); setState('recording');
      const started = Date.now();
      timer.current = setInterval(() => { const sec = Math.floor((Date.now() - started) / 1000); setElapsed(sec); if (sec >= maxSeconds) r.stop(); }, 250);
    } catch (error) {
      if(token!==generation.current)return;
      requesting.current=false;
      release(); setState('idle');
      setError(microphoneFailureMessage(error,Boolean(deviceId)));
    }
  }, [state, clear, maxSeconds, deviceId, refreshDevices]);
  return { state, blob, url, error, elapsed, start, stop, clear, pause, resume, deviceId, setDeviceId, devices, deviceListState, refreshDevices };
}
