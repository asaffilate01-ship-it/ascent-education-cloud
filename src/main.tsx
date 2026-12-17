import { createRoot } from "react-dom/client";
import { demoDeploymentBlocked } from "./lib/demoAccess";
import OfflineReader from "./pages/learning/OfflineReader";
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/sora/800.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import "./index.css";
import { initialiseAppWorker } from './lib/appServiceWorker';
import { appLoadFailureMode, appLoadRecoveryStep, waitUntilSiteAnswers } from './lib/appLoadRecovery';

const root = document.getElementById('root');
if (root) {
 const renderer=createRoot(root);
 const demoHost=window.location.hostname==='demo.unipathway.pk';
 if(demoDeploymentBlocked(window.location.hostname,import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_UNIPATHWAY_DEMO_PROJECT_REF)){
  document.title='UniPathway | Demo unavailable';
  const robots=document.querySelector<HTMLMetaElement>('meta[name="robots"]')||document.createElement('meta');robots.name='robots';robots.content='noindex, nofollow';if(!robots.isConnected)document.head.appendChild(robots);
  renderer.render(<main className="min-h-dvh grid place-items-center bg-background p-5"><section className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6"><img src="/brand/unipathway-mark.svg" alt="UniPathway" className="size-12"/><h1 className="text-2xl font-bold">Demo unavailable</h1><p role="alert" className="text-sm text-muted-foreground">The isolated demonstration environment has not been verified. No account or dashboard requests have been started.</p><a href="https://unipathway.pk/demo" className="inline-flex min-h-11 items-center underline">Back to UniPathway</a></section></main>);
 }else if(window.location.pathname.replace(/\/+$/,'')==='/demo/training'){
  // Full-document entry prevents practice mode from mounting the institutional
  // AuthProvider, application routes, native bridge or real-data query clients.
  document.title='UniPathway | Training academy';
  const robots=document.querySelector<HTMLMetaElement>('meta[name="robots"]')||document.createElement('meta');robots.name='robots';robots.content='noindex, nofollow';if(!robots.isConnected)document.head.appendChild(robots);
  document.head.querySelector('link[rel="canonical"]')?.remove();
  document.head.querySelectorAll('script[data-seo]').forEach(el=>el.remove());
  import('./pages/auth/DemoTraining').then(({default:Training})=>renderer.render(<Training/>)).catch(()=>{
   renderer.render(<main className="min-h-dvh grid place-items-center p-5"><section className="max-w-md space-y-3"><h1 className="text-xl font-bold">Training could not be opened</h1><p>Reconnect and reload to load the practice workspace. No records were changed.</p><a href="/demo" className="inline-flex min-h-11 items-center underline">Back to demo options</a></section></main>);
  });
 }else{
 void initialiseAppWorker();
 const RELOAD_KEY='unipathway:app-load-retry';
 let needsRecovery=false;
 const showOffline=()=>{
  needsRecovery=true;
  if(demoHost){renderer.render(<main className="min-h-dvh grid place-items-center p-5"><section className="max-w-md space-y-3"><h1 className="text-xl font-bold">Demo connection unavailable</h1><p>The demonstration requires an online connection. Reconnect and reload to continue.</p></section></main>);return;}
  renderer.render(<OfflineReader/>);
 };
 // Only show saved learning when the device is genuinely offline. A failed
 // module load while online (e.g. preview/dev server restarting or a new
 // deploy) must retry instead of trapping the visitor on the offline page.
 const loadApp=(attempt=0):void=>{
  import('./App.tsx').then(({default:App})=>{needsRecovery=false;sessionStorage.removeItem(RELOAD_KEY);renderer.render(<App/>);}).catch((error)=>{
   if(import.meta.env.DEV)console.error('UniPathway app module load failed:',error);
   if(appLoadFailureMode(navigator.onLine)==='offline'){showOffline();return;}
   const reloads=Number(sessionStorage.getItem(RELOAD_KEY))||0;
   const step=appLoadRecoveryStep(navigator.onLine,attempt,reloads);
   if(step==='retry-import'){setTimeout(()=>loadApp(attempt+1),1000*(attempt+1));return;}
   needsRecovery=true;
   const showManual=()=>renderManual();
   if(step==='reload-when-reachable'){
    // The opening screen from index.html stays visible while the site wakes up;
    // reload as soon as it answers instead of asking the visitor to retry.
    const probe=()=>fetch(`/brand/unipathway-mark.svg?wake=${Date.now()}`,{cache:'no-store'}).then(r=>r.ok);
    void waitUntilSiteAnswers(probe,ms=>new Promise(r=>setTimeout(r,ms))).then(ok=>{
     if(!ok){showManual();return;}
     sessionStorage.setItem(RELOAD_KEY,String(reloads+1));window.location.reload();
    });
    return;
   }
   showManual();
  });
 };
 const renderManual=()=>{
   renderer.render(<main className="min-h-dvh grid place-items-center bg-background p-5 text-foreground"><section className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6"><h1 className="text-2xl font-bold">UniPathway could not load</h1><p role="alert">The website could not finish opening. Please retry. Your saved lessons have not been removed.</p><button className="min-h-11 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground" onClick={()=>{sessionStorage.removeItem(RELOAD_KEY);window.location.reload();}}>Retry opening UniPathway</button></section></main>);
 };
 window.addEventListener('online',()=>{if(needsRecovery)loadApp();});
 // A loaded first-party app entry proves the origin can serve modules even when
 // navigator.onLine is a false negative (restricted networks, CI or captive portals).
 // Attempt the app first; show the saved-learning reader only if loading fails.
 loadApp();
 }
}
