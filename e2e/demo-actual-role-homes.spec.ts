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
 await page.getByRole('button',{name:'Check all classes'}).click();
 await expect(page.getByRole('list',{name:'Edition classes'})).toContainText('No copy');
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
 expect(fixture.requests.filter(r=>r.name==='oq_review_course').map(r=>(r.body?.p as Record<string,unknown>).action)).toEqual(['list','read','read','copy','read']);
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

test('director opens operational records for every school and checks the creator destination',async({context,page})=>{
 test.setTimeout(150000);
 await page.emulateMedia({reducedMotion:'reduce'});
 const {teachingSchools}=await import('../src/lib/schoolRoutes');
 const programmes=teachingSchools.map(({slug})=>({id:slug,tenant_id:tenant,course_number:'UP-SCH-'+slug.toUpperCase(),title:'Synthetic '+slug,status:'draft',awarding_body:'UNIPATHWAY_DRAFT',level:'Test'}));
 const modules=programmes.map(p=>({id:p.id+'-01',programme_id:p.id,tenant_id:tenant,title:'Sample '+p.id,lecturer_id:null,code:p.course_number+'-01',status:'draft'}));
 const proposals=modules.map((m,i)=>({tenant_id:tenant,module_id:m.id,programme_id:m.programme_id,
  programme_code:programmes[i].course_number,proposed_on:'2027-01-11',start_time:'09:00',end_time:'10:30',room:'Lab A'}));
 const fixture=await academicRecords(context,'centre_director',{programmes,modules,uni_teaching_review_queue:proposals,
 schools:programmes.map(p=>({id:p.id,code:p.id,tenant_id:tenant,active:false})),
 course_catalogue:programmes.map(p=>({id:p.id,school_id:p.id,tenant_id:tenant,external_code:p.course_number,approval_status:'draft',active:false}))});
 const totals={mailboxes:0,archived:0,enquiries:3,receipts:2,applicants:16,credentials:0,schools:0,catalogue:0,accreditation:0,creators:0,roles:2,checks:42,pending:42,accounts:0,templates:0,imports:0,marks:0,moderation:0,guardian:0,reports:0,audio_api:1,employers:0,opportunities:0,offers:0,seats:0,fund:0,franchise:0,lab_health:0};
 const summary=programmes.map(p=>({code:p.course_number,modules:1,active:0,published:0,staffed:0,specs:0,rights:0,briefs:0,registers:0,timetabled:0,drafts:0,copies:0,proposals:1,exams:0,curriculum:0,placements:0}));
 let mismatch=false;
 fixture.rpc.set('uni_delivery_evidence',()=>({body:{site:'unipathway',tenant:mismatch?'other':tenant,totals,programmes:summary}}));
 fixture.rpc.set('uni_course_studio',()=>({body:{modules}}));
 await page.setViewportSize({width:390,height:900});
 await page.goto('/director/readiness');await dismissConsent(page);
 const records=page.getByRole('region',{name:'Operational records'});
 const plan=page.getByRole('region',{name:'Operational work',exact:true});
 for(const {slug} of teachingSchools){
 await plan.getByRole('combobox',{name:'School',exact:true}).selectOption(slug);
 const delivery=records.getByRole('button',{name:/Delivery records/});
 await expect(delivery).toContainText(teachingSchools.find(s=>s.slug===slug)!.title);
 await delivery.click();
 await records.getByRole('button',{name:'Review programme gaps'}).click();
 await expect(records.getByText('Mapped programmes · 1 / Private catalogue drafts · 1')).toBeVisible();
 await records.getByRole('combobox',{name:'Preparation filter'}).selectOption('Proposed sessions');
 await records.locator('summary').filter({hasText:'Synthetic '+slug}).click();
 await expect(records.getByRole('link',{name:'Prepare course',exact:true})).toHaveAttribute('href','/director/course-content?programme='+slug);
 await records.getByRole('button',{name:'Review modules and timetable'}).click();
 const review=records.getByRole('region',{name:'Operations for UP-SCH-'+slug.toUpperCase()});
 await expect(review.getByText('Sample '+slug,{exact:true})).toBeVisible();
 await expect(review.getByText(/11 potential overlaps/)).toBeVisible();
 await expect(review.getByRole('link',{name:'Review private lesson in creator'})).toHaveAttribute('href','/director/course-content?programme='+slug+'&proposal='+slug+'-01');
 if(slug===teachingSchools[0].slug){
  for(const [level,label,target] of [['P0','Teaching team','/office/recruitment-evidence'],['P1','Classroom equipment','/director/classroom-devices'],['P2','Employer placements','/director/placements']]){
   await review.getByRole('button',{name:level,exact:true}).click();
   await expect(review.getByRole('link',{name:'Open '+label.toLowerCase()})).toHaveAttribute('href',target);
   await review.getByRole('button',{name:'Follow-ups for '+label}).click();
   await expect(page.getByRole('dialog').getByRole('heading',{name:level+' · UP-SCH-'+slug.toUpperCase()+' · '+label}).first()).toBeVisible();
   await page.getByRole('dialog').getByRole('button',{name:'New task'}).click();
   await expect(page.getByRole('dialog').getByLabel('Instructions')).toHaveValue(new RegExp(target));
   await page.keyboard.press('Escape');
   await expect(page.getByRole('dialog')).toHaveCount(0);
  }
 }
 await records.getByRole('button',{name:'All (16)',exact:true}).click();
 await expect(records.locator('article')).toHaveCount(16);
 await expect(records.getByText('16 new applications to review',{exact:true})).toBeVisible();
 await expect(records.getByText('42 acceptance checks pending',{exact:true})).toBeVisible();
 await records.getByRole('button',{name:'Refresh records'}).click();
 await expect(records.getByRole('button',{name:'Refresh records'})).toBeEnabled();
 await expect(review.getByText('Sample '+slug,{exact:true})).toBeVisible();
 await expect(records.getByRole('link',{name:'Study enquiries'})).toHaveAttribute('href','/director/admissions?source=study&area='+slug);
 await expect(records.getByRole('link',{name:'Course creator'})).toHaveAttribute('href','/director/course-content?school='+slug);
 }
 for(const width of [360,768,1440]){
 await page.setViewportSize({width,height:900});
 expect(await records.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 }
 expect(fixture.requests.filter(r=>['unipathway_staff_tasks','scheduled_lectures','uni_teaching_review_queue'].includes(r.name)&&!['GET','OPTIONS'].includes(r.method))).toHaveLength(0);
 mismatch=true;
 await records.getByRole('button',{name:'Refresh records'}).click();
 await expect(records.getByRole('alert')).toBeVisible();
 await expect(records.locator('article')).toHaveCount(0);
 mismatch=false;
 await records.getByRole('button',{name:'Refresh records'}).click();
 await records.getByRole('link',{name:'Course creator'}).click();
 await page.getByRole('button',{name:'Course Content Creator',exact:true}).click();
 const select=page.getByRole('combobox',{name:'Course module',exact:true});
 await expect(select.locator('option')).toHaveCount(2);
 await expect(select.locator('option').last()).toHaveAttribute('value',modules.at(-1)!.id);
 expect(fixture.requests.filter(r=>r.name==='uni_course_studio').map(r=>r.body?.p_action)).toEqual(['modules']);
});

test('academic director can prepare January content without booking, approving or saving',async({context,page})=>{
 test.setTimeout(90000);
 const p={id:'p',tenant_id:tenant,course_number:'UP-L3-ACC',status:'active',awarding_body:'IAB',title:'Accounting',modules_count:1};
 const m={id:'m',tenant_id:tenant,programme_id:p.id,code:'ACC301',title:'Bookkeeping',status:'active',lecturer_id:null};
 const fixture=await academicRecords(context,'centre_director',{programmes:[p],modules:[m],student_enrolments:[],scheduled_lectures:[],unipathway_lessons:[],
 uni_teaching_review_queue:[{batch:'jan-2027-v1',tenant_id:tenant,programme_id:p.id,module_id:m.id,programme_code:p.course_number,module_code:m.code,module_title:m.title,
 lesson_sections:Array.from({length:5},(_,i)=>({label:['Opening · 10 min','Tutor key','Worked solution · 10 min','Evidence to retain','Exit ticket · 10 min'][i],text:'Synthetic example '+i})),room:'MAIN20',capacity:20,proposed_on:'2027-01-04',start_time:'09:00:00',end_time:'10:30:00'}]});
 fixture.rpc.set('uni_course_studio',r=>({body:r.body?.p_action==='modules'?{modules:[m]}:{admin:true,manager:true,items:[],members:[]}}));
 await page.setViewportSize({width:390,height:900});
 await page.goto('/director/programmes?school=finance');await dismissConsent(page);
 const panel=page.getByRole('region',{name:'Private teaching review'});
 await panel.getByText('Review lesson drafts').click();
 await panel.locator('summary').filter({hasText:'ACC301'}).first().click();
 await panel.getByRole('link',{name:'Prepare in course creator'}).click();
 await page.getByRole('button',{name:'Course Content Creator',exact:true}).click();
 await page.getByRole('combobox',{name:'Course module',exact:true}).selectOption('m');
 await page.getByRole('button',{name:'Preview proposed lesson'}).click();
 await page.getByRole('button',{name:'Prepare unsaved draft'}).click();
 await expect(page.getByLabel('Course material',{exact:true})).toHaveValue(/Synthetic example 4/);
 await expect(page.getByLabel('Course material',{exact:true})).not.toHaveValue(/MAIN20|2027-01-04|Synthetic example [123]/);
 expect(fixture.requests.filter(r=>r.name==='uni_course_studio').map(r=>r.body?.p_action)).toEqual(['modules','view']);
 expect(fixture.requests.filter(r=>['scheduled_lectures','uni_teaching_review_queue','unipathway_lessons'].includes(r.name)&&!['GET','OPTIONS','HEAD'].includes(r.method))).toEqual([]);
});

test('director collects centre evidence without saving decisions or assigning staff',async({context,page})=>{
 test.setTimeout(120000);
 const keys=['teams_classroom_smoke_test','course_materials_approved','cloud_lab_lifecycle_e2e'];
 const fixture=await academicRecords(context,'centre_director',{
 production_readiness_checks:keys.map((check_key,i)=>({id:'check-'+i,tenant_id:tenant,check_key,category:'Launch',revision:1,status:'pending',notes:null,checked_at:null,checked_by:null,evidence_reference:null,valid_until:null})),
 unipathway_staff_tasks:[]});
 await page.setViewportSize({width:360,height:900});
 await page.goto('/director/readiness',{timeout:60000});
 await page.getByRole('dialog',{name:'Cookie preferences'}).waitFor({state:'visible',timeout:45000});
 await dismissConsent(page);
 await page.getByText('Collect launch evidence · 3 outstanding').click();
 await page.getByLabel('Evidence view').selectOption('mandatory');
 await expect(page.getByText('Showing 2 of 3 registered checks')).toBeVisible();
 await page.getByLabel('Find a check').fill('Teams classroom');
 await expect(page.getByText('Showing 1 of 3 registered checks')).toBeVisible();
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.getByLabel('Evidence area').evaluate(el=>{const card=el.closest('details')!;return card.scrollWidth-card.clientWidth})).toBeLessThanOrEqual(1);
 }
 await page.getByRole('button',{name:'Review record for teams classroom smoke test'}).click();
 await expect(page.locator('#readiness-check-check-0 summary')).toBeFocused();
 await page.getByRole('button',{name:'Evidence tasks for teams classroom smoke test'}).click();
 await expect(page.getByRole('dialog').getByText('Evidence · teams classroom smoke test',{exact:true}).first()).toBeVisible();
 expect(fixture.requests.filter(r=>/readiness|staff_tasks/.test(r.name)&&!['GET','OPTIONS'].includes(r.method))).toHaveLength(0);
});

