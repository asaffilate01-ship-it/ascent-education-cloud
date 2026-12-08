import { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, Mic, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { microphoneFailureMessage } from '@/lib/labs/speech';

type InputState = 'idle' | 'checking' | 'available' | 'unavailable';
type OutputState = 'idle' | 'playing' | 'confirm' | 'heard' | 'not-heard' | 'unavailable';

/** Local permission and audible output checks only; never captures or transmits a recording. */
export default function AudioReadinessCheck() {
  const [input,setInput] = useState<InputState>('idle');
  const [output,setOutput] = useState<OutputState>('idle');
  const [inputError,setInputError] = useState('');
  const [outputError,setOutputError] = useState('');
  const alive = useRef(false);
  const inputRequest = useRef(0), outputRequest = useRef(0);
  const inputBusy = useRef(false), outputBusy = useRef(false);
  const context = useRef<AudioContext|null>(null);
  const oscillator = useRef<OscillatorNode|null>(null);
  const cancelOutput = useCallback(() => {
    outputRequest.current++;
    outputBusy.current=false;
    if(oscillator.current){try{oscillator.current.stop();}catch{/* already stopped */}oscillator.current.disconnect();oscillator.current=null;}
    const audio=context.current;context.current=null;
    if(audio)void audio.close().catch(()=>undefined);
  },[]);
  useEffect(()=>{
    alive.current=true;
    return()=>{alive.current=false;inputRequest.current++;inputBusy.current=false;cancelOutput();};
  },[cancelOutput]);
  async function checkInput(){
    if(inputBusy.current||!alive.current)return;
    const token=++inputRequest.current;inputBusy.current=true;setInput('checking');setInputError('');
    const current=()=>alive.current&&inputRequest.current===token;
    let stream:MediaStream|undefined;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone API unavailable');
      stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if(!current())return;
      if(!stream.getAudioTracks().some(track=>track.readyState==='live'))throw Error('No live microphone track');
      setInput('available');
    }catch(error){
      if(current()){setInput('unavailable');setInputError(microphoneFailureMessage(error,false));}
    }finally{
      stream?.getTracks().forEach(track=>track.stop());
      if(current())inputBusy.current=false;
    }
  }
  function cancelInput(){
    inputRequest.current++;inputBusy.current=false;setInput('idle');setInputError('');
  }
  async function playOutput(){
    if(!alive.current||outputBusy.current)return;
    cancelOutput();
    const token=++outputRequest.current;
    const current=()=>alive.current&&outputRequest.current===token;
    outputBusy.current=true;setOutput('playing');setOutputError('');
    try{
      if(typeof AudioContext==='undefined')throw Error('Audio output API unavailable');
      const audio=new AudioContext();context.current=audio;
      await audio.resume();
      if(!current())return;
      const tone=audio.createOscillator(),gain=audio.createGain();
      oscillator.current=tone; tone.type='sine'; tone.frequency.value=440;
      const start=audio.currentTime;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(0.035,start+0.08);
      gain.gain.setValueAtTime(0.035,start+0.65);
      gain.gain.linearRampToValueAtTime(0,start+0.9);
      tone.connect(gain);gain.connect(audio.destination);
      tone.onended=()=>{if(!current())return;cancelOutput();setOutput('confirm');};
      tone.start(start);tone.stop(start+0.9);
    }catch{
      if(current()){cancelOutput();setOutput('unavailable');setOutputError('The device could not play the test tone. Check browser audio permissions and device output.');}
    }
  }
  function stopOutput(){cancelOutput();setOutput('idle');setOutputError('');}

  return <section className="rounded-xl border bg-card p-4 sm:p-5" aria-label="Local audio readiness">
    <div className="flex items-start gap-3"><Headphones aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary"/><div className="min-w-0"><h2 className="font-semibold">Headset and audio check</h2><p className="mt-1 text-sm text-muted-foreground">Check the device before joining a lesson or recording an answer. Nothing is uploaded, saved or shared. A device check does not establish Teams or AI service readiness.</p></div></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <div className="min-w-0 rounded-lg border p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Mic aria-hidden="true" className="size-4"/>Microphone permission</h3>
        <p className="mt-2 text-sm text-muted-foreground">Briefly open the microphone and release it immediately. Check your actual input level in the speaking activity or Teams.</p>
        <div className="mt-3 flex flex-wrap gap-2"><Button type="button" variant="outline" className="min-h-11" disabled={input==='checking'} onClick={()=>void checkInput()}>Check microphone</Button>{input==='checking'&&<Button type="button" variant="ghost" onClick={cancelInput}>Cancel microphone check</Button>}</div>
        {input==='checking'&&<p role="status" className="mt-2 text-sm">Waiting for device permission…</p>}
        {input==='available'&&<p role="status" className="mt-2 text-sm font-medium text-success">Microphone opened successfully and has been released.</p>}
        {input==='unavailable'&&<p role="alert" className="mt-2 text-sm text-destructive">{inputError}</p>}
      </div>
      <div className="min-w-0 rounded-lg border p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Volume2 aria-hidden="true" className="size-4"/>Headphones or speakers</h3>
        <p className="mt-2 text-sm text-muted-foreground">Start with a comfortable low volume. Play a brief tone and confirm you heard it.</p>
        <div className="mt-3 flex flex-wrap gap-2"><Button type="button" variant="outline" className="min-h-11" disabled={output==='playing'} onClick={()=>void playOutput()}>Play test tone</Button>{output==='playing'&&<Button type="button" variant="ghost" onClick={stopOutput}>Stop tone</Button>}</div>
        {output==='playing'&&<p role="status" className="mt-2 text-sm">Starting the audio test…</p>}
        {output==='confirm'&&<div className="mt-3 space-y-2"><p role="status" className="text-sm">Did you hear the tone?</p><div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={()=>setOutput('heard')}>Yes, heard it</Button><Button type="button" size="sm" variant="outline" onClick={()=>setOutput('not-heard')}>No, not heard</Button></div></div>}
        {output==='heard'&&<p role="status" className="mt-2 text-sm font-medium text-success">You confirmed the audio output.</p>}
        {output==='not-heard'&&<p role="status" className="mt-2 text-sm">Check volume, Bluetooth or USB connection and the selected output device, then retry.</p>}
        {output==='unavailable'&&<p role="alert" className="mt-2 text-sm text-destructive">{outputError}</p>}
      </div>
    </div>
  </section>;
}
