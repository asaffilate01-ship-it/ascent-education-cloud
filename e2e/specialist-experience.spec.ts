import {expect,test,type BrowserContext,type Locator,type Page,type TestInfo} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {academicRecords,tenant,user,type Row} from './support/syntheticAcademicRecords';
import {dismissConsent,inspectLayouts as captureLayouts} from './support/layoutEvidence';

const learnerA='00000000-0000-4000-8000-000000000701';
const learnerB='00000000-0000-4000-8000-000000000702';
const unavailableLearner='00000000-0000-4000-8000-000000000799';
const applicationId='00000000-0000-4000-8000-000000000601';
const attemptId='00000000-0000-4000-8000-000000000301';
const completedAttempt='00000000-0000-4000-8000-000000000302';
const briefId='00000000-0000-4000-8000-000000000901';
const markerId='00000000-0000-4000-8000-000000000902';
const tables:Record<string,Row[]>={
  invoices:[
    {id:'00000000-0000-4000-8000-000000000501',tenant_id:tenant,student_id:learnerA,student_name:'Synthetic computing learner',type:'tuition',amount:50000,paid:25000,sponsor_amount:0,sponsor_paid:0,status:'overdue',due_date:'2026-11-15',created_at:'2026-11-01T12:00:00Z'},
    {id:'00000000-0000-4000-8000-000000000502',tenant_id:tenant,student_id:null,student_name:'Synthetic unlinked learner',type:'exam',amount:10000,paid:0,sponsor_amount:0,sponsor_paid:0,status:'pending',due_date:'2026-12-15',created_at:'2026-11-02T12:00:00Z'},
    {id:'00000000-0000-4000-8000-000000000503',tenant_id:tenant,student_id:null,student_name:'Synthetic university referral',type:'commission',amount:5000,paid:0,sponsor_amount:0,sponsor_paid:0,status:'pending',due_date:'2026-12-15',created_at:'2026-11-03T12:00:00Z'},
  ],
  applications:[
    {id:applicationId,tenant_id:tenant,student_name:'Synthetic consultation applicant',email:'consultation@example.invalid',programme_name:'Diploma in Computing',stage:'lead',source:'contact_form',destination:'uk',counsellor:null,notes:'Subject: Education consultation\n\nI would like to request an initial education consultation.\nPreferred destination: United Kingdom\nMeeting preference: Online consultation\nPreferred time window: Morning (Pakistan time)',created_at:'2026-11-01T12:00:00Z',updated_at:'2026-11-01T12:00:00Z'},
    {id:'00000000-0000-4000-8000-000000000602',tenant_id:tenant,student_name:'Synthetic accounting applicant',email:'accounting@example.invalid',programme_name:'Accounting preparation',stage:'applied',source:'website',destination:'pakistan',counsellor:null,notes:null,created_at:'2026-11-02T12:00:00Z',updated_at:'2026-11-02T12:00:00Z'},
  ],
  unipathway_assessment_allocations:[attemptId,completedAttempt].map(id=>({attempt_id:id,tenant_id:tenant,qa_reviewer_id:user.id,marker_id:markerId})),
  unipathway_assessment_attempts:[
    {id:attemptId,tenant_id:tenant,status:'human_marked',student_id:learnerA,brief_id:briefId,attempt_no:1,evidence_text:'Synthetic submitted learner evidence.',submitted_at:'2026-11-20T09:00:00Z'},
    {id:completedAttempt,tenant_id:tenant,status:'released',student_id:learnerB,brief_id:briefId,attempt_no:1,submitted_at:'2026-11-19T09:00:00Z'},
  ],
  unipathway_assessment_briefs:[{id:briefId,tenant_id:tenant,title:'Synthetic computing assessment',lecturer_id:'00000000-0000-4000-8000-000000000903',policy_reference:'Synthetic assessment policy'}],
  unipathway_assessment_human_marks:[{tenant_id:tenant,attempt_id:attemptId,marker_id:markerId,revision:2,criteria_scores:[{code:'LO1',points:78,reason:'Synthetic reasoned judgement',evidence:'Submitted text, line 1',missing:'None'}],raw_score:78,penalty_points:0,adjusted_score:78,feedback:'Synthetic individual feedback'}],
  unipathway_assessment_criteria:[{tenant_id:tenant,id:'00000000-0000-4000-8000-000000000904',brief_id:briefId,criterion_code:'LO1',max_points:100,learning_outcome:'Explain the method',criterion_description:'Compare examples',scoring_guidance:'Use relevant evidence'}],
  academic_events:[
    {id:'00000000-0000-4000-8000-000000000401',tenant_id:tenant,title:'Computing examination',event_type:'exam',start_date:'2026-12-10T04:00:00Z',end_date:'2026-12-10T06:00:00Z',location:'Room 1',all_day:false},
    {id:'00000000-0000-4000-8000-000000000402',tenant_id:tenant,title:'Accounting venue review',event_type:'exam',start_date:'2026-12-11T04:00:00Z',end_date:'2026-12-11T06:00:00Z',location:null,all_day:false},
  ],
};
function guardianRecords(){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const learners=[{id:learnerA,name:'Synthetic computing learner',subject:'Computing',classTitle:'Private computing workshop',feedbackTitle:'Released computing feedback'},
    {id:learnerB,name:'Synthetic accounting learner',subject:'Accounting',classTitle:'Private accounting workshop',feedbackTitle:'Released accounting feedback'}];
  return {
    activity:learners.map(learner=>({id:learner.id,student_name:learner.name,attendance_shared:true,schedule_shared:true,communication_shared:false,
      attendance:[{date:day,status:'present',module:learner.subject}],
      schedule:[{title:learner.classTitle,starts_at:day+'T09:00:00+05:00',ends_at:day+'T10:00:00+05:00',status:'planned'}]})),
    results:learners.map((learner,index)=>({id:learner.id,student_name:learner.name,verified:true,sharing:true,
      results:[{attempt_id:`00000000-0000-4000-8000-00000000080${index+1}`,title:learner.feedbackTitle,final_score:index?84:78,feedback:'Review this learner’s approved feedback together.',released_at:new Date().toISOString(),amended:false}]})),
  };
}

