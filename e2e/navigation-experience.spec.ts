import {expect,test,type BrowserContext,type Page,type TestInfo} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {academicRecords,tenant,user,type Row} from './support/syntheticAcademicRecords';
import {dismissConsent,inspectLayouts as captureLayouts} from './support/layoutEvidence';

const programmeId='00000000-0000-4000-8000-000000000101';
const moduleId='00000000-0000-4000-8000-000000000201';
const moduleTitle='Programming and problem solving';
const tables:Record<string,Row[]>={
  programmes:[{id:programmeId,tenant_id:tenant,title:'Level 4 Diploma in Computing',awarding_body:'OTHM',level:'4',status:'active'}],
  modules:[
    {id:moduleId,programme_id:programmeId,tenant_id:tenant,lecturer_id:user.id,title:moduleTitle,code:'COMP401',status:'active'},
    {id:'00000000-0000-4000-8000-000000000202',programme_id:programmeId,tenant_id:tenant,lecturer_id:user.id,title:'Database design and development',code:'COMP402',status:'active'},
  ],
  student_enrolments:[{id:'00000000-0000-4000-8000-000000000301',tenant_id:tenant,student_id:user.id,programme_id:programmeId,status:'active'}],
  unipathway_lessons:[{id:'00000000-0000-4000-8000-000000000401',tenant_id:tenant,module_id:moduleId,title:'Plan a solution with pseudocode',position:1,status:'published',revision:1}],
  invoices:[{id:'00000000-0000-4000-8000-000000000501',tenant_id:tenant,amount:50000,paid:25000,status:'overdue',type:'tuition',issued_date:'2026-11-01'}],
  applications:[{id:'00000000-0000-4000-8000-000000000601',tenant_id:tenant,stage:'applied'}],
};

