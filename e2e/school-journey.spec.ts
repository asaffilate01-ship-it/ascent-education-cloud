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

test('school menu fits the viewport and filters subjects at each breakpoint',async({page})=>{
  await page.goto('/schools');
  await dismissConsent(page);
  for(const width of [390,768,1024,1280,1440]){
    await page.setViewportSize({width,height:830});
    const mobile=width<1024;
    const trigger=page.getByRole('button',{name:mobile?'Open menu':'Courses',exact:true});
    await expect(trigger).toBeVisible();
    if(!mobile)await expect.poll(()=>trigger.evaluate(el=>el.closest('header')!.offsetHeight)).toBeLessThan(100);
    await trigger.click();
    const panel=page.locator(mobile?'#mobile-public-navigation':'#desktop-course-navigation');
    await expect(panel.locator('a[href^="/schools/"]')).toHaveCount(12);
    expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await panel.getByRole('searchbox').fill('PCAA');
    await expect(panel.locator('a[href="/schools/aviation"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  }
});

test('home subject finder focuses the directory and restores all schools',async({page})=>{
  await page.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await page.goto('/');
  await dismissConsent(page);
  await page.getByRole('button',{name:'Search all 12 schools by subject'}).click();
  const directory=page.locator('#study-schools');
  const field=directory.getByRole('searchbox',{name:'Find a school'});
  await expect(field).toBeFocused();
  await field.fill('Quantminster');
  await expect(directory.locator('#directory-count')).toContainText('1 school ·');
  await expect(directory.locator('a[href="/schools/finance"]')).toBeVisible();
  await directory.getByRole('button',{name:'Clear search'}).click();
  await expect(field).toBeFocused();
  await expect(directory.locator('#directory-count')).toContainText('12 schools');
});