/** Synthetic origins only: no hosted records, accounts or external providers are used. */
async function isolate(context:BrowserContext){
  await context.route('**/*',route=>{
    const host=new URL(route.request().url()).hostname;
    if(['localhost','127.0.0.1'].includes(host))return route.continue();
    if(host==='unipathway-browser-ci.invalid')return route.fulfill({status:200,contentType:'application/json',body:'[]'});
    return route.abort();
  });
}
async function workspaceRecords(context:BrowserContext,role:string,records=tables,emptyGuardian=false){
  await isolate(context);
  const fixture=await academicRecords(context,role,structuredClone(records));
  const guardian=guardianRecords();
  fixture.rpc.set('get_unipathway_guardian_activity',()=>({body:emptyGuardian?[]:guardian.activity}));
  fixture.rpc.set('get_unipathway_guardian_results',()=>({body:emptyGuardian?[]:guardian.results}));
  return fixture;
}
function expectReadOnly(fixture:Awaited<ReturnType<typeof workspaceRecords>>){
  const reads=['ensure_my_account','consent_records','get_unipathway_guardian_activity','get_unipathway_guardian_results'];
  expect(fixture.requests.filter(request=>!['GET','HEAD','OPTIONS'].includes(request.method)&&!reads.includes(request.name))
    .map(request=>`${request.method}:${request.name}`),'Navigation must not create or change academic, finance or guardian records').toEqual([]);
}
async function lightMobile(page:Page){
  await page.setViewportSize({width:390,height:1000});
  await page.evaluate(()=>{document.documentElement.classList.remove('dark');document.documentElement.style.fontSize='';window.scrollTo(0,0);});
}
async function singleMain(page:Page){
  await expect(page.getByRole('main')).toHaveCount(1);
  await page.getByRole('link',{name:'Skip to content',exact:true}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
}
async function precedes(first:Locator,second:Locator){
  const destination=await second.elementHandle();
  expect(destination).not.toBeNull();
  expect(await first.evaluate((element,other)=>!!(element.compareDocumentPosition(other!)&Node.DOCUMENT_POSITION_FOLLOWING),destination)).toBe(true);
  await destination?.dispose();
}
async function mobileLabelsFit(page:Page){
  await expect.poll(()=>page.locator('.mobile-tab-items a span').evaluateAll(labels=>labels.flatMap(label=>{
    const range=document.createRange();range.selectNodeContents(label);
    const fragments=[...range.getClientRects()],link=label.closest('a')!.getBoundingClientRect();
    return fragments.some(text=>text.left<link.left-1||text.right>link.right+1)||(!/\s/.test(label.textContent||'')&&fragments.length>1)
      ?[{label:label.textContent,text:fragments.map(rect=>({left:rect.left,right:rect.right})),link:{left:link.left,right:link.right}}]:[];
  }))).toEqual([]);
}
async function inspectLayouts(page:Page,info:TestInfo,name:string){
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(async()=>{await document.fonts.ready;});
  expect(await page.evaluate(()=>document.fonts.check('600 16px Manrope')&&document.fonts.check('600 16px Sora')),'Capture the intended typefaces, not fallback fonts').toBe(true);
  const workloadHeading=name==='specialist-iqa'?page.getByRole('heading',{name:'My allocated IQA workload',exact:true}):null;
  const normalHeadingSize=workloadHeading?await workloadHeading.evaluate(element=>parseFloat(getComputedStyle(element).fontSize)):null;
  await captureLayouts(page,info,name);
  if(workloadHeading&&normalHeadingSize){
    const enlargedHeadingSize=await workloadHeading.evaluate(element=>parseFloat(getComputedStyle(element).fontSize));
    expect(enlargedHeadingSize).toBe(normalHeadingSize*2);
    const path=info.outputPath('specialist-iqa-heading-text-size.json');
    await writeFile(path,JSON.stringify({normalHeadingSize,enlargedHeadingSize},null,2));
    await info.attach('IQA heading text enlargement',{path,contentType:'application/json'});
  }
  for(const width of [360,390,768]){
    await page.setViewportSize({width,height:1000});await mobileLabelsFit(page);
    if(name==='specialist-exams')await expect.poll(()=>page.getByRole('heading',{level:1,name:'Exams',exact:true}).evaluate(element=>{
      const range=document.createRange();range.selectNodeContents(element);return range.getClientRects().length;
    })).toBe(1);
    if(width===360)await page.screenshot({path:info.outputPath(`${name}-dark-200-360-viewport.png`),animations:'disabled'});
  }
  await lightMobile(page);
  await page.screenshot({path:info.outputPath(`${name}-390-viewport.png`),animations:'disabled'});
}
async function smallCapture(page:Page,info:TestInfo,name:string){
  await page.evaluate(async()=>{await document.fonts.ready;});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true,animations:'disabled'});
}
function query(page:Page){return new URL(page.url()).searchParams;}
const runtimeErrors=new WeakMap<Page,string[]>();
test.beforeEach(({page})=>{
  const errors:string[]=[];runtimeErrors.set(page,errors);page.on('pageerror',error=>errors.push(error.message));
});
test.afterEach(async({page},info)=>{
  const errors=runtimeErrors.get(page)||[];
  await info.attach('browser-runtime',{body:JSON.stringify({errors}),contentType:'application/json'});
  if(!info.title.startsWith('a failed optional calculator download'))expect(errors,'Unexpected browser runtime errors').toEqual([]);
});

