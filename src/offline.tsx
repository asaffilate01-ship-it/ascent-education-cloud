import {createRoot} from 'react-dom/client';
import OfflineReader from './pages/learning/OfflineReader';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import './index.css';
import {MAX_AUTO_RELOADS,reloadWhenSiteAnswers,shouldResumeOnlineApp} from './lib/appLoadRecovery';
const root=document.getElementById('root');
if(root){
 if(shouldResumeOnlineApp(navigator.onLine,window.location.pathname)){
  // A stale worker may serve offline.html at the original online URL.
  // Resume normal bootstrap without changing the requested page or account.
  const RELOAD_KEY='unipathway:app-load-retry';
  const showManual=()=>{
   createRoot(root).render(<main className="min-h-dvh grid place-items-center bg-background p-5 text-foreground"><section className="max-w-md space-y-4"><h1 className="text-2xl font-bold">UniPathway could not load</h1><p role="alert">Please retry opening the website. Your saved lessons have not been removed.</p><button className="min-h-11 rounded-lg bg-primary px-5 py-3 text-primary-foreground" onClick={()=>{sessionStorage.removeItem(RELOAD_KEY);window.location.reload();}}>Retry opening UniPathway</button></section></main>);
  };
  void import('./main').catch(()=>{
   // Keep the opening screen and reload once the site answers, rather than asking straight away.
   const reloads=Number(sessionStorage.getItem(RELOAD_KEY))||0;
   if(reloads>=MAX_AUTO_RELOADS){showManual();return;}
   void reloadWhenSiteAnswers(()=>sessionStorage.setItem(RELOAD_KEY,String(reloads+1))).then(ok=>{if(!ok)showManual();});
  });
 }else createRoot(root).render(<OfflineReader/>);
}