/** Every backend record is synthetic, and unexpected external requests are blocked. */
async function isolatedContext(context:BrowserContext){
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
    if(url.hostname==='unipathway-browser-ci.invalid')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'});
    return route.abort();
  });
}
async function workspaceRecords(context:BrowserContext,role:string,records=tables){
  await isolatedContext(context);
  const fixture=await academicRecords(context,role,structuredClone(records));
  fixture.rpc.set('get_unipathway_teaching_slots',()=>({body:[]}));
  fixture.rpc.set('get_unipathway_teaching_timesheets',()=>({body:[]}));
  fixture.rpc.set('get_my_stemcoach_centre_link',()=>({body:[]}));
  return fixture;
}
function expectReadOnly(fixture:Awaited<ReturnType<typeof workspaceRecords>>){
  const writes=fixture.requests.filter(r=>!['GET','HEAD','OPTIONS'].includes(r.method)&&
    !['ensure_my_account','get_unipathway_teaching_slots','get_unipathway_teaching_timesheets','get_my_stemcoach_centre_link','consent_records'].includes(r.name));
  expect(writes.map(r=>`${r.method}:${r.name}`),'Browsing must not create teaching, assessment, finance or enrolment records').toEqual([]);
}
async function lightMobile(page:Page){
  await page.setViewportSize({width:390,height:1000});
  await page.evaluate(()=>{document.documentElement.classList.remove('dark');document.documentElement.style.fontSize='';window.scrollTo(0,0);});
}
async function singleMain(page:Page){
  await expect(page.getByRole('main')).toHaveCount(1);
  const skip=page.getByRole('link',{name:'Skip to content',exact:true});
  await skip.focus();await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
}
async function smallCapture(page:Page,info:TestInfo,name:string){
  await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true,animations:'disabled'});
}
async function mobileLabelsFit(page:Page){
  await expect.poll(()=>page.locator('.mobile-tab-items a span').evaluateAll(labels=>labels.flatMap(label=>{
    const range=document.createRange();range.selectNodeContents(label);
    const fragments=[...range.getClientRects()],link=label.closest('a')!.getBoundingClientRect();
    return fragments.some(text=>text.left<link.left-1||text.right>link.right+1)||(!/\s/.test(label.textContent||'')&&fragments.length>1)?[{label:label.textContent,text:fragments.map(rect=>({left:rect.left,right:rect.right})),link:{left:link.left,right:link.right}}]:[];
  }))).toEqual([]);
}
async function inspectLayouts(page:Page,info:TestInfo,name:string){
  await captureLayouts(page,info,name);
  // Enlarged text can collide inside a bar without increasing document width.
  for(const width of [360,390,768]){
    await page.setViewportSize({width,height:1000});await mobileLabelsFit(page);
    if(width===360)await page.screenshot({path:info.outputPath(`${name}-dark-200-360-viewport.png`),animations:'disabled'});
  }
}
async function workspaceControls(page:Page,role:string,info:TestInfo){
  await lightMobile(page);
  const options=page.getByRole('button',{name:'Workspace options',exact:true});
  await options.click();
  const menu=page.getByRole('menu');
  await expect(menu.getByRole('menuitem',{name:'All services',exact:true})).toHaveAttribute('href','/workspace');
  if(role==='student')await expect(menu.getByRole('menuitem',{name:'Saved learning',exact:true})).toHaveAttribute('href','/student/downloads');
  await menu.getByRole('menuitem',{name:'Switch to dark mode',exact:true}).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await options.click();
  await page.setViewportSize({width:360,height:1000});
  await page.evaluate(async()=>{
    document.documentElement.style.fontSize='32px';await document.fonts.ready;
    let previous='',stable=0;
    for(let frame=0;frame<30&&stable<3;frame++){
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      const tabs=document.querySelector('.mobile-tab-items')!;
      const layout=[...tabs.children].map(child=>{const bounds=child.getBoundingClientRect();return `${bounds.left}:${bounds.top}:${bounds.width}`;}).join('|');
      stable=layout===previous?stable+1:0;previous=layout;
    }
  });
  const tabLayout=JSON.stringify(await page.evaluate(()=>{
    const bar=document.querySelector('nav[aria-label="Dashboard mobile tabs"]')!,tabs=bar.querySelector('.mobile-tab-items')!;
    return {rootFont:getComputedStyle(document.documentElement).fontSize,width:bar.getBoundingClientRect().width,display:getComputedStyle(tabs).display,wrap:getComputedStyle(tabs).flexWrap,items:[...tabs.children].map(child=>({label:child.textContent,flex:getComputedStyle(child).flex,minInlineSize:getComputedStyle(child).minInlineSize,bounds:child.getBoundingClientRect().toJSON()}))};
  }),null,2);
  const tabLayoutPath=info.outputPath(`${role}-enlarged-tab-layout.json`);
  await writeFile(tabLayoutPath,tabLayout);
  await info.attach(`${role}-enlarged-tab-layout`,{contentType:'application/json',path:tabLayoutPath});
  await mobileLabelsFit(page);
  await expect.poll(()=>menu.evaluate(element=>{const bounds=element.getBoundingClientRect();return bounds.left>=0&&bounds.right<=innerWidth+1;})).toBe(true);
  await page.screenshot({path:info.outputPath(`${role}-workspace-options-dark-200-360.png`),animations:'disabled'});
  if(role==='student'){
    await page.keyboard.press('Escape');
    const notifications=page.getByRole('button',{name:'Notifications',exact:true});
    await notifications.click();
    const recent=page.getByRole('dialog',{name:'Recent notifications',exact:true});
    await expect(recent.getByText('No notifications',{exact:true})).toBeVisible();
    await expect(recent.getByRole('button',{name:'Close notifications',exact:true})).toBeFocused();
    await expect.poll(()=>recent.evaluate(element=>{const bounds=element.getBoundingClientRect();return bounds.left>=0&&bounds.right<=innerWidth+1;})).toBe(true);
    await expect.poll(()=>recent.getByRole('heading',{name:'Recent notifications',exact:true}).evaluate(heading=>{
      const node=heading.firstChild!,start=(node.textContent||'').indexOf('notifications');
      const range=document.createRange();range.setStart(node,start);range.setEnd(node,start+'notifications'.length);
      return range.getClientRects().length;
    })).toBe(1);
    await page.screenshot({path:info.outputPath('student-notifications-dark-200-360.png'),animations:'disabled'});
    await page.keyboard.press('Escape');await expect(recent).toHaveCount(0);await expect(notifications).toBeFocused();
    await options.click();
  }
  await menu.getByRole('menuitem',{name:'Switch to light mode',exact:true}).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await lightMobile(page);
  await options.click();await page.keyboard.press('Escape');await expect(options).toBeFocused();
  await expect(menu).toHaveCount(0);

  const opener=page.getByRole('button',{name:'Open navigation',exact:true});
  await opener.click();
  const drawer=page.getByRole('dialog',{name:'Dashboard navigation',exact:true});
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('button',{name:'Close navigation',exact:true})).toBeFocused();
  await expect.poll(()=>page.locator('#dashboard-content').evaluate(el=>!!el.closest('[inert]'))).toBe(true);
  await expect.poll(()=>page.locator('nav[aria-label="Dashboard mobile tabs"]').evaluate(el=>!!el.closest('[inert]'))).toBe(true);
  const pageSearch=drawer.getByRole('searchbox',{name:'Find a page',exact:true});
  await pageSearch.fill('zz-no-synthetic-page');
  await expect(drawer.getByText('No matching pages. Try another name.',{exact:true})).toBeVisible();
  await drawer.getByRole('button',{name:'Clear page search',exact:true}).click();
  await expect(pageSearch).toBeEmpty();await expect(pageSearch).toBeFocused();
  await drawer.getByRole('link',{name:role==='student'?'Today':'Overview',exact:true}).click();
  await expect(drawer).toHaveCount(0);
  await opener.click();await expect(drawer).toBeVisible();
  await page.setViewportSize({width:1440,height:1000});
  await expect(drawer).toHaveCount(0);
  await page.setViewportSize({width:390,height:1000});
  await expect(page.getByRole('dialog',{name:'Dashboard navigation',exact:true})).toHaveCount(0);
  await opener.click();await page.keyboard.press('Escape');await expect(opener).toBeFocused();
  await expect.poll(()=>page.locator('#dashboard-content').evaluate(el=>!!el.closest('[inert]'))).toBe(false);
  const mobileTabs=page.getByRole('navigation',{name:'Dashboard mobile tabs',exact:true});
  await expect(mobileTabs.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(mobileTabs.getByRole('link',{name:'Home',exact:true})).toHaveAttribute('aria-current','page');
  await smallCapture(page,info,`${role}-mobile-shell`);
}

