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
/** Microphone recorder with a hard time limit. Audio stays on the device until the learner submits it. */
export function useRecorder(maxSeconds = 120) {
  const [state, setState] = useState<RecorderState>('idle');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [deviceId,setDeviceId] = useState('');
  const [devices,setDevices] = useState<MediaDeviceInfo[]>([]);
  const refreshDevices = useCallback(async()=>{try{const list=await navigator.mediaDevices?.enumerateDevices();setDevices((list||[]).filter(d=>d.kind==='audioinput'));}catch{setDevices([]);}},[]);
  useEffect(()=>{void refreshDevices();const media=navigator.mediaDevices;media?.addEventListener?.('devicechange',refreshDevices);return()=>media?.removeEventListener?.('devicechange',refreshDevices);},[refreshDevices]);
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
    } catch {
      if(token!==generation.current)return;
      requesting.current=false;
      release(); setState('idle');
      setError('Microphone permission was blocked. Allow the microphone in your browser settings, then try again.');
    }
  }, [state, clear, maxSeconds, deviceId, refreshDevices]);
  return { state, blob, url, error, elapsed, start, stop, clear, pause, resume, deviceId, setDeviceId, devices, refreshDevices };
}