test('home discovery keeps shareable filters and places optional launch details after the choices',async({context,page},info)=>{
  test.setTimeout(150_000);await isolate(context);
  await page.goto('/?keep=discovery#study');await dismissConsent(page);await singleMain(page);
  const search=page.getByRole('searchbox',{name:'Search learning areas',exact:true});
  const launch=page.locator('details').filter({has:page.locator('summary',{hasText:'First courses and launch phases'})});
  await expect(launch).not.toHaveAttribute('open','');
  await expect(page.getByRole('heading',{name:'Our first courses',exact:true})).toBeHidden();
  await precedes(search,launch);
  await inspectLayouts(page,info,'specialist-home');
  await page.getByRole('button',{name:'Career skills',exact:true}).click();
  await expect(page.getByRole('button',{name:'Career skills',exact:true})).toHaveAttribute('aria-pressed','true');
  await search.fill('Python');
  await expect(page.locator('#home-course-results')).toHaveText('1 matching learning area');
  expect(query(page).get('area')).toBe('career-skills');expect(query(page).get('q')).toBe('Python');
  expect(query(page).get('keep')).toBe('discovery');expect(new URL(page.url()).hash).toBe('#study');
  await page.locator('#study').getByRole('link',{name:/Technology Academy/}).click();
  await expect(page).toHaveURL(/\/tech-academy$/);await page.goBack();
  await expect(search).toHaveValue('Python');await expect(page.getByRole('button',{name:'Career skills',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.reload();await expect(search).toHaveValue('Python');
  await search.fill('zz-no-matching-learning-area');
  await page.getByRole('button',{name:'Show all learning areas',exact:true}).click();
  await expect(search).toBeFocused();await expect(search).toBeEmpty();
  expect(query(page).has('q')).toBe(false);expect(query(page).has('area')).toBe(false);expect(query(page).get('keep')).toBe('discovery');
  await page.goto('/?area=invalid-area&keep=discovery#study');
  await page.getByRole('button',{name:'Clear learning filters',exact:true}).click();
  await expect(search).toBeFocused();expect(query(page).has('area')).toBe(false);
  for(const hash of ['phase-one','phase-one-title']){
    await page.goto('/#'+hash);await expect(launch).toHaveAttribute('open','');
    await expect(page.getByRole('heading',{name:'Our first courses',exact:true})).toBeVisible();
  }
});

test('study cost comparison stays inactive until the optional guide opens and retains entered quotes',async({context,page},info)=>{
  test.setTimeout(150_000);await isolate(context);
  let conversions=0;
  await context.route('https://open.er-api.com/v6/latest/USD',route=>{
    conversions++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({result:'success',rates:{USD:1,PKR:280,GBP:0.78,EUR:0.92,CAD:1.36,AUD:1.51},time_last_update_utc:new Date().toUTCString()})});
  });
  await page.goto('/study');await dismissConsent(page);await singleMain(page);
  const guide=page.locator('summary').filter({hasText:'More about delivery, languages and progression'});
  const calculator=page.getByRole('heading',{name:'Compare your study costs and progression options',exact:true});
  await expect(calculator).toHaveCount(0);
  await inspectLayouts(page,info,'specialist-study-closed');expect(conversions).toBe(0);
  await guide.focus();await page.keyboard.press('Enter');
  await expect(calculator).toBeVisible();await expect.poll(()=>conversions).toBe(1);
  await expect(page.getByRole('region',{name:'Exchange-rate information',exact:true})).toBeVisible();
  const tuition=page.getByLabel('Annual tuition / course fee',{exact:true}).first();
  await tuition.fill('12345');
  await guide.click();await expect(calculator).toBeHidden();await guide.focus();await page.keyboard.press('Enter');
  await expect(tuition).toHaveValue('12345');expect(conversions).toBe(1);
  await smallCapture(page,info,'specialist-study-open-390');
  await page.goto('/study#european-languages');
  await expect(guide.locator('..')).toHaveAttribute('open','');await expect(calculator).toBeVisible();
  await page.setViewportSize({width:360,height:1000});await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='32px';});
  await smallCapture(page,info,'specialist-study-open-dark-200-360');
});

