import {test,expect,type BrowserContext} from '@playwright/test';
import {academicRecords,tenant,user} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';

async function isolated(context:BrowserContext){
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  return route.abort();
 });
}
test('signed-in jobs remains public with a single mobile navigation bar',async({context,page})=>{
 await isolated(context);
 await academicRecords(context,'student',{});
 await page.setViewportSize({width:390,height:844});
 await page.goto('/jobs');await dismissConsent(page);
 await expect(page.getByRole('heading',{name:'Find your next opportunity.'})).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Quick navigation',exact:true})).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Dashboard mobile tabs',exact:true})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
test('agent pipeline offers compact view and only selected own records',async({context,page})=>{
 await isolated(context);
 await academicRecords(context,'agent',{
  applications:[
   {id:'00000000-0000-4000-8000-000000000601',tenant_id:tenant,agent_id:user.id,student_name:'Example applicant',email:'example@example.invalid',phone:null,programme_name:'Technology preparation',stage:'lead',updated_at:'2026-12-01T00:00:00Z'},
   {id:'00000000-0000-4000-8000-000000000602',tenant_id:tenant,agent_id:'00000000-0000-4000-8000-000000000999',student_name:'Other agent applicant',stage:'lead',updated_at:'2026-12-01T00:00:00Z'}
  ]
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto('/agent');await dismissConsent(page);
 await page.getByRole('button',{name:'Compact list'}).click();
 const pipeline=page.getByRole('region',{name:'Agent application pipeline'});
 await pipeline.getByRole('button',{name:/Example applicant/}).click();
 await expect(page.getByRole('region',{name:'Selected assigned application'})).toContainText('example@example.invalid');
 await expect(pipeline.getByText('Other agent applicant')).toHaveCount(0);
 await page.getByRole('button',{name:'Stage board'}).click();
 await page.getByLabel('Hide empty stages').check();
 await expect(pipeline.getByRole('heading',{name:'New leads 1'})).toBeVisible();
 await expect(pipeline.getByRole('heading',{name:/Closed \/ lost/})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
test('lecturer media workspace is usable on phones, tablets and desktop',async({context,page})=>{
 await isolated(context);
 await academicRecords(context,'lecturer',{});
 await page.goto('/classroom/media');await dismissConsent(page);
 await expect(page.getByRole('heading',{level:1,name:'Media operations'})).toBeVisible();
 await expect(page.getByRole('link',{name:/Private lesson archive/})).toHaveAttribute('href','/lecturer/lesson-archive');
 const check=page.getByLabel('Verify the assigned session, room, named tutor and recording permission.');
 await check.check();
 await expect(page.getByText('1 of 6 items checked')).toBeVisible();
 await page.getByRole('button',{name:'Reset checklist'}).click();
 await expect(check).not.toBeChecked();
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 }
});
