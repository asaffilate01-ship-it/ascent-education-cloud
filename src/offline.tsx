import {createRoot} from 'react-dom/client';
import OfflineReader from './pages/learning/OfflineReader';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import './index.css';
import {shouldResumeOnlineApp} from './lib/appLoadRecovery';
const root=document.getElementById('root');
if(root){
 if(shouldResumeOnlineApp(navigator.onLine,window.location.pathname)){
  // A stale worker may serve offline.html at the original online URL.
  // Resume normal bootstrap without changing the requested page or account.
  void import('./main').catch(()=>{
   createRoot(root).render(<main className="min-h-dvh grid place-items-center bg-background p-5 text-foreground"><section className="max-w-md space-y-4"><h1 className="text-2xl font-bold">UniPathway could not load</h1><p role="alert">Please retry opening the website. Your saved lessons have not been removed.</p><button className="min-h-11 rounded-lg bg-primary px-5 py-3 text-primary-foreground" onClick={()=>window.location.reload()}>Retry opening UniPathway</button></section></main>);
  });
 }else createRoot(root).render(<OfflineReader/>);
}
