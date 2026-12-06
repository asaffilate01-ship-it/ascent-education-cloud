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
