import {test,expect} from '@playwright/test';
import {repositoryDemoNavigation} from '../scripts/audit-demo-navigation.mjs';
import {academicRecords,tenant,user} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';
import {KNOWN_UNIPATHWAY_ROLES} from '../src/lib/roleMembership';

/** These tests open the actual product routes. They do not use the practice
 * state machine or declare hosted authentication, real data, or mutations passed.
 * Every role has its own synthetic browser session with one membership.
 */
const inventory=repositoryDemoNavigation();
const homeRows=inventory.roles as {role:string;home:string;destinations:{path:string}[]}[];

test('the actual-dashboard test inventory covers every application role',()=>{
 expect(inventory.issues).toEqual([]);
 expect(homeRows.map(r=>r.role).sort()).toEqual([...KNOWN_UNIPATHWAY_ROLES].sort());
});

for(const row of homeRows){
 test(`actual ${row.role} dashboard shell opens with its own synthetic membership`,async({context,page},info)=>{
  test.setTimeout(60000);
  const outside:string[]=[];
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
   // This route handler is installed before academicRecords, whose narrower
   // test-only endpoint handler takes precedence. Never forward to a real API.
   outside.push(url.hostname);
   return route.abort();
  });
  const fixture=await academicRecords(context,row.role,{
   tenants:[{id:tenant,slug:'synthetic-centre',name:'Synthetic training centre',status:'active'}],
   programmes:[],modules:[],student_enrolments:[],applications:[],invoices:[],
  });
  fixture.rpc.set('get_unipathway_teaching_slots',()=>({body:[]}));
  fixture.rpc.set('get_unipathway_teaching_timesheets',()=>({body:[]}));
  fixture.rpc.set('get_my_stemcoach_centre_link',()=>({body:[]}));
  const pageErrors:string[]=[];
  page.on('pageerror',error=>pageErrors.push(error.name));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1440,height:900});
  await page.goto(row.home);
  await dismissConsent(page);
  const main=page.locator('main#dashboard-content');
  await expect(main).toBeVisible();
  await expect(main.getByRole('heading',{level:1})).toHaveCount(1);
  await expect(main.getByRole('heading',{level:1})).not.toHaveText('');
  await expect.poll(()=>new URL(page.url()).pathname).toBe(row.home);
  const sidebar=page.getByRole('navigation',{name:'Workspace navigation',exact:true});
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole('link',{name:'UniPathway dashboard home'})).toHaveAttribute('href',row.home);
  await expect(page.getByLabel('Active workspace role',{exact:true})).toHaveCount(0);
  const approvedPaths=new Set([...row.destinations.map(d=>d.path),'/workspace']);
  const links=await sidebar.getByRole('link').evaluateAll(elements=>elements.map(el=>new URL((el as HTMLAnchorElement).href).pathname));
  expect(links.length).toBeGreaterThan(0);
  expect(links.filter(path=>!approvedPaths.has(path))).toEqual([]);
  for(const width of [1440,768,390,360]){
   await page.setViewportSize({width,height:900});
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await expect(main).toBeVisible();
   if(width<1024){
    const tabs=page.getByRole('navigation',{name:'Dashboard mobile tabs',exact:true});
    await expect(tabs).toBeVisible();
    const bounds=await tabs.getByRole('link').evaluateAll(links=>links.map(el=>({height:el.getBoundingClientRect().height,visible:el.getBoundingClientRect().width>0,label:el.getAttribute('aria-label')})));
    expect(bounds.length).toBeGreaterThan(0);
    expect(bounds.every(b=>b.height>=44&&b.visible&&!!b.label)).toBe(true);
   }
   await expect(page.getByRole('button',{name:'Search workspace',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:'Workspace options',exact:true})).toBeVisible();
  }
  const opener=page.getByRole('button',{name:'Open navigation',exact:true});
  await opener.click();
  const drawer=page.getByRole('dialog',{name:'Dashboard navigation',exact:true});
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('link',{name:'UniPathway dashboard home'})).toHaveAttribute('href',row.home);
  await expect(drawer.getByRole('button',{name:'Close navigation',exact:true})).toBeFocused();
  await expect.poll(()=>main.evaluate(el=>!!el.closest('[inert]'))).toBe(true);
  await page.keyboard.press('Tab');
  await expect.poll(()=>drawer.evaluate(el=>el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect.poll(()=>main.evaluate(el=>!!el.closest('[inert]'))).toBe(false);
  expect(fixture.requests.some(r=>r.name==='user_roles')).toBe(true);
  expect(fixture.requests.some(r=>r.name==='profiles')).toBe(true);
  // A test transport must never carry an attempted table mutation through to a
  // real API. Even synthetic unexpected writes remain visible in the evidence.
  const writes=fixture.requests.filter(r=>!['GET','HEAD','OPTIONS'].includes(r.method)&&!r.pathname.includes('/rpc/')&&r.name!=='consent_records'&&!r.pathname.includes('/auth/'));
  expect(writes.map(r=>r.method+':'+r.name)).toEqual([]);
  expect(pageErrors).toEqual([]);
  await info.attach('actual-dashboard-shell-evidence',{contentType:'application/json',body:JSON.stringify({
   role:row.role,route:row.home,viewportWidths:[1440,768,390,360],
   mode:'synthetic-browser-role-shell',readWriteAcceptance:'not verified',
   unexpectedExternalRequestsBlocked:outside.length,subject:user.id,
   explicitUnavailableStates:await main.locator('[role="alert"]').count(),
  })});
 });
}