test('director reviews required connections without activating a provider',async({context,page})=>{
 test.setTimeout(140000);
 const keys=['institutional_payments','microsoft_education','payment_gateway','institutional_email','microsoft_entra_graph','stemcoach_sso','stemcoach_progress_sync'];
 const fixture=await academicRecords(context,'centre_director',{
 production_integrations:keys.map((integration_key,i)=>({id:'provider-'+i,tenant_id:tenant,integration_key,category:'Launch',required_for_launch:true,status:'not_configured',last_error:'private provider message',last_health_at:null})),
 unipathway_staff_tasks:[]});
 await page.setViewportSize({width:360,height:900});
 await page.goto('/director/readiness',{timeout:60000});
 await page.getByRole('dialog',{name:'Cookie preferences'}).waitFor({state:'visible',timeout:45000});
 await dismissConsent(page);
 await page.getByText('Required connections · 0 of 7 current').click();
 const inspect=page.getByRole('button',{name:'Inspect StemCoach sign-in'});
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  expect(await inspect.evaluate(el=>{const area=el.closest('details')!;return area.scrollWidth-area.clientWidth})).toBeLessThanOrEqual(1);
 }
 await inspect.click();
 await expect(page.locator('#readiness-integration-provider-5')).toBeFocused();
 await page.getByRole('button',{name:'Follow up on StemCoach sign-in'}).click();
 await expect(page.getByRole('dialog').getByText('Connection · StemCoach sign-in',{exact:true}).first()).toBeVisible();
 await expect(page.getByText('private provider message')).toHaveCount(0);
 expect(fixture.requests.filter(r=>/health|integrations|staff_tasks/.test(r.name)&&!['GET','OPTIONS'].includes(r.method))).toHaveLength(0);
});

