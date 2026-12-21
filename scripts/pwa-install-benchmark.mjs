// Run against immutable local production builds; never a production URL.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {performance} from 'node:perf_hooks';
import {chromium} from '@playwright/test';

const [baselineDir,candidateDir]=process.argv.slice(2);
assert(baselineDir&&candidateDir,'Usage: node scripts/pwa-install-benchmark.mjs BASE_DIST CANDIDATE_DIST');
const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rate=200000; // 1.6 Mbit/s aggregate, raw body bytes (no HTTP compression).
async function serve(directory){
 const root=resolve(directory);
 let next=0,throttle=true,failOffline=false,failed=0;
 const traffic=[];
 const server=createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   if(pathname==='/__pwa_probe'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><title>Local PWA measurement</title>');return;}
   if(pathname==='/private-account'||pathname.startsWith('/api/')||pathname.startsWith('/storage/')){
    res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'private, no-store'});res.end('synthetic private response');return;
   }
   if(failOffline&&pathname==='/offline.html'){failOffline=false;failed++;res.writeHead(503,{'Cache-Control':'no-store'});res.end('simulated interrupted install');return;}
   let file=resolve(root,'.'+pathname);
   if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
   try{if((await stat(file)).isDirectory())file=resolve(file,'index.html');await stat(file);}
   catch{if(extname(pathname)){res.writeHead(404);res.end();return;}file=resolve(root,'index.html');}
   const body=await readFile(file);
   const start=performance.now();
   if(throttle){
    // Serialize byte delivery on a shared constrained link, with overlapping
    // 100 ms request latency. This also throttles service-worker fetches.
    const finish=Math.max(next,start+100)+body.length/rate*1000;
    next=finish;await sleep(Math.max(0,finish-performance.now()));
   }
   if(res.destroyed)return;
   res.writeHead(200,{'Content-Type':type[extname(file)]||'application/octet-stream','Content-Length':body.length,'Cache-Control':'no-store'});
   res.end(body);
   traffic.push({path:pathname,bytes:body.length,ms:Math.round(performance.now()-start)});
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {origin:'http://127.0.0.1:'+server.address().port,traffic,stopThrottle:()=>{throttle=false;},interrupt:()=>{failOffline=true;},failed:()=>failed,close:()=>new Promise(r=>{server.closeAllConnections();server.close(r);})};
}
async function poll(fn,limit=180000){
 const start=performance.now();
 while(performance.now()-start<limit){const result=await fn();if(result)return result;await sleep(250);}
 throw Error('Condition not satisfied within '+limit+' ms');
}
async function measure(browser,directory,label){
 const s=await serve(directory),ctx=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'allow'});
 try{
  const page=await ctx.newPage();
  await page.goto(s.origin+'/__pwa_probe');
  if(label==='candidate')await page.evaluate(async()=>{
   for(const name of ['supabase-api','images-cache','app-navigations']){const cache=await caches.open(name);await cache.put('/private-account',new Response('synthetic old private response'));}
   await new Promise((resolve,reject)=>{const req=indexedDB.open('unipathway-lesson-packs',2);req.onupgradeneeded=()=>{req.result.createObjectStore('packs',{keyPath:'key'});req.result.createObjectStore('materials',{keyPath:'key'});};req.onsuccess=()=>{req.result.close();resolve();};req.onerror=reject;});
  });
  const start=performance.now();
  await page.evaluate(()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}));
  await poll(()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.active?.state==='activated'&&!!navigator.serviceWorker.controller;}));
  const elapsed=Math.round(performance.now()-start);
  const inventory=await page.evaluate(async()=>{
   const names=await caches.keys();const keys=[];
   for(const name of names.filter(n=>n.startsWith('workbox-precache-')))for(const request of await (await caches.open(name)).keys())keys.push(new URL(request.url).pathname);
   return {names,keys};
  });
  const bodies=s.traffic.reduce((n,t)=>n+t.bytes,0);
  const report={label,activationMs:elapsed,requests:s.traffic.length,bodyBytes:bodies,precacheEntries:inventory.keys.length,largest:[...s.traffic].sort((a,b)=>b.bytes-a.bytes).slice(0,10),slowest:[...s.traffic].sort((a,b)=>b.ms-a.ms).slice(0,5)};
  console.log(JSON.stringify(report,null,2));
  assert(inventory.keys.includes('/offline.html'));
  if(label==='candidate'){
   assert(bodies<2.2*1024*1024,'cold worker traffic exceeds 2.2 MiB');
   assert(inventory.keys.length<=100,'too many blocking precache entries');
   assert(!inventory.keys.some(k=>/\/(?:TechLabStudio|LanguageLabStudio|LabTeachingConsole|FinanceDashboard|AdmissionsCRM)-/.test(k)),'unrelated private workspace code precached');
   assert(!inventory.names.some(n=>['supabase-api','images-cache','app-navigations'].includes(n)),'legacy response cache survived activation');
   assert(await page.evaluate(async()=> (await indexedDB.databases()).some(d=>d.name==='unipathway-lesson-packs')),'saved learning database removed');
   // Probe private requests and navigations without real credentials.
   await page.evaluate(async()=>{await fetch('/api/private.png');await fetch('/storage/v1/object/authenticated/private.png');});
   await page.goto(s.origin+'/private-account');
   assert.match(await page.locator('body').innerText(),/synthetic private response/);
   assert(await page.evaluate(async()=>!(await caches.match('/private-account'))&&!(await caches.match('/api/private.png'))&&!(await caches.match('/storage/v1/object/authenticated/private.png'))));
   await ctx.setOffline(true);
   const fresh=await ctx.newPage();
   await fresh.goto(s.origin+'/offline.html');
   await fresh.getByRole('heading',{name:'Saved learning',exact:true}).waitFor();
   await fresh.getByText(/No current offline access is saved/).waitFor();
   await fresh.reload();
   await fresh.getByRole('heading',{name:'Saved learning',exact:true}).waitFor();
   await fresh.goto(s.origin+'/student');
   await fresh.getByRole('heading',{name:'Saved learning',exact:true}).waitFor();
   assert.equal(await fresh.getByText(/No current offline access is saved/).count(),1);
   assert(await fresh.evaluate(async()=>!(await caches.match('/student'))));
   await ctx.setOffline(false);
   s.stopThrottle();
   await fresh.goto(s.origin+'/login');
   await poll(async()=>!(await fresh.getByRole('heading',{name:'Saved learning',exact:true}).count()),30000);
   console.log('Candidate cold offline launch, reload, protected-route fallback, reconnect and private-cache checks passed');
  }
  return report;
 }finally{await ctx.close();await s.close();}
}
async function retryInstall(browser){
 const s=await serve(candidateDir),ctx=await browser.newContext({serviceWorkers:'allow'});
 try{
  s.interrupt();
  const page=await ctx.newPage();await page.goto(s.origin+'/__pwa_probe');
  await page.evaluate(()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}));
  await poll(()=>s.failed()===1);
  await poll(()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return !r||(!r.installing&&!r.active);}));
  assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),false,'failed install must not report a controller');
  await page.evaluate(()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}));
  await poll(()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.active?.state==='activated'&&!!navigator.serviceWorker.controller;}));
  await ctx.setOffline(true);
  await page.goto(s.origin+'/offline.html');
  await page.getByRole('heading',{name:'Saved learning',exact:true}).waitFor();
  console.log('Interrupted first install: no false readiness, successful retry and offline reader passed');
 }finally{await ctx.close();await s.close();}
}
const browser=await chromium.launch({args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost']});
try{
 const base=await measure(browser,baselineDir,'baseline'),candidate=await measure(browser,candidateDir,'candidate');
 assert(candidate.bodyBytes<base.bodyBytes*0.35,'candidate did not reduce cold-install body bytes by at least 65%');
 assert(candidate.activationMs<base.activationMs,'candidate activation did not improve');
 await retryInstall(browser);
 console.log('PWA measurement and recovery gates passed');
}finally{await browser.close();}
