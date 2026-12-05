import {test,expect} from '@playwright/test';

for(const width of [390,768,1440]){
 test(`fee guide preserves selection and navigation at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.goto('/fees?programme=acca&option=skills&paper=FR&mode=online&channel=facebook&market=jhelum');
  const programme=page.getByLabel('Programme',{exact:true});
  const option=page.getByLabel('Course or class',{exact:true});
  const paper=page.getByLabel('ACCA paper (optional)',{exact:false});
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
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 });
}