// Release-only checks. Public, unsigned static requests use a separate context
// from all local synthetic memberships. Never submit institutional data.
test('published release assets and PWA offline launch',async({request,browser})=>{
 test.setTimeout(150000);
 const origin='https://unipathway.pk';
 const worker=await request.get(origin+'/sw.js');
 expect(worker.ok()).toBeTruthy();
 const source=await worker.text();
 for(const [name,markers] of [
  ['TechLabStudio',['Difficulty','Retry exercise']],
  ['LanguageLabStudio',['Practise again','Retry save']],
  ['LabTeachingConsole',['Review queue','Screen timer','Show join details']],
 ] as const){
  const file=source.match(new RegExp('assets/'+name+'-[A-Za-z0-9_-]+[.]js'))?.[0];
  expect(file).toBeTruthy();
  const js=await request.get(origin+'/'+file);
  expect(js.ok()).toBeTruthy();
  const text=await js.text();
  for(const marker of markers)expect(text.includes(marker),marker).toBeTruthy();
  console.log('Published chunk verified',file);
 }
 const ctx=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true});
 try{
  const page=await ctx.newPage();
  await page.goto(origin+'/');
  await expect(page.locator('a[href="/login"]').first()).toBeAttached();
  page.on('console',msg=>{if(['error','warning'].includes(msg.type()))console.log('browser',msg.text().slice(0,100))});
  const status=()=>page.evaluate(async()=>{
   const r=await navigator.serviceWorker.getRegistration();
   return {active:r?.active?.state,scope:r?.scope,installing:r?.installing?.state,controller:navigator.serviceWorker.controller?.scriptURL,
    cached:!!await caches.match('/offline.html',{ignoreSearch:true}),names:await caches.keys()};
  });
  console.log('initial status',await status());
  await expect.poll(async()=> (await status()).active,{timeout:90000,intervals:[500,1000,3000]}).toBe('activated');
  console.log('activated',await status());
  await page.goto(origin+'/offline.html');
  await expect(page).toHaveTitle(/Saved learning/);
  console.log('reader status',await status());
  await expect.poll(async()=> (await status()).controller).toBe(origin+'/sw.js');
  await ctx.setOffline(true);
  const fresh=await ctx.newPage();
  await fresh.goto(origin+'/offline.html');
  await expect(fresh.locator('body')).toContainText(/saved|offline/i);
  console.log('offline cold start successful',await fresh.title());
  await page.reload();
  await expect(page).toHaveTitle(/Saved learning/);
  await expect(page.locator('body')).toContainText(/saved|offline/i);
 }finally{await ctx.close()}
});

for(const role of ['student','lecturer']){
 for(const kind of ['language','tech']){
  test('subject isolation and responsive lab controls '+role+' '+kind,async({context,page})=>{
   test.setTimeout(60000);
   await context.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
   const fixture=await academicRecords(context,role,{tenants:[{id:tenant,name:'Sample centre',slug:'synthetic-centre',status:'active'}],interactive_lab_sessions:[],interactive_lab_attempts:[]});
   fixture.overrides.set('profiles',()=>({body:{user_id:user.id,full_name:'Practice member',tenant_id:tenant}}));
   fixture.rpc.set('uni_lab_allowed',({params})=>({body:params.get('k')===kind&&params.get('persona_filter')===role}));
   const route=(subject:string)=>role==='student'?'/labs/'+subject:'/labs/teach?subject='+subject;
   await page.goto(route(kind));
   await dismissConsent(page);
   const control=role==='lecturer'?page.getByRole('heading',{name:'Open a new session'}):kind==='tech'?page.getByLabel('Difficulty'):page.getByRole('button',{name:'Dictation',exact:true});
   await expect(control).toBeVisible({timeout:14000});
   for(const width of [1440,768,390,360]){
    await page.setViewportSize({width,height:850});
    await expect(control).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),{message:kind+' '+width}).toBeLessThanOrEqual(1);
   }
   await page.goto(route(kind==='language'?'tech':'language'));
   await expect(page.getByText('Subject assignment required',{exact:true})).toBeVisible();
   await expect(control).toHaveCount(0);
  });
 }
}
