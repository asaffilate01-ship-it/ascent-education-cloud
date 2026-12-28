import {test,expect} from '@playwright/test';
import {academicRecords,tenant,user} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';

// Re-run the positive and negative subject checks from PR #580 with synthetic identities.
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