test('public discovery has one content landmark, reachable filters and menus that return focus',async({context,page},info)=>{
  test.setTimeout(150_000);await isolatedContext(context);await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');await dismissConsent(page);await expect(page.getByRole('heading',{level:1})).toContainText('Learn online.');
  await singleMain(page);await inspectLayouts(page,info,'experience-home');
  await lightMobile(page);await page.goto('/study');await singleMain(page);
  const search=page.getByRole('searchbox',{name:'Search subjects and training',exact:true});
  await expect(search).toBeVisible();
  await expect(page.getByRole('heading',{name:'Our first courses',exact:true})).toBeHidden();
  expect(await search.evaluate(element=>{const card=document.querySelector('#study-options article');return !!card&&!!(element.compareDocumentPosition(card)&Node.DOCUMENT_POSITION_FOLLOWING);})).toBe(true);
  await search.fill('zz-no-synthetic-course');await expect(page.getByRole('heading',{name:'No matching study options',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();await expect(search).toBeFocused();
  await expect(search).toBeEmpty();
  const opener=page.getByRole('button',{name:'Open menu',exact:true});
  await opener.click();
  const mobile=page.getByRole('navigation',{name:'Mobile navigation',exact:true});
  await mobile.getByRole('link',{name:'All courses',exact:true}).click();await expect(mobile).toHaveCount(0);
  await opener.click();await page.keyboard.press('Escape');await expect(opener).toBeFocused();await expect(mobile).toHaveCount(0);
  await page.setViewportSize({width:1440,height:1000});
  const courses=page.getByRole('navigation',{name:'Main navigation',exact:true}).getByRole('button',{name:'Courses',exact:true});
  await courses.click();await expect(page.getByRole('region',{name:'Course options',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');await expect(courses).toBeFocused();
  await courses.click();await search.focus();await expect(page.getByRole('region',{name:'Course options',exact:true})).toHaveCount(0);
  await inspectLayouts(page,info,'experience-study');
});

test('student course navigation keeps module context and identifies only the current resource destination',async({context,page},info)=>{
  test.setTimeout(150_000);const fixture=await workspaceRecords(context,'student');await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/student');await dismissConsent(page);await expect(page.getByRole('link',{name:'Start lesson',exact:true})).toBeVisible();
  await singleMain(page);await workspaceControls(page,'student',info);
  await inspectLayouts(page,info,'experience-student-home');
  await lightMobile(page);await page.goto('/student/courses');
  await expect(page.getByRole('searchbox',{name:'Find my course or module',exact:true})).toBeVisible();
  const course=page.getByRole('region',{name:'Enrolled programme Level 4 Diploma in Computing',exact:true});
  await expect(course).toBeVisible();
  await expect(course.getByRole('navigation',{name:'Module learning journey',exact:true})).toHaveCount(0);
  await inspectLayouts(page,info,'experience-student-courses');await lightMobile(page);
  await course.locator(`a[href="/student/module?module=${moduleId}"]`).first().click();
  await expect(page.getByRole('heading',{level:1,name:moduleTitle,exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Released results',exact:true})).toBeVisible();
  const journey=page.getByRole('navigation',{name:'Module learning journey',exact:true});
  await expect(journey.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(journey.getByRole('link',{name:'My course',exact:true})).toHaveAttribute('aria-current','page');
  await expect(journey.getByRole('link',{name:'Today',exact:true})).not.toHaveAttribute('aria-current','page');
  await inspectLayouts(page,info,'experience-student-module');await lightMobile(page);
  await page.goto(`/student/library?module=${moduleId}`);
  await expect(page.getByText('No published resources match your library yet.',{exact:true})).toBeVisible();
  if(!await journey.locator('details').evaluate((element:HTMLDetailsElement)=>element.open))await journey.getByText('Classes and resources',{exact:true}).click();
  await expect(journey.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(journey.getByRole('link',{name:'Resources',exact:true})).toHaveAttribute('aria-current','page');
  await journey.getByRole('link',{name:'Recordings',exact:true}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('module')).toBe(moduleId);
  await expect.poll(()=>new URL(page.url()).searchParams.get('kind')).toBe('recording');
  await expect(page.getByRole('combobox',{name:'Resource type',exact:true})).toHaveValue('recording');
  await expect(journey.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(journey.getByRole('link',{name:'Recordings',exact:true})).toHaveAttribute('aria-current','page');
  await expect(journey.getByRole('link',{name:'Resources',exact:true})).not.toHaveAttribute('aria-current','page');
  await smallCapture(page,info,'experience-module-recordings-390');
  const mobileHome=page.getByRole('link',{name:'Return to Student dashboard',exact:true});
  await expect(mobileHome).toBeVisible();
  await expect(mobileHome).toHaveAttribute('href','/student');
  await expect.poll(()=>mobileHome.evaluate(el=>el.getBoundingClientRect().height>=44)).toBe(true);
  await page.setViewportSize({width:1440,height:1000});
  const breadcrumb=page.getByRole('navigation',{name:'Breadcrumb',exact:true});
  await expect(mobileHome).toHaveCount(0);
  await expect(breadcrumb.getByRole('link')).toHaveCount(1);
  await expect(breadcrumb.getByRole('link')).toHaveAttribute('href','/student');
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('My learning library');
  await page.goto('/labs/tech');
  await expect(page.getByRole('heading',{level:1,name:'Tech Lab',exact:true})).toBeVisible();
  await expect(breadcrumb.getByRole('link')).toHaveCount(1);
  await expect(breadcrumb.getByRole('link')).toHaveAttribute('href','/student');
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('Tech Lab');
  await expect(breadcrumb.locator('a[href="/labs"]')).toHaveCount(0);
  expectReadOnly(fixture);
});

for(const role of ['lecturer','centre_director'])test(`${role} dashboard prioritises its work and keeps mobile controls usable`,async({context,page},info)=>{
  test.setTimeout(90_000);const fixture=await workspaceRecords(context,role);await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(role==='lecturer'?'/lecturer':'/director');await dismissConsent(page);
  if(role==='lecturer')await expect(page.getByRole('heading',{name:'Prepare, deliver and follow up',exact:true})).toBeVisible();
  else await expect(page.getByRole('region',{name:'Next actions',exact:true})).toBeVisible();
  await singleMain(page);await workspaceControls(page,role,info);
  await inspectLayouts(page,info,role==='lecturer'?'experience-lecturer-home':'experience-director-home');
  expectReadOnly(fixture);
});

test('empty dashboards remain truthful and failed sources offer a working retry',async({browser,baseURL},info)=>{
  test.setTimeout(90_000);
  const roles=[
    {role:'student',path:'/student',source:'student_enrolments',empty:'No active programme records available. Contact admissions if you expect course access.',error:'Your learning records could not be loaded completely.',retry:'Retry learning records'},
    {role:'lecturer',path:'/lecturer',source:'modules',empty:'No modules are assigned to you yet. Contact your programme leader.',error:'Your assigned teaching modules could not be verified.',retry:'Retry modules'},
    {role:'centre_director',path:'/director',source:'programmes',empty:'No active programmes',error:'Dashboard data could not be loaded completely.',retry:'Retry dashboard'},
  ];
  for(const item of roles){
    const context=await browser.newContext({baseURL,reducedMotion:'reduce',viewport:{width:390,height:1000}});
    const fixture=await workspaceRecords(context,item.role,{});const page=await context.newPage();
    await page.goto(item.path);await dismissConsent(page);await expect(page.getByText(item.empty,{exact:true})).toBeVisible();
    await smallCapture(page,info,`${item.role}-empty-390`);
    fixture.failures.add(item.source);await page.reload();await expect(page.getByText(item.error,{exact:true})).toBeVisible();
    await page.setViewportSize({width:360,height:1000});
    await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='32px';});
    await smallCapture(page,info,`${item.role}-unavailable-dark-200-360`);
    fixture.failures.delete(item.source);await page.getByRole('button',{name:item.retry,exact:true}).click();
    await expect(page.getByText(item.error,{exact:true})).toHaveCount(0);await expect(page.getByText(item.empty,{exact:true})).toBeVisible();
    expectReadOnly(fixture);await context.close();
  }
});

// Existing navigation scenarios are independent of the announcement; the dedicated
// January campaign scenario below (public smoke) uses a fresh, unsuppressed visit.
test.beforeEach(async({page},testInfo)=>{if(testInfo.title==='January 2027 campaign closes and preserves both enquiry routes')return;await page.addInitScript(()=>sessionStorage.setItem('unipathway:jan-2027-campaign-shown','1'));});

test('acquisition navigation stays reachable and correctly selected across phone tablet and desktop',async({page})=>{
 await page.addInitScript(()=>sessionStorage.setItem('unipathway:jan-2027-campaign-shown','1'));
 for(const width of [390,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('/online/ielts');
  const consent=page.getByRole('dialog',{name:'Cookie preferences'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
  if(width<1024){
   const tabs=page.getByRole('navigation',{name:'Quick navigation'});
   await expect(tabs.getByRole('link',{name:'Courses'})).toHaveAttribute('aria-current','page');
   await page.getByRole('button',{name:'Open menu',exact:true}).click();
   const mobile=page.getByRole('navigation',{name:'Mobile navigation'});
   await mobile.getByRole('link',{name:'Compare course fees',exact:true}).click();
   await expect(mobile).toHaveCount(0);
  }else{
   const courses=page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Courses',exact:true});
   await expect(courses).toHaveAttribute('aria-current','location');
   await courses.click();
   await page.getByRole('region',{name:'Course options'}).getByRole('link',{name:'Compare course fees',exact:true}).click();
  }
  await expect(page).toHaveURL(/\/fees$/);
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});

test('source-backed study workspace is usable on phone, tablet and desktop',async({context,page},info)=>{
 await workspaceRecords(context,'student');
 await context.route('**/functions/v1/unipathway-student-read-tools',async route=>{
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, content-type','access-control-allow-methods':'POST, OPTIONS','content-type':'application/json'};
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  expect(route.request().method()).toBe('POST');
  expect(route.request().postDataJSON()).toEqual({tool:'list_my_coursework_deadlines'});
  return route.fulfill({status:200,headers,json:{schemaVersion:'2026-11-12-v1',tool:'list_my_coursework_deadlines',complete:true,asOf:'2026-12-05T12:00:00Z',trust:'untrusted-record-metadata',notice:'Synthetic published deadlines only.',items:[
   {recordId:'brief-a',moduleId,title:'Programming revision worksheet',dueAt:'2027-01-10T12:00:00Z',submissionCutoff:'2027-01-11T12:00:00Z'},
   {recordId:'brief-b',moduleId,title:'Database design worksheet',dueAt:'2027-01-12T12:00:00Z',submissionCutoff:'2027-01-13T12:00:00Z'}
  ],sourceRefs:[{recordId:'brief-a',recordType:'unipathway_assessment_briefs'},{recordId:'brief-b',recordType:'unipathway_assessment_briefs'}]}});
 });
 await page.setViewportSize({width:390,height:900});
 await page.goto('/student/study-tools');
 await dismissConsent(page);
 await page.getByRole('button',{name:'Retrieve coursework deadlines'}).click();
 await expect(page.getByRole('heading',{name:'Programming revision worksheet'})).toBeVisible();
 await page.getByRole('combobox',{name:'Deadline review'}).selectOption('attention');
 await expect(page.getByRole('button',{name:'Clear filters'})).toBeVisible();
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(page.getByRole('heading',{name:'Programming revision worksheet'})).toBeVisible();
 await page.getByRole('searchbox',{name:'Search returned records'}).fill('design database');
 await expect(page.getByRole('heading',{name:'Programming revision worksheet'})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Open source workspace'})).toHaveAttribute('href','/student/assignments?module='+moduleId);
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(page.getByRole('heading',{name:'Database design worksheet'})).toBeVisible();
  await page.screenshot({path:info.outputPath('source-backed-study-'+width+'.png'),fullPage:true,animations:'disabled'});
 }
});

test('web foundation draft preparation remains usable across device widths without academic writes',async({context,page},info)=>{
 test.setTimeout(90_000);
 const fixture=await workspaceRecords(context,'lecturer');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:390,height:900});
 await page.goto('/lecturer/course-content');
 await dismissConsent(page);
 await page.getByRole('button',{name:'Open web pathway',exact:true}).click();
 const pathway=page.getByRole('region',{name:'Web foundation preparation'});
 const week=pathway.getByLabel('Proposed web teaching week');
 await week.selectOption('6');
 const trigger=pathway.getByRole('button',{name:'Preview web session: DOM selection and safe text',exact:true});
 await trigger.click();
 const selected=pathway.getByRole('article',{name:'Selected web lesson draft'});
 await expect(selected.getByRole('heading',{name:'DOM selection and safe text'})).toBeFocused();
 await expect(selected.locator('script')).toHaveCount(0);
 await selected.getByRole('button',{name:'Reveal expected observation'}).click();
 await expect(selected.getByLabel('Expected web observation')).toContainText('literal text');
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(selected.getByRole('button',{name:'Download web learner draft'})).toBeVisible();
  await page.screenshot({path:info.outputPath('web-foundation-'+width+'.png'),fullPage:true,animations:'disabled'});
 }
 await selected.getByRole('button',{name:'Close web session'}).click();
 await expect(trigger).toBeFocused();
 await trigger.click();
 await week.selectOption('8');
 await expect(selected).toHaveCount(0);
 await expect(pathway.getByRole('button',{name:'Preview web session: Capstone implementation and integration'})).toBeVisible();
 expectReadOnly(fixture);
});


test('staff January preparation planner and branching preview remain usable across devices without writes',async({context,page},info)=>{
 test.setTimeout(90_000);
 const fixture=await workspaceRecords(context,'lecturer');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:390,height:900});
 await page.goto('/lecturer/course-content');
 await dismissConsent(page);
 await page.getByRole('button',{name:'Open resource planner',exact:true}).click();
 await page.getByRole('combobox',{name:'Preparation study area'}).selectOption('school');
 await page.getByRole('searchbox',{name:'Find a lesson reference'}).fill('school-linear');
 const card=page.getByRole('article',{name:/Preparation: Mathematics: linear equations/});
 await card.getByRole('button',{name:/Preview companion resources/}).click();
 const selected=page.getByRole('region',{name:'Selected resource preparation'});
 await expect(selected.getByRole('combobox',{name:'Companion worksheet'})).toHaveValue('school-linear');
 await expect(selected.getByRole('heading',{name:'Prepare selected lesson resources'})).toBeFocused();
 const scenario=selected.getByRole('region',{name:'Interactive practice scenario'});
 await scenario.getByRole('button',{name:'Preview interactive practice'}).click();
 await scenario.getByRole('radio',{name:'55x = 115',exact:true}).check();
 await scenario.getByRole('button',{name:'Check decision',exact:true}).click();
 await scenario.getByRole('button',{name:'Continue practice',exact:true}).click();
 await expect(scenario.getByRole('heading',{name:'Review the concept'})).toBeVisible();
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(scenario.getByRole('button',{name:'Restart scenario'})).toBeVisible();
  await page.screenshot({path:info.outputPath('january-preparation-'+width+'.png'),fullPage:true,animations:'disabled'});
 }
 expectReadOnly(fixture);
});

test('public course discovery hands off to the scoped indicative fee guide across devices',async({page})=>{
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('/study?category=Phase+1+courses&mode=centre&utm_source=browser-fixture&price=1');
  // The first visit must display consent; subsequent viewport visits must retain rejection.
  if(width===360)await dismissConsent(page);
  else await expect(page.getByRole('dialog',{name:'Cookie preferences'})).toHaveCount(0);
  const link=page.getByRole('link',{name:'Compare indicative fees: IELTS training'});
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByRole('heading',{name:'Plan your learning budget'})).toBeVisible();
  const url=new URL(page.url());
  expect(url.pathname).toBe('/fees');expect(url.searchParams.get('programme')).toBe('ielts');
  expect(url.searchParams.get('mode')).toBe('centre');
  expect(url.searchParams.get('utm_source')).toBe('browser-fixture');
  expect(url.searchParams.has('price')).toBe(false);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});


test('Python foundation draft pathway is usable across devices without academic writes',async({context,page},info)=>{
 test.setTimeout(90_000);
 const fixture=await workspaceRecords(context,'lecturer');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:390,height:900});
 await page.goto('/lecturer/course-content');
 await dismissConsent(page);
 await page.getByRole('button',{name:'Open Python pathway',exact:true}).click();
 const pathway=page.getByRole('region',{name:'Python foundation preparation'});
 const weeks=pathway.getByRole('group',{name:'Python proposed weeks'});
 await weeks.getByRole('button',{name:/Week 6/}).click();
 await pathway.getByRole('button',{name:'Preview session: CSV records in memory'}).click();
 const selected=pathway.getByRole('article',{name:'Selected Python lesson draft'});
 await expect(selected.getByRole('heading',{name:'CSV records in memory'})).toBeFocused();
 await selected.getByRole('button',{name:'Reveal worked output'}).click();
 await expect(selected.getByLabel('Worked example output')).toHaveText('2 35');
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(selected.getByRole('button',{name:'Download Python learner draft'})).toBeVisible();
  await page.screenshot({path:info.outputPath('python-foundation-'+width+'.png'),fullPage:true,animations:'disabled'});
 }
 await weeks.getByRole('button',{name:/Week 8/}).click();
 await expect(selected).toHaveCount(0);
 expectReadOnly(fixture);
});
