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
  if (row.role==='student' || row.role==='lecturer') {
    await expect(main.getByRole('button',{name:'My notebooks',exact:true})).toHaveCount(1);
    await main.getByRole('button',{name:'Campus services ↓',exact:true}).click();
    await expect(main.locator('#campus-services')).toBeFocused();
    await main.getByRole('button',{name:'Back to overview ↑'}).click();
    await expect(main.locator('#workspace-overview')).toBeFocused();
  }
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

test('director checks centre records and opens private module preparation for every school',async({context,page})=>{
 test.setTimeout(90000);
 await context.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 const {teachingSchools}=await import('../src/lib/schoolRoutes');
 const schools=teachingSchools.map(s=>({id:s.slug,code:s.slug,tenant_id:tenant,active:false}));
 const programmes=schools.map(s=>({id:s.id,tenant_id:tenant,course_number:'UP-SCH-'+s.code.toUpperCase(),title:'Synthetic '+s.code,status:'draft',awarding_body:'UNIPATHWAY_DRAFT',modules_count:1}));
 await academicRecords(context,'centre_director',{
   tenants:[{id:tenant,slug:'synthetic-centre',name:'Synthetic training centre',status:'active'}],
   schools,programmes,student_enrolments:[],
   course_catalogue:programmes.map(p=>({id:p.id,school_id:p.id,tenant_id:tenant,external_code:p.course_number,approval_status:'draft',active:false})),
   modules:programmes.map(p=>({id:p.id,programme_id:p.id,tenant_id:tenant,title:'Synthetic subject',code:p.course_number+'-01',status:'draft',lecturer_id:null}))
 });
 await page.goto('/director/programmes');await dismissConsent(page);
 const main=page.locator('main#dashboard-content');
 await main.getByText('Compare school records',{exact:true}).click();
 await expect(main.getByText(/12 schools · 12 matching programmes/)).toBeVisible();
 for(const width of [360,390,768,1440]){
   await page.setViewportSize({width,height:900});
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 }
 for(const s of teachingSchools){
   await main.getByRole('button',{name:s.title,exact:true}).first().click();
   await expect(main.locator('#school-filter')).toHaveValue(s.slug);
   await expect(main.getByRole("link",{name:"Open school launch plan"})).toHaveAttribute("href","/director/readiness?school="+s.slug);
   await main.getByRole('button',{name:new RegExp('Synthetic '+s.slug,'i')}).click();
   await main.getByText(/Draft lesson · Proposed Week 1/).click();
   await expect(main.getByText(/Peer check · 15 min/)).toBeVisible();
   await expect(main.getByRole('button',{name:/Assign lecturer/i})).toHaveCount(0);
 }
});

