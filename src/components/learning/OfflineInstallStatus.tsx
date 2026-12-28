import {useEffect,useState} from 'react';
import {initialiseAppWorker,offlineWorkerStatus,type OfflineWorkerStatus} from '@/lib/appServiceWorker';

// Offline installation readiness is separate from saving a lesson and from
// the browser's optional home-screen installation prompt.
export function OfflineInstallStatus(){
 const [status,setStatus]=useState<OfflineWorkerStatus>('preparing');
 const [attempt,setAttempt]=useState(0);
 const [slow,setSlow]=useState(false);
 useEffect(()=>{
  let active=true,checking=false;
  const start=Date.now();
  const check=async()=>{
   if(checking)return;
   checking=true;
   try{
    const next=await offlineWorkerStatus();
    if(active){setStatus(next);setSlow(next==='preparing'&&Date.now()-start>=15000);}
   }finally{checking=false;}
  };
  void check();
  const timer=window.setInterval(()=>void check(),2000);
  navigator.serviceWorker?.addEventListener('controllerchange',check);
  window.addEventListener('online',check);
  window.addEventListener('focus',check);
  return()=>{active=false;window.clearInterval(timer);navigator.serviceWorker?.removeEventListener('controllerchange',check);window.removeEventListener('online',check);window.removeEventListener('focus',check);};
 },[attempt]);
 return <div className="space-y-2 rounded-lg border p-3 text-sm">
  <p className="font-semibold">Offline reader on this device</p>
  <p role="status">{status==='ready'?'Offline reader ready. Only lessons and files you have saved are available without a connection.':status==='unsupported'?'Browser offline setup is unavailable in this environment. Use the supported website browser to prepare saved learning.':slow?'Offline setup is taking longer than expected. Keep a connection and retry before relying on offline access.':'Preparing the offline reader. Stay connected until it is ready.'}</p>
  {status==='preparing'&&slow&&<button type="button" className="min-h-11 rounded-md border px-3 font-medium" onClick={()=>{setSlow(false);setAttempt(n=>n+1);void initialiseAppWorker(true);}}>Retry offline setup</button>}
  <a className="inline-block underline min-h-11 py-3" href="/offline.html">Open offline reader</a>
 </div>;
}
