import {test,expect} from '@playwright/test';
import {academicRecords,tenant,user} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';

for(const [role,subject,path] of [
  ['student','tech','/labs/tech'],
  ['student','language','/labs/language'],
  ['lecturer','tech','/labs/teach?subject=tech'],
  ['lecturer','language','/labs/teach?subject=language'],
]){
  test(role+' '+subject+' opens only assigned lab',async({page,context},info)=>{
    test.setTimeout(90000);
    await context.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
    const fixture=await academicRecords(context,role,{tenants:[{id:tenant,slug:'synthetic-centre',status:'active'}]});
    fixture.overrides.set('profiles',()=>({body:{user_id:user.id,tenant_id:tenant,full_name:'Lab tester'}}));
    fixture.rpc.set('uni_lab_allowed',r=>({body:r.params.get('k')===subject && r.params.get('persona_filter')===role}));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(path);
    await dismissConsent(page);
    const main=page.locator('main#dashboard-content');
    await expect(main.getByRole('navigation',{name:'Lab tools'})).toBeVisible({timeout:20000});
    for(const width of [360,390,768,1440]){
      await page.setViewportSize({width,height:900});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(width===360||width===1440) await info.attach('lab-'+width,{body:await page.screenshot(),contentType:'image/png'});
    }
    if(role==='student'){
      await main.getByRole('button',{name:subject==='tech'?'Go to exercises':'Choose an activity'}).click();
      await expect(page.locator('#lab-practice')).toBeFocused();
      await expect(main.getByRole('link',{name:'Teach this subject'})).toHaveCount(0);
    }else{
      await expect(main.getByRole('button',{name:'Open session'})).toBeDisabled();
      await expect(main.getByRole('link',{name:'Preview exercises'})).toHaveAttribute('href','/labs/'+subject);
    }
    const other=subject==='tech'?'language':'tech';
    await page.goto(role==='student'?'/labs/'+other:'/labs/teach?subject='+other);
    await expect(main.getByText('Subject assignment required')).toBeVisible();
    await expect(main.getByRole('navigation',{name:'Lab tools'})).toHaveCount(0);
  });
}
