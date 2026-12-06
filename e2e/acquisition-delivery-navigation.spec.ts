import {test,expect} from '@playwright/test';
import {dismissConsent} from './support/layoutEvidence';

for(const width of [360,390,768,1440]){
 test(`Jhelum course discovery keeps delivery preference at ${width}px`,async({context,page})=>{
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
   if(url.hostname==='unipathway-browser-ci.invalid')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'});
   return route.abort();
  });
  await page.setViewportSize({width,height:900});
  await page.goto('/jhelum?channel=flyer');
  await dismissConsent(page);
  await page.getByRole('button',{name:'Online',exact:true}).click();
  await expect(page).toHaveURL(/mode=online/);
  await page.reload();
  await expect(page.getByRole('button',{name:'Online',exact:true})).toHaveAttribute('aria-pressed','true');
  const fees=page.getByRole('link',{name:/View indicative fees\s*:\s*IELTS preparation/});
  await expect(fees).toHaveAttribute('href',/programme=ielts/);
  await expect(fees).toHaveAttribute('href',/channel=flyer/);
  await fees.click();
  await expect(page).toHaveURL(/\/fees\?/);
  await expect(page.getByRole('main').getByRole('combobox').first()).toHaveValue('ielts');
  await page.goBack();
  await expect(page.getByRole('button',{name:'Online',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.goBack();
  await expect(page.getByRole('button',{name:'In class',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 });
}
