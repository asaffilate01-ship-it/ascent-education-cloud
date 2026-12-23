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
