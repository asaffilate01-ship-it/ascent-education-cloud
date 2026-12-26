import {teachingSchools} from '../src/lib/schoolRoutes';
import {test,expect,type BrowserContext} from '@playwright/test';
import {academicRecords,tenant,user,type Row} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const secondCentre=id(990);
function records():Record<string,Row[]>{
 return {
  tenants:[{id:tenant,name:'Demo Centre A'},{id:secondCentre,name:'Demo Centre B'}],
  unipathway_employer_organisations:[
   {id:id(101),tenant_id:tenant,name:'Demo Software Studio',sector:'Technology',city:'Jhelum',status:'verified'},
   {id:id(102),tenant_id:tenant,name:'Demo Accounting Services',sector:'Accounting',city:'Lahore',status:'prospect'},
   {id:id(103),tenant_id:tenant,name:'Demo Engineering Group',sector:'Engineering',city:'Karachi',status:'review'},
   {id:id(104),tenant_id:secondCentre,name:'Demo Other Centre',sector:'Technology',city:'Karachi',status:'verified'},
  ],
  unipathway_employer_memberships:[],
  unipathway_employer_opportunities:[],
  unipathway_employer_applications:[],
 };
}
async function isolated(context:BrowserContext,role:string,tables:Record<string,Row[]>){
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  return route.abort();
 });
 return academicRecords(context,role,tables);
}
test('actual employer register adds a fourth prospect, verifies it, creates a vacancy and confirms publication receipts',async({context,page})=>{
 test.setTimeout(90000);
 const tables=records(),fixture=await isolated(context,'centre_director',tables);
 let next=200;let denyReceipt=false;
 const writable=['unipathway_employer_organisations','unipathway_employer_opportunities','unipathway_employer_memberships'];
 for(const name of writable){
  fixture.overrides.set(name,request=>{
   if(request.method==='POST'){
    expect(request.body?.tenant_id).toBe(tenant);
    const row={...request.body,id:id(next++),created_at:'2026-12-05T12:00:00Z'};
    tables[name].push(row);
    // Simulate an ambiguous response after the write, not a false success.
    if(denyReceipt)return {body:null};
    return {body:row,status:201};
   }
   if(request.method==='PATCH'){
    expect(request.params.get('tenant_id')).toBe('eq.'+tenant);
    const target=tables[name].find(row=>'eq.'+row.id===request.params.get('id')&&'eq.'+row.status===request.params.get('status')&&row.tenant_id===tenant);
    if(!target)return {status:406,body:{message:'Stale fixture record'}};
    Object.assign(target,request.body);
    return {body:target};
   }
  });
 }
 await page.setViewportSize({width:390,height:900});
 await page.goto('/director/employers');await dismissConsent(page);
 const register=page.getByRole('region',{name:'Employer register'});
 await expect(register.getByRole('heading',{name:'Demo Software Studio',exact:true})).toBeVisible();
 await expect(register.getByText('3 of 3 organisations',{exact:true})).toBeVisible();
 await expect(register.getByText('Demo Other Centre')).toHaveCount(0);
 await page.getByLabel('Find employers').fill('accounting lahore');
 await expect(register.getByText('1 of 3 organisations',{exact:true})).toBeVisible();
 await page.getByLabel('Find employers').fill('');
 await page.getByLabel('Verification status').selectOption('prospect');
 await expect(register.getByRole('heading',{name:'Demo Accounting Services'})).toBeVisible();
 await page.getByLabel('Verification status').selectOption('all');
 await page.getByLabel('Organisation name',{exact:true}).fill('Demo Fourth Employer');
 await page.getByRole('button',{name:'Save unverified employer'}).click();
 const employer=register.getByRole('article').filter({has:page.getByRole('heading',{name:'Demo Fourth Employer',exact:true})});
 await expect(employer).toBeVisible();
 await expect(register.getByText('4 of 4 organisations',{exact:true})).toBeVisible();
 await employer.getByLabel('KYB evidence reference').fill('DEMO-KYB-004');
 await employer.getByRole('button',{name:'Verify organisation'}).click();
 await expect(employer).toContainText('verified');
 await expect(employer.getByRole('button',{name:'Verify organisation'})).toHaveCount(0);
 await page.getByLabel('Employer',{exact:true}).selectOption({label:'Demo Fourth Employer'});
 await page.getByLabel('Role title',{exact:true}).fill('Demo supervised computing placement');
 await page.getByLabel('Training tasks, location, supervision and duties').fill('Fictional supervised software training with reviewed learning objectives.');
 await page.getByRole('button',{name:'Save draft role'}).click();
 const job=page.getByRole('article').filter({has:page.getByRole('heading',{name:'Demo supervised computing placement',exact:true})});
 await expect(job).toBeVisible();
 await job.getByLabel('Employer agreement and placement approval reference').fill('DEMO-PLACEMENT-004');
 await job.getByRole('button',{name:'Approve verified vacancy'}).click();
 await expect(job).toContainText('published');
 await expect(job.getByRole('button',{name:'Approve verified vacancy'})).toHaveCount(0);
 denyReceipt=true;
 await page.getByLabel('Organisation name',{exact:true}).fill('Demo uncertain receipt');
 await page.getByRole('button',{name:'Save unverified employer'}).click();
 await expect(page.getByText('The update could not be confirmed. Refresh the register and check the record before retrying.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Save unverified employer'})).toBeDisabled();
 await page.getByRole('button',{name:'Refresh',exact:true}).click();
 await expect(register.getByRole('heading',{name:'Demo uncertain receipt',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Save unverified employer'}).click();
 await expect(page.getByText(/An employer with that name is already/)).toBeVisible();
 expect(tables.unipathway_employer_organisations.filter(row=>row.name==='Demo uncertain receipt')).toHaveLength(1);
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(register.getByRole('heading',{name:'Demo Fourth Employer',exact:true})).toBeVisible();
 }
 expect(fixture.requests.filter(r=>r.name==='unipathway_employer_applications'&&r.method==='GET').every(r=>!r.params.get('select')?.includes('student_id')&&!r.params.get('select')?.includes('statement'))).toBe(true);
});
test('active admissions workspace cannot manage employers even with a second director membership',async({context,page})=>{
 const tables=records();const fixture=await isolated(context,'admissions_admin',tables);
 fixture.overrides.set('user_roles',()=>({body:[{role:'admissions_admin',tenant_id:tenant},{role:'centre_director',tenant_id:tenant}]}));
 tables.unipathway_employer_opportunities.push({id:id(300),tenant_id:tenant,organisation_id:id(101),title:'Demo supervised internship',status:'published',opportunity_type:'internship',employer_display_name:'Demo Software Studio'});
 await page.goto('/admissions/employers');await dismissConsent(page);
 await expect(page.getByRole('heading',{name:'Demo supervised internship',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Save unverified employer'})).toHaveCount(0);
 await expect(page.getByRole('region',{name:'Employer register'})).toHaveCount(0);
 expect(fixture.requests.some(r=>r.name==='unipathway_employer_organisations'||r.name==='unipathway_employer_memberships')).toBe(false);
 expect(fixture.requests.filter(r=>r.name.startsWith('unipathway_employer_')&&!['GET','HEAD','OPTIONS'].includes(r.method))).toEqual([]);
});
test('owner centre switching discards the previous employer draft and register',async({context,page})=>{
 const fixture=await isolated(context,'superadmin',records());
 await page.goto('/landlord/employers');await dismissConsent(page);
 await expect(page.getByRole('heading',{name:'Demo Software Studio',exact:true})).toBeVisible();
 await page.getByLabel('Organisation name',{exact:true}).fill('Draft for first centre only');
 await page.getByLabel('Centre',{exact:true}).selectOption(secondCentre);
 await expect(page.getByRole('heading',{name:'Demo Other Centre',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Demo Software Studio',exact:true})).toHaveCount(0);
 await expect(page.getByLabel('Organisation name',{exact:true})).toBeEmpty();
 expect(fixture.requests.some(r=>r.name==='unipathway_employer_organisations'&&r.params.get('tenant_id')==='eq.'+secondCentre)).toBe(true);
});


function verifiedPrivacy(fixture:Awaited<ReturnType<typeof academicRecords>>,role:string){
 fixture.rpc.set('get_uni_employer_privacy_release',request=>{
  expect(request.body?.p_tenant).toBe(tenant);
  expect(request.body?.p_role).toBe(role);
  return {body:{version:'unipathway-employer-privacy-v1',tenant,actor:user.id,role,ready:true}};
 });
}
function recruitmentRecords(){
 const tables=records();
 tables.unipathway_employer_memberships.push({id:id(401),tenant_id:tenant,user_id:user.id,organisation_id:id(101),status:'verified',unipathway_employer_organisations:{name:'Demo Software Studio',sector:'Technology',status:'verified'}});
 tables.unipathway_employer_opportunities.push({id:id(402),tenant_id:tenant,organisation_id:id(101),title:'Demo QA internship',employer_display_name:'Demo Software Studio',opportunity_type:'internship',city:'Jhelum',country:'Pakistan',remote:false,role_description:'Synthetic supervised training',safety_requirements:null,stipend_details:null,application_deadline:null,status:'published',created_at:'2026-12-05T12:00:00Z'});
 tables.unipathway_employer_applications.push(
  {id:id(403),tenant_id:tenant,student_id:user.id,opportunity_id:id(402),status:'submitted',statement:'Synthetic consented statement',applicant_consent_at:'2026-12-05T12:00:00Z',created_at:'2026-12-05T12:00:00Z'},
  {id:id(404),tenant_id:tenant,student_id:id(990),opportunity_id:id(402),status:'withdrawn',statement:'Synthetic withdrawn statement',applicant_consent_at:'2026-12-05T12:00:00Z',created_at:'2026-12-05T12:00:00Z'}
 );
 return tables;
}
test('student withdrawal requires confirmation and a scoped returned receipt',async({context,page})=>{
 const tables=recruitmentRecords(),fixture=await isolated(context,'student',tables);
 verifiedPrivacy(fixture,'student');
 fixture.overrides.set('unipathway_employer_applications',request=>{
  if(request.method!=='PATCH')return;
  expect(request.params.get('tenant_id')).toBe('eq.'+tenant);
  expect(request.params.get('student_id')).toBe('eq.'+user.id);
  expect(request.params.get('id')).toBe('eq.'+id(403));
  expect(request.params.get('status')).toBe('eq.submitted');
  expect(request.body).toEqual({status:'withdrawn'});
  const row=tables.unipathway_employer_applications[0];row.status='withdrawn';return {body:row};
 });
 await page.setViewportSize({width:390,height:900});
 await page.goto('/student/opportunities');await dismissConsent(page);
 await page.getByRole('button',{name:/My applications/}).click();
 await page.getByRole('button',{name:'Withdraw application',exact:true}).click();
 expect(fixture.requests.filter(r=>r.name==='unipathway_employer_applications'&&r.method==='PATCH')).toHaveLength(0);
 await page.getByRole('button',{name:'Confirm withdrawal'}).click();
 await expect(page.getByText('Withdrawal recorded. Your application history is retained.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Withdraw application',exact:true})).toHaveCount(0);
});
test('employer reads one consenting statement on demand without returning withdrawn applicants',async({context,page})=>{
 const tables=recruitmentRecords(),fixture=await isolated(context,'employer_partner',tables);
 verifiedPrivacy(fixture,'employer_partner');
 await page.goto('/employer/internships');await dismissConsent(page);
 await page.getByRole('button',{name:'Review applicants',exact:true}).click();
 const region=page.getByRole('region',{name:'Consented applicants'});
 await expect(region.getByRole('button',{name:/Read application/})).toHaveCount(1);
 expect(fixture.requests.filter(r=>r.name==='unipathway_employer_applications'&&r.params.get('select')?.includes('statement'))).toHaveLength(0);
 await region.getByRole('button',{name:/Read application/}).click();
 await expect(region.getByText('Synthetic consented statement')).toBeVisible();
 await expect(region.getByText('Synthetic withdrawn statement')).toHaveCount(0);
 expect(fixture.requests.some(r=>r.name==='unipathway_employer_applications'&&r.params.get('id')==='eq.'+id(403)&&r.params.get('tenant_id')==='eq.'+tenant)).toBe(true);
 await region.getByRole('button',{name:'Close statement'}).click();
 await expect(region.getByText('Synthetic consented statement')).toHaveCount(0);
});
test('centre review records a permitted stage with exact previous status',async({context,page})=>{
 const tables=recruitmentRecords(),fixture=await isolated(context,'centre_director',tables);
 verifiedPrivacy(fixture,'centre_director');
 fixture.overrides.set('unipathway_employer_applications',request=>{
  if(request.method!=='PATCH')return;
  expect(request.params.get('tenant_id')).toBe('eq.'+tenant);
  expect(request.params.get('opportunity_id')).toBe('eq.'+id(402));
  expect(request.params.get('status')).toBe('eq.submitted');
  expect(request.body).toEqual({status:'screening'});
  const row=tables.unipathway_employer_applications[0];row.status='screening';return {body:row};
 });
 await page.goto('/director/employers');await dismissConsent(page);
 const panel=page.getByRole('region',{name:'Recruitment application review'});
 await panel.getByRole('button',{name:'Start screening',exact:true}).click();
 expect(fixture.requests.filter(r=>r.name==='unipathway_employer_applications'&&r.method==='PATCH')).toHaveLength(0);
 await panel.getByRole('button',{name:'Confirm decision'}).click();
 await expect(page.getByText('Saved with a confirmed centre-scoped receipt.')).toBeVisible();
 await expect(panel.getByRole('button',{name:'Shortlist',exact:true})).toBeVisible();
});

test('employer cannot retrieve applicant summaries or statements before protected release verification',async({context,page})=>{
 const tables=recruitmentRecords(),fixture=await isolated(context,'employer_partner',tables);
 await page.goto('/employer/internships');await dismissConsent(page);
 await expect(page.getByText('Applicant records withheld until the protected recruitment service is verified.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Review applicants',exact:true})).toBeDisabled();
 expect(fixture.requests.filter(r=>r.name==='unipathway_employer_applications')).toHaveLength(0);
});
test('student can browse roles but cannot submit or withdraw applicant data before protected release verification',async({context,page})=>{
 const tables=recruitmentRecords();tables.unipathway_employer_applications=[];
 const fixture=await isolated(context,'student',tables);
 await page.goto('/student/opportunities');await dismissConsent(page);
 await expect(page.getByText(/Online applicant actions are paused/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Apply with consent',exact:true})).toBeDisabled();
 expect(fixture.requests.filter(r=>r.name==='unipathway_employer_applications'&&!['GET','HEAD','OPTIONS'].includes(r.method))).toHaveLength(0);
});

test('director register uses the seat RPC through proposal, independent review, reservation and release',async({context,page})=>{
 test.setTimeout(180000);
 const {PGlite}=await import('@electric-sql/pglite');
 const {setupTraining}=await import('../scripts/lib/corporate-school-fixture.mjs');
 const db=new PGlite();
 try{
  const act=await setupTraining(db,tenant,secondCentre);
  const tables=records();
  tables.unipathway_employer_organisations[0].id=tenant;
  const fixture=await isolated(context,'centre_director',tables);
  verifiedPrivacy(fixture,'centre_director');
  await db.exec(`
   insert into schools(id,tenant_id,name,code) values('${id(201)}','${tenant}','Technology','technology');
   insert into course_catalogue(tenant_id,school_id,title,slug,course_family,active,approval_status)
   values('${tenant}','${id(201)}','Synthetic computing','computing','custom_corporate',true,'approved');
   set test.actor='${user.id}';set role authenticated;`);
  for(const table of ['schools','course_catalogue','corporate_learning_accounts','corporate_course_offers','corporate_seat_allocations']){
   fixture.overrides.set(table,async req=>{
    expect(req.method).toBe('GET');
    expect(req.params.get('tenant_id')).toBe('eq.'+tenant);
    return {body:(await db.query('select * from public.'+table)).rows};
   });
  }
  fixture.rpc.set('manage_uni_corporate_training',async req=>{
   const p=req.body!;
   return {body:await act(p.p_action,{tenant:p.p_tenant,org:p.p_employer,course:p.p_course,
    offer:p.p_offer,revision:p.p_revision,proof:p.p_evidence,refs:p.p_refs,seats:p.p_capacity})};
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto('/director/employers');await dismissConsent(page);
  const panel=page.getByRole('region',{name:'Corporate training'});
  await panel.getByText('Open seat register').click();
  await panel.getByLabel('Verified employer').selectOption(tenant);
  const choice=panel.getByLabel('Training school');
  await expect(choice.locator('option')).toHaveCount(13);
  await choice.selectOption('business');
  await expect(panel.getByText(/No active, approved/)).toBeVisible();
  for(const {slug} of teachingSchools){
   if(slug!=='technology'){
    await db.exec(`reset role;insert into schools(tenant_id,name,code) values('${tenant}','${slug}','${slug}');
     insert into course_catalogue(tenant_id,school_id,title,slug,course_family,active,approval_status)
      select tenant_id,id,'Synthetic computing',code,'custom_corporate',true,'approved' from schools where code='${slug}';
     set role authenticated;`);
    await panel.getByText('Refresh register').click();
   }
   await panel.getByLabel('Verified employer').selectOption(tenant);
   await choice.selectOption(slug);
   await panel.getByLabel('Approved course').selectOption({label:'Synthetic computing'});
   await panel.getByLabel('Agreed places').fill('4');
   await panel.getByLabel('Evidence reference').fill('AGREE-'+slug);
   await panel.getByText('Propose agreement').click();
   await expect(panel.getByText(/Awaiting another centre director/)).toBeVisible();
   const offer=(await db.query<{id:string}>('select id from corporate_course_offers where status=\'proposed\'')).rows[0].id;
   await db.exec(`set test.actor='${id(455)}'`);
   await act('confirm',{offer,revision:0,proof:'REVIEW-123'});
   await db.exec(`set test.actor='${user.id}'`);
   await panel.getByText('Refresh register').click();
   const agreement=panel.getByRole('article').filter({hasText:'AGREE-'+slug});
   await agreement.getByLabel('Employee codes to reserve').fill('TEAM-1, TEAM-2');
   await agreement.getByText('Reserve seats').click();
   await expect(agreement.getByText(/2 of 4 places used/)).toBeVisible();
   await agreement.getByLabel('Employee codes to release').fill('TEAM-2');
   await agreement.getByText('Release seats').click();
   await expect(agreement.getByText(/1 of 4 places used/)).toBeVisible();
  }
  expect((await db.query('select id from corporate_learners')).rows).toHaveLength(0);
  expect((await db.query('select id from uni_corporate_events')).rows).toHaveLength(48);
 }finally{await db.close()}
});
