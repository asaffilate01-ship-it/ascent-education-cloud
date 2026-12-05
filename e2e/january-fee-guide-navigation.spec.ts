import {test,expect} from '@playwright/test';
import {dismissConsent} from './support/layoutEvidence';

for(const width of [360,390,768,1440]){
 test(`fee guide preserves selection and navigation at ${width}px`,async({context,page})=>{
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
   if(url.hostname==='unipathway-browser-ci.invalid')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'});
   return route.abort();
  });
  await page.setViewportSize({width,height:900});
  await page.goto('/fees?programme=acca&option=skills&paper=FR&mode=online&channel=facebook&market=jhelum');
  await dismissConsent(page);
  const programme=page.getByRole('main').getByRole('combobox').nth(0);
  const option=page.getByRole('main').getByRole('combobox').nth(1);
  const paper=page.getByRole('main').getByRole('combobox').nth(2);
  await expect(programme).toHaveValue('acca');
  await expect(option).toHaveValue('skills');
  await expect(paper).toHaveValue('FR');
  await page.getByRole('button',{name:'In class',exact:true}).click();
  await expect(page).toHaveURL(/mode=centre/);
  const enquiry=page.getByRole('link',{name:'Enquire about this fee'});
  await expect(enquiry).toHaveAttribute('href',/fee_paper=FR/);
  await expect(enquiry).toHaveAttribute('href',/mode=centre/);
  await page.reload();
  await expect(paper).toHaveValue('FR');
  await expect(page.getByRole('button',{name:'In class',exact:true})).toHaveAttribute('aria-pressed','true');
  await option.selectOption('knowledge');
  await expect(paper).toHaveValue('');
  await expect(page).not.toHaveURL(/paper=/);
  await expect(page).toHaveURL(/channel=facebook/);
  await page.goBack();
  await expect(option).toHaveValue('skills');
  await expect(paper).toHaveValue('FR');
  await expect(enquiry).toHaveAttribute('href',/fee_paper=FR/);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 });
}
