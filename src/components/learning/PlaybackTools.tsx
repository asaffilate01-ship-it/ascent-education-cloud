import {useEffect,useState,type RefObject} from 'react';
import {Button} from '@/components/ui/button';

export default function PlaybackTools({video}:{video:RefObject<HTMLVideoElement|null>}){
 const [rate,setRate]=useState(1);
 const [error,setError]=useState('');
 const [marks,setMarks]=useState<number[]>([]);
 const [canFloat,setFloat]=useState(false);
 useEffect(()=>{
  const player=video.current;
  if(!player)return;
  const update=()=>setRate(player.playbackRate);
  update();
  setFloat(!!document.pictureInPictureEnabled&&!!player.requestPictureInPicture&&!player.disablePictureInPicture);
  player.addEventListener('ratechange',update);
  return ()=>player.removeEventListener('ratechange',update);
 },[video]);
 async function control(action:'move'|'speed'|'float'|'mark'|'seek',value=0){
  const player=video.current;
  setError('');
  try{
   if(!player||player.readyState<1)throw Error();
   if(action==='speed'){player.playbackRate=value;setRate(player.playbackRate);return;}
   if(action==='float'){
    if(document.pictureInPictureElement===player)await document.exitPictureInPicture();
    else await player.requestPictureInPicture();
    return;
   }
   if(!Number.isFinite(player.duration)||!Number.isFinite(player.currentTime))throw Error();
   if(action==='mark'){
    const second=Math.floor(player.currentTime);
    setMarks(old=>Array.from(new Set([...old,second])).sort((a,b)=>a-b).slice(0,8));return;
   }
   player.currentTime=Math.min(player.duration,Math.max(0,action==='move'?player.currentTime+value:value));
  }catch{setError('Start the video first or use the built-in controls on this device.');}
 }
 return <div className="space-y-2 text-sm" role="group" aria-label="Study playback">
  <div className="flex flex-wrap items-center gap-2">
   <Button variant="outline" className="min-h-11" onClick={()=>void control('move',-10)}>Back 10s</Button>
   <Button variant="outline" className="min-h-11" onClick={()=>void control('move',10)}>Ahead 10s</Button>
   <label className="flex items-center gap-2">Speed
    <select value={rate} className="min-h-11 rounded-lg border bg-background px-3" onChange={e=>void control('speed',Number(e.target.value))}>
     {Array.from(new Set([0.5,0.75,1,1.25,1.5,1.75,2,rate])).sort((a,b)=>a-b).map(n=><option key={n} value={n}>{n}×</option>)}
    </select>
   </label>
   {canFloat&&<Button variant="outline" className="min-h-11" onClick={()=>void control('float')}>Toggle picture in picture</Button>}
   <Button variant="outline" disabled={marks.length>=8} className="min-h-11" onClick={()=>void control('mark')}>Mark this moment</Button>
  </div>
  {error&&<p role="alert">{error}</p>}
  {!!marks.length&&<div className="rounded-xl bg-secondary p-3">
   <p aria-live="polite">{marks.length}/8 moments · available while this video is open</p>
   <div className="flex flex-wrap gap-2">{marks.map(t=><button key={t} className="min-h-11 rounded-lg border bg-card px-3 font-semibold" onClick={()=>void control('seek',t)}>{Math.floor(t/60)}:{String(t%60).padStart(2,'0')}</button>)}
    <button className="min-h-11 underline" onClick={()=>setMarks([])}>Clear moments</button>
   </div>
  </div>}
 </div>;
}