for(const width of [1366,390]){
 test(`lower workspace navigation stays in view and Back restores dashboard at ${width}px`,async({context,page})=>{
  test.setTimeout(90000);
  await context.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  await academicRecords(context,'student',{programmes:[],modules:[],student_enrolments:[]});
  await page.setViewportSize({width,height:720});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(homeRows.find(r=>r.role==='student')!.home);
  await dismissConsent(page);
  const main=page.locator('#dashboard-content');
  await expect(main).toBeVisible();
  const open=async()=>{if(width<1024) await page.getByRole('button',{name:'Open navigation',exact:true}).click()};
  await page.evaluate(()=>window.scrollTo({top:560,behavior:'instant'}));
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(400);
  await open();
  const nav=page.getByRole('navigation',{name:'Workspace navigation'});
  const lower=nav.locator('a[href="/student/library"]');
  await lower.evaluate(el=>{el.closest('details')!.open=true;el.scrollIntoView({block:'center',behavior:'instant'})});
  await expect.poll(()=>nav.evaluate(el=>el.scrollTop)).toBeGreaterThan(20);
  await lower.click();
  await expect(page).toHaveURL(/\/student\/library$/);
  await expect(main).toBeVisible();
  await open();
  await expect(lower).toBeInViewport({ratio:0.9});
  await expect(lower).toHaveAttribute('aria-current','page');
  await expect.poll(()=>nav.evaluate(el=>el.scrollTop)).toBeGreaterThan(20);
  if(width<1024) await page.keyboard.press('Escape');
  await page.goBack();
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(400);
 });
}

