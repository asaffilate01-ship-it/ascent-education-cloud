import {dismissConsent} from './support/layoutEvidence';
import {test,expect} from '@playwright/test';
import {teachingSchools} from '../src/lib/schoolRoutes';

for(const width of [390,768,1440]){
 test('all twelve schools route enquiries, teacher applications and jobs at '+width,async({page})=>{
  test.setTimeout(150000);
  await page.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await page.setViewportSize({width,height:920});
  await page.goto('/schools');
  await dismissConsent(page);
  const main=page.getByRole('main');
  await expect(main.getByRole('link',{name:/School of/})).toHaveCount(12);
  for(const school of teachingSchools){
   const path='/schools/'+school.slug;
   await expect(main.locator('a[href="'+path+'"]').first()).toBeVisible();
   await main.locator('a[href="'+path+'"]').first().click();
   await expect(main.locator('h1')).toHaveText(school.title);
   await expect(main.locator('a a')).toHaveCount(0);
   await expect(main.locator('a[href*="/demo"]')).toHaveCount(0);
   for(const target of ['/jobs','/teach-with-us'])await expect(main.locator('a[href="'+target+'?school='+school.slug+'"]')).toBeVisible();
   await expect(main.locator('a[href="/student/courses"]')).toBeVisible();
   await expect(main.locator('a[href="/lecturer/teaching"]')).toBeVisible();
   await expect(main.locator('a[href^="/apply?area="]').first()).toHaveAttribute('href','/apply?area='+(school.slug==='finance'?'accounting':school.slug));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
   await main.getByRole('link',{name:'All schools',exact:true}).click();
   await expect(main.getByRole('link',{name:/School of/})).toHaveCount(12);
  }
 });
}