test('director can review delivery priorities and copy a scoped creator class without a release',async({context,page})=>{
 test.setTimeout(120000);
 const target='00000000-0000-4000-8000-000000001101',id='00000000-0000-4000-8000-000000001102';
 const fixture=await academicRecords(context,'centre_director',{});
 const item={id,title:'Synthetic review',count:1,revision:2,version:'2',copied:0};
 const lesson={title:'Sample topic',objective:'Explain the method',explanation:'Check the details',workedExample:'Compare two samples',activity:'Apply',lab:'Trial',quiz:'Question',revision:'Recall',reading:'Read',homework:'Reflect',slides:Array.from({length:6},(_,i)=>({title:'Sample '+(i+1),body:'Example',support:'Context'}))};
 let copied=false;
 fixture.rpc.set('uni_course_studio',r=>({body:r.body?.p_action==='modules'?{modules:[{id:target,title:'Teaching module',code:'SYN'}]}:{manager:true,admin:true,members:[],items:copied?[{id,title:'Sample topic',stage:'Draft',revision:1,mine:true}]:[]}}));
 fixture.rpc.set('oq_review_course',r=>{
  const args=r.body?.p as Record<string,unknown>;
  if(args?.target!==target||args.institution!=='unipathway')return {status:403,body:{}};
  if(args.action==='list')return {body:[item]};
  if(args.event!==id||args.ordinal!==1||args.revision!==2)return {status:409,body:{}};
  if(args.action==='copy'&&args.confirmed===true)copied=true;
  return {body:{id,target,ordinal:1,revision:2,lesson,draft:copied?id:null,at:copied?'2026-12-24T08:00:00Z':null}};
 });
 await page.setViewportSize({width:390,height:920});
 await page.goto('/director/readiness?school=technology');
 await dismissConsent(page);
 await page.getByRole('button',{name:/Delivery priorities/}).click();
 await page.getByRole('combobox',{name:'Priority',exact:true}).selectOption('all');
 await expect(page.getByRole('button',{name:/^Manage tasks for /})).toHaveCount(28);
 await page.getByRole('searchbox',{name:'Find an area'}).fill('course creator');
 await page.getByRole('link',{name:'Open Course creator',exact:true}).click();
 await page.getByRole('button',{name:'Course Content Creator',exact:true}).click();
 await page.getByLabel('Course module',{exact:true}).selectOption(target);
 await page.getByText('Review incoming classes',{exact:true}).click();
 await page.getByText('Synthetic review',{exact:true}).click();
 await page.getByText('Next slide',{exact:true}).click();
 await expect(page.getByText('Sample 2',{exact:true})).toBeVisible();
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:960});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 expect(copied).toBe(false);
 await page.getByRole('checkbox',{name:/I reviewed this class/}).check();
 await page.getByText('Copy to private draft',{exact:true}).click();
 await expect(page.getByText(/Draft reference/)).toBeVisible();
 await expect(page.getByText(/Sample topic · Draft/)).toBeVisible();
 expect(fixture.requests.filter(r=>r.name==='oq_review_course').map(r=>(r.body?.p as Record<string,unknown>).action)).toEqual(['list','read','copy','read']);
});

test('director isolates school follow-ups and downloads only the selected review rows',async({context,page})=>{
 test.setTimeout(90000);
 const title='Delivery 01 · School of Technology · School catalogue';
 const task={tenant_id:tenant,id:'private-task',title,status:'blocked',due_on:'2025-01-01',detail:'Do not export'};
 const fixture=await academicRecords(context,'centre_director',{unipathway_staff_tasks:[task]});
 await page.setViewportSize({width:360,height:920});
 await page.goto('/director/readiness');await dismissConsent(page);
 const area=page.getByRole('region',{name:'All-school follow-ups'});
 await area.getByRole('button',{name:/Review follow-ups/}).click();
 await area.getByRole('button',{name:/1.*Blocked/}).click();
 await expect(area.getByText('School catalogue',{exact:true})).toBeVisible();
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:920});
  expect(await area.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 }
 const download=page.waitForEvent('download');
 await area.getByRole('button',{name:'Export filtered CSV'}).click();
 const file=await download;
 const csv=await (await import('node:fs/promises')).readFile(await file.path(),'utf8');
 expect(csv.split('\r\n')).toHaveLength(2);
 expect(csv).toContain('School of Technology');
 expect(csv).not.toContain('private-task');
 expect(csv).not.toContain('Do not export');
 await area.getByLabel('Filter schools').selectOption('aviation');
 await expect(area.getByText(/0 matching school areas/)).toBeVisible();
 await expect(area.getByRole('button',{name:'Export filtered CSV'})).toBeDisabled();
 await area.getByLabel('Filter schools').selectOption('technology');
 await area.getByRole('button',{name:'Review tasks'}).click();
 await expect(page.getByRole('dialog').getByRole('heading',{name:title,exact:true}).first()).toBeVisible();
 expect(fixture.requests.filter(r=>r.name==='unipathway_staff_tasks'&&r.method!=='GET'&&r.method!=='OPTIONS')).toHaveLength(0);
});