test('0478 opens only the dedicated private module and checks every held class without copying',async({context,page})=>{
 test.setTimeout(90000);
 const target='00000000-0000-4000-8000-000000001201',event='00000000-0000-4000-8000-000000001202';
 const title='Cambridge IGCSE Computer Science 0478';
 const modules=[{id:target,title,code:'UP-SCH-TUITION-0478'},{id:'other',title:'Class 9 STEM',code:'UP-SCH-TUITION-01'}]
  .map(m=>({...m,tenant_id:tenant,programme_id:'tuition',lecturer_id:null,status:'draft'}));
 const fixture=await academicRecords(context,'centre_director',{programmes:[{tenant_id:tenant,id:'tuition',course_number:'UP-SCH-TUITION',title:'Tuition',awarding_body:'UNIPATHWAY_DRAFT',level:'Planning',status:'draft'}],modules});
 fixture.rpc.set('uni_course_studio',r=>({body:r.body?.p_action==='modules'?{modules}:{manager:true,admin:true,members:[],items:[]}}));
 const lesson={objective:'Explain',explanation:'Study',workedExample:'Compare',activity:'Apply',lab:'Trial',quiz:'Quiz',revision:'Review',reading:'Notes',homework:'Reflect',slides:Array.from({length:6},(_,i)=>({title:'Slide '+i,body:'Example',support:'Context'}))};
 fixture.rpc.set('oq_review_course',r=>{
  const args=r.body?.p as Record<string,unknown>;
  if(args.target!==target||args.institution!=='unipathway')return {status:403,body:{}};
  if(args.action==='list')return {body:[{id:event,title,version:'1',revision:1,count:10,copied:0,identityHold:true}]};
  if(args.action!=='read'||args.event!==event)return {status:409,body:{}};
  return {body:{id:event,ordinal:args.ordinal,revision:1,draft:null,at:null,lesson:{...lesson,title:'Class '+args.ordinal}}};
 });
 await page.goto('/director/course-content?programme=tuition&unit='+target);
 await dismissConsent(page);
 await page.getByRole('button',{name:'Course Content Creator',exact:true}).click();
 const select=page.getByLabel('Course module',{exact:true});
 await expect(select.locator('option')).toHaveCount(2);
 await select.selectOption(target);
 await page.getByText('Review incoming classes',{exact:true}).click();
 await page.getByText('Identity hold · review only',{exact:true}).click();
 await expect(page.getByText(/Course identity review pending/)).toBeVisible();
 await page.getByText('Check all classes',{exact:true}).click();
 await expect(page.getByText('10 classes · 60 slides · 10 without a local copy')).toBeVisible();
 await page.getByText('10. Class 10',{exact:true}).click();
 await expect(page.getByText('Class 10',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Copy to private draft'})).toBeDisabled();
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:920});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 expect(fixture.requests.filter(r=>r.name==='oq_review_course').map(r=>(r.body?.p as Record<string,unknown>).action)).toEqual(['list',...Array(12).fill('read')]);
});
