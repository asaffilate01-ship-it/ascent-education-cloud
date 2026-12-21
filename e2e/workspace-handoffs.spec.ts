import {test,expect} from '@playwright/test';
import {academicRecords,tenant,user} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';

for(const [role,path,heading] of [
 ['visitor','/january','Plan your learning'],
 ['visitor','/january/tutor','Tutor & lecturer application'],
 ['marketing_officer','/marketing/webinars','Webinar invitations'],
 ['marketing_officer','/marketing/campaigns','Campaign planning'],
 ['admissions_admin','/admissions',''],
 ['student','/student','']
]){
 test('responsive workspace '+path,async({context,page},info)=>{
  test.setTimeout(75000);
  await context.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  if(role!=='visitor'){
   const fixture=await academicRecords(context,role,{tenants:[{id:tenant,slug:'synthetic-centre',status:'active'}]});
   fixture.overrides.set('profiles',()=>({body:{user_id:user.id,tenant_id:tenant,full_name:'Test account'}}));
   fixture.rpc.set('uni_lab_allowed',r=>({body:r.params.get('k')==='tech'}));
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(path);
  await dismissConsent(page);
  await expect(page.getByRole('heading',{level:1,name:heading||undefined}).first()).toBeVisible({timeout:20000});
  for(const width of [360,390,768,1440]){
   await page.setViewportSize({width,height:900});
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   if(width===360||width===1440)await info.attach('workspace-'+width,{body:await page.screenshot(),contentType:'image/png'});
  }
  if(role==='student')await expect(page.getByRole('region',{name:'Personal notebooks'})).toHaveCount(1);
  if(!heading){
   await page.getByRole('button',{name:'Skip shortcuts'}).click();
   await expect(page.locator('#workspace-work')).toBeFocused();
  }
  if(path==='/january'){
   await page.getByRole('link',{name:'Make a request'}).click();
   await expect(page.locator('#family-request')).toContainText('Your selection');
  }
 });
}