test('a failed optional calculator download preserves discovery and recovers through an explicit reload',async({context,page})=>{
  test.setTimeout(60_000);await isolate(context);
  let downloads=0,documentRequests=0;
  page.on('request',request=>{if(request.isNavigationRequest()&&request.frame()===page.mainFrame())documentRequests++;});
  await context.route('**/*StudySavingsCalculator*',route=>{
    if (route.request().resourceType() !== 'script') return route.continue();
    downloads++;
    return downloads===1?route.abort('failed'):route.continue();
  });
  await context.route('https://open.er-api.com/v6/latest/USD',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({result:'success',rates:{USD:1,PKR:280,GBP:0.78,EUR:0.92,CAD:1.36,AUD:1.51},time_last_update_utc:new Date().toUTCString()})}));
  await page.goto('/study?keep=quote&ref=guidance&ref=return');await dismissConsent(page);
  const guide=page.locator('summary').filter({hasText:'More about delivery, languages and progression'});
  await guide.focus();await page.keyboard.press('Enter');
  await expect(guide.locator('..')).toHaveAttribute('open','');
  await expect(page.getByRole('heading',{name:'Study cost comparison unavailable',exact:true})).toBeVisible();
  const search=page.getByRole('searchbox',{name:'Search subjects and training',exact:true});
  await search.fill('zz-no-course');await expect(page.getByRole('heading',{name:'No matching study options',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();await expect(search).toBeFocused();
  const languages=page.getByRole('group',{name:'Study categories',exact:true}).getByRole('button',{name:'Languages',exact:true});
  await languages.click();await expect(languages).toHaveAttribute('aria-pressed','true');await search.fill('German');
  await expect.poll(()=>query(page).get('q')).toBe('German');
  const discoveryURL=new URL(page.url());
  expect(query(page).get('category')).toBe('Languages');expect(query(page).getAll('ref')).toEqual(['guidance','return']);
  const documentBefore=await page.evaluate(()=>({timeOrigin:performance.timeOrigin,state:history.state,length:history.length}));
  // Discovery interactions must remain possible without any automatic module retry or reload.
  expect(downloads).toBe(1);expect(documentRequests).toBe(1);
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button',{name:'Reload cost comparison',exact:true}).click(),
  ]);
  await expect(page.getByRole('heading',{name:'Compare your study costs and progression options',exact:true})).toBeVisible();
  await expect(guide.locator('..')).toHaveAttribute('open','');
  await expect(search).toHaveValue('German');await expect(languages).toHaveAttribute('aria-pressed','true');
  expect(new URL(page.url()).search).toBe(discoveryURL.search);expect(new URL(page.url()).hash).toBe('#study-costs');
  const documentAfter=await page.evaluate(()=>({timeOrigin:performance.timeOrigin,state:history.state,length:history.length}));
  expect(documentAfter.timeOrigin).not.toBe(documentBefore.timeOrigin);
  expect(documentAfter.state).toEqual(documentBefore.state);expect(documentAfter.length).toBe(documentBefore.length);
  expect(downloads).toBe(2);expect(documentRequests).toBe(2);
});

test('finance puts reviewable invoices before summaries and routes commissions to their own register',async({context,page},info)=>{
  test.setTimeout(150_000);const fixture=await workspaceRecords(context,'finance_officer');
  await page.goto('/finance');await dismissConsent(page);await singleMain(page);
  const search=page.getByRole('searchbox',{name:'Search by learner or invoice reference',exact:true});
  const summary=page.getByRole('region',{name:'Recorded invoice summary',exact:true});
  await expect(page.getByRole('heading',{name:'Invoices (3)',exact:true})).toBeVisible();
  await precedes(search,summary);
  await precedes(summary,page.locator('summary',{hasText:'Teaching pay and preparation'}));
  await expect(page.getByRole('link',{name:'Review payment records',exact:true})).toHaveAttribute('href','/finance/payments');
  await inspectLayouts(page,info,'specialist-finance');
  await search.fill('zz-no-invoice');await expect(page.getByRole('heading',{name:'No invoices match these filters',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Clear invoice filters',exact:true}).click();await expect(search).toBeFocused();await expect(search).toBeEmpty();
  await page.getByRole('button',{name:'Missing learner account',exact:true}).click();
  await expect(page.getByRole('status',{name:'Invoice results',exact:true})).toContainText('1 matching invoices');
  await expect(page.getByRole('button',{name:/Record student payment for/})).toHaveCount(0);
  await page.getByRole('button',{name:'Clear invoice filters',exact:true}).click();
  await page.getByRole('combobox',{name:'Invoice type',exact:true}).selectOption('commission');
  await page.getByRole('button',{name:'Open university referrals',exact:true}).click();
  await expect(page.getByRole('tab',{name:'University referrals',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('tab',{name:'University referrals',exact:true})).toBeFocused();
  await expect(page.getByRole('heading',{name:'Signed university commission claim register',exact:true})).toBeVisible();
  await expect(page.getByText('No contract-backed commission claims have been recorded.',{exact:true})).toBeVisible();
  expectReadOnly(fixture);
});

test('admissions leads with the application queue and retains the exact consultation and filters through review',async({context,page},info)=>{
  test.setTimeout(150_000);const fixture=await workspaceRecords(context,'admissions_admin');
  await page.goto('/admissions');await dismissConsent(page);await singleMain(page);
  const queue=page.getByRole('region',{name:'Admissions work queue',exact:true});
  const search=page.getByRole('searchbox',{name:'Search applications',exact:true});
  await expect(queue).toBeVisible();
  await precedes(queue,page.getByRole('button',{name:'Review applications',exact:true}));
  await inspectLayouts(page,info,'specialist-admissions');
  await page.setViewportSize({width:768,height:1000});
  await expect(page.getByRole('region',{name:'Application task cards',exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Scrollable applications table',exact:true})).toBeHidden();
  await lightMobile(page);
  await page.goto('/admissions?q=consultation&stage=lead&source=consultation&destination=uk&view=kanban&keep=work');
  await expect(page.getByRole('status',{name:'Application results',exact:true})).toContainText('1 of 2');
  const task=page.getByRole('region',{name:'Application task cards',exact:true});
  const direct=task.getByRole('link',{name:'Review documents for Synthetic consultation applicant',exact:true});
  const consultation=page.getByRole('link',{name:'Review consultation request for Synthetic consultation applicant',exact:true});
  const destination=new URL((await consultation.getAttribute('href'))!,'https://example.invalid');
  expect(destination.pathname).toBe('/admissions/documents');
  expect(Object.fromEntries(destination.searchParams)).toEqual({q:'consultation',stage:'lead',source:'consultation',destination:'uk',view:'kanban',application:applicationId});
  await expect(direct).toHaveAttribute('href',destination.pathname+destination.search);
  await direct.click();await expect(page.getByRole('heading',{name:'Document and identity verification',exact:true})).toBeVisible();
  expect(query(page).get('application')).toBe(applicationId);
  await page.getByRole('link',{name:'Back to pipeline',exact:true}).click();
  await expect(search).toHaveValue('consultation');expect(query(page).get('source')).toBe('consultation');
  await page.goto('/admissions?q=missing-applicant&stage=lead&source=consultation&destination=uk&view=kanban&keep=work');
  await expect(task.getByText('No applications match your filters.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();await expect(search).toBeFocused();await expect(search).toBeEmpty();
  expect(Object.fromEntries(query(page))).toEqual({view:'kanban',keep:'work'});
  await expect(page.getByRole('status',{name:'Application results',exact:true})).toContainText('2 of 2');
  expectReadOnly(fixture);
});

test('IQA prioritises the independently allocated workload and withdraws totals when verification fails',async({context,page},info)=>{
  test.setTimeout(150_000);const fixture=await workspaceRecords(context,'iqa_officer');
  await page.goto('/qa');await dismissConsent(page);await singleMain(page);
  const workload=page.getByRole('region',{name:'My assigned IQA workload',exact:true});
  const review=page.getByRole('link',{name:/Review my independently allocated marks/});
  const reviewCard=workload.getByRole('link',{name:/Review allocated marks/});
  await expect(reviewCard.getByText('1',{exact:true})).toBeVisible();
  await precedes(workload,review);
  await expect(review).toHaveAttribute('href','/qa/assessment-approval');
  await expect(page.getByRole('link',{name:/My independently allocated appeals/})).toHaveAttribute('href','/qa/appeals');
  await expect(reviewCard).toHaveAttribute('href','/qa/assessment-approval?stage=review');
  await expect(workload.getByRole('link',{name:/Review approved marks for release/})).toHaveAttribute('href','/qa/assessment-approval?stage=release');
  await expect(workload.getByRole('link',{name:'View all allocated work',exact:true})).toHaveAttribute('href','/qa/assessment-approval?stage=all');
  await inspectLayouts(page,info,'specialist-iqa');
  const allocation=fixture.requests.find(request=>request.name==='unipathway_assessment_allocations');
  expect(allocation?.params.get('tenant_id')).toBe(`eq.${tenant}`);expect(allocation?.params.get('qa_reviewer_id')).toBe(`eq.${user.id}`);
  fixture.failures.add('unipathway_assessment_attempts');
  await workload.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(workload.getByRole('alert')).toHaveText('Assigned IQA work could not be verified. No partial figures are shown.');
  await expect(workload.locator('article')).toHaveCount(0);
  await expect(reviewCard).toHaveCount(0);
  fixture.failures.clear();await workload.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(reviewCard.getByText('1',{exact:true})).toBeVisible();
  await reviewCard.click();
  const stage=page.getByRole('combobox',{name:'Review stage',exact:true});
  const results=page.getByRole('status',{name:'IQA queue results',exact:true});
  await expect(stage).toHaveValue('review');await expect(results).toContainText('1 of 2');
  await page.goto(`/qa/assessment-approval?attempt=${attemptId}&stage=review&keep=quality`);
  const rationale=page.getByRole('textbox',{name:'QA rationale and evidence',exact:true});
  await rationale.fill('Unsent review notes remain attached to this exact assessment.');
  await stage.selectOption('all');await expect(results).toContainText('2 of 2');
  await page.goBack();await expect(stage).toHaveValue('review');await expect(results).toContainText('1 of 2');
  await page.goForward();await expect(stage).toHaveValue('all');
  const search=page.getByRole('searchbox',{name:'Find an assessment',exact:true});
  await search.fill('zz-no-assessment');await expect(results).toContainText('0 of 2');
  await page.getByRole('button',{name:'Clear queue filters',exact:true}).click();
  await expect(search).toBeFocused();await expect(search).toBeEmpty();await expect(stage).toHaveValue('action');
  expect(Object.fromEntries(query(page))).toEqual({attempt:attemptId,keep:'quality'});
  await expect(rationale).toHaveValue('Unsent review notes remain attached to this exact assessment.');
  await expect(page.getByRole('button',{name:'Approve mark',exact:true})).toBeDisabled();
  await smallCapture(page,info,'specialist-iqa-review-390');
  expectReadOnly(fixture);
});

test('exam staff reach calendar records first and recover search without confusing warnings with approval',async({context,page},info)=>{
  test.setTimeout(150_000);const fixture=await workspaceRecords(context,'exams_officer');
  await page.goto('/exams');await dismissConsent(page);await singleMain(page);
  const search=page.getByRole('searchbox',{name:'Search examinations',exact:true});
  await expect(page.getByRole('heading',{name:'Computing examination',exact:true})).toBeVisible();
  await precedes(search,page.getByRole('link',{name:'Exam session preparation and Centre Director handoff',exact:true}));
  await expect(page.getByRole('link',{name:'Programme-linked candidate and provisional seating workflow',exact:true})).toHaveAttribute('href','/exams/candidate-seating');
  await inspectLayouts(page,info,'specialist-exams');
  await page.getByRole('button',{name:'Needs review only',exact:true}).click();
  await expect(page.getByRole('status',{name:'Exam calendar results',exact:true})).toContainText('1 of 2');
  await expect(page.getByRole('heading',{name:'Accounting venue review',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Computing examination',exact:true})).toHaveCount(0);
  await search.fill('zz-no-exam');await expect(page.getByText('No examination events match these filters.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Clear exam filters',exact:true}).click();await expect(search).toBeFocused();await expect(search).toBeEmpty();
  await expect(page.getByRole('button',{name:'Needs review only',exact:true})).toHaveAttribute('aria-pressed','false');
  await expect(page.getByRole('status',{name:'Exam calendar results',exact:true})).toContainText('2 of 2');
  expectReadOnly(fixture);
});

test('guardian navigation keeps the chosen learner through history and never substitutes another learner for an unavailable link',async({context,page},info)=>{
  test.setTimeout(180_000);const fixture=await workspaceRecords(context,'parent_guardian');
  await page.goto('/parent?keep=family#weekly');await dismissConsent(page);await singleMain(page);
  const child=page.getByRole('combobox',{name:'Child',exact:true});
  await expect(child).toHaveValue(learnerA);await expect.poll(()=>query(page).get('learner')).toBe(learnerA);
  await expect(page.getByText('Private computing workshop',{exact:true})).toBeVisible();
  await inspectLayouts(page,info,'specialist-parent');
  await child.selectOption(learnerB);await expect(page.getByText('Private accounting workshop',{exact:true})).toBeVisible();
  expect(query(page).get('keep')).toBe('family');expect(new URL(page.url()).hash).toBe('#weekly');
  await page.goBack();await expect(child).toHaveValue(learnerA);await expect(page.getByText('Private computing workshop',{exact:true})).toBeVisible();
  await page.goForward();await expect(child).toHaveValue(learnerB);await expect(page.getByText('Private accounting workshop',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Read shared feedback',exact:true})).toHaveAttribute('href',`/parent/progress?learner=${learnerB}`);
  await page.getByRole('link',{name:'Full shared schedule',exact:true}).click();
  const learner=page.getByRole('combobox',{name:'Learner',exact:true});
  await expect(learner).toHaveValue(learnerB);await expect(page.getByText(/Private accounting workshop ·/)).toBeVisible();
  await learner.selectOption(learnerA);await expect(page.getByText(/Private computing workshop ·/)).toBeVisible();
  await page.goBack();await expect(learner).toHaveValue(learnerB);await expect(page.getByText(/Private accounting workshop ·/)).toBeVisible();
  await page.goForward();await expect(learner).toHaveValue(learnerA);await expect(page.getByText(/Private computing workshop ·/)).toBeVisible();
  await page.goto(`/parent/progress?learner=${learnerB}`);
  await expect(learner).toHaveValue(learnerB);
  await expect(page.getByText('Released accounting feedback',{exact:true})).toBeVisible();
  await expect(page.getByText('Released computing feedback',{exact:true})).toHaveCount(0);
  await learner.selectOption(learnerA);await expect(page.getByText('Released computing feedback',{exact:true})).toBeVisible();
  await page.goBack();await expect(learner).toHaveValue(learnerB);await expect(page.getByText('Released accounting feedback',{exact:true})).toBeVisible();
  await page.goForward();await expect(learner).toHaveValue(learnerA);await expect(page.getByText('Released computing feedback',{exact:true})).toBeVisible();
  for(const path of ['/parent','/parent/schedule','/parent/progress'])for(const requested of [unavailableLearner,'']){
    await page.goto(`${path}?learner=${requested}&keep=family`);
    await expect(page.getByRole('alert').filter({hasText:'The requested learner could not be verified.'})).toBeVisible();
    expect(query(page).has('learner')).toBe(true);expect(query(page).get('learner')).toBe(requested);
    for(const href of await page.getByRole('navigation',{name:'Parent portal',exact:true}).getByRole('link').evaluateAll(links=>links.map(link=>link.getAttribute('href')!))){
      const context=new URL(href,'https://example.invalid').searchParams;
      expect(context.has('learner')).toBe(true);expect(context.get('learner')).toBe(requested);
    }
    await expect(page.getByText(/Private (computing|accounting) workshop/)).toHaveCount(0);
    await expect(page.getByText(/Released (computing|accounting) feedback/)).toHaveCount(0);
    if(path==='/parent/progress')await smallCapture(page,info,'specialist-parent-unavailable-390');
    await page.getByRole('combobox',{name:path==='/parent'?'Child':'Learner',exact:true}).selectOption(learnerB);
    await expect.poll(()=>query(page).get('learner')).toBe(learnerB);
    await expect(page.getByRole('alert').filter({hasText:'The requested learner could not be verified.'})).toHaveCount(0);
  }
  await expect(page.getByText('Released accounting feedback',{exact:true})).toBeVisible();
  fixture.rpc.set('get_unipathway_guardian_results',()=>({body:guardianRecords().results.filter(learner=>learner.id===learnerA)}));
  await page.getByRole('button',{name:'Refresh results',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'The requested learner could not be verified.'})).toBeVisible();
  expect(query(page).get('learner')).toBe(learnerB);
  await expect(page.getByText(/Released (computing|accounting) feedback/)).toHaveCount(0);
  expectReadOnly(fixture);
});

test('empty specialist records remain distinct from failed sources and explicit retries recover them',async({browser,baseURL},info)=>{
  test.setTimeout(180_000);
  const cases=[
    {role:'finance_officer',path:'/finance',source:'invoices',empty:'No invoices yet',error:'Invoice data could not be loaded. Balances are unavailable.',retry:'Retry invoices'},
    {role:'admissions_admin',path:'/admissions',source:'applications',empty:'No applications have been recorded for this centre.',error:'Applications could not be loaded.',retry:'Retry'},
    {role:'exams_officer',path:'/exams',source:'academic_events',empty:'No exam events have been recorded.',error:'Exam events could not be verified. Timetable and readiness counts are unavailable.',retry:'Retry exam events'},
    {role:'iqa_officer',path:'/qa/assessment-approval',source:'unipathway_assessment_allocations',empty:'No allocated QA work is available.',error:'Allocated IQA records could not be verified. Refresh before continuing.',retry:'Refresh review'},
    {role:'parent_guardian',path:'/parent',source:'get_unipathway_guardian_activity',empty:'No linked learners yet. Ask admissions to verify the family link, then choose the information to share.',error:'Attendance and class updates could not be verified. Refresh to retry.',retry:'Refresh week'},
  ];
  for(const item of cases){
    const context=await browser.newContext({baseURL,viewport:{width:390,height:1000},reducedMotion:'reduce'});
    try{
      const fixture=await workspaceRecords(context,item.role,{},true);const page=await context.newPage();
      const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
      await page.goto(item.path);await dismissConsent(page);
      const empty=item.role==='admissions_admin'?page.getByRole('region',{name:'Application task cards',exact:true}).getByText(item.empty,{exact:true}):page.getByText(item.empty,{exact:true});
      await expect(empty).toBeVisible();
      fixture.failures.add(item.source);await page.reload();
      await expect(page.getByRole('alert').filter({hasText:item.error})).toBeVisible({timeout:20_000});
      await expect(empty).toHaveCount(0);
      if(item.role==='finance_officer')await expect(page.getByRole('region',{name:'Recorded invoice summary',exact:true})).toHaveCount(0);
      if(item.role==='exams_officer')await expect(page.getByRole('complementary',{name:'Exam preparation checks',exact:true})).toHaveCount(0);
      await smallCapture(page,info,`specialist-${item.role}-unavailable-390`);
      fixture.failures.clear();await page.getByRole('button',{name:item.retry,exact:true}).click();await expect(empty).toBeVisible();
      expectReadOnly(fixture);
      expect(errors,`${item.role} browser runtime errors`).toEqual([]);
    }finally{await context.close();}
  }
});
