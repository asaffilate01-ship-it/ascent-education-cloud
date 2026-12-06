import {test,expect} from '@playwright/test';
import {KNOWN_UNIPATHWAY_ROLES} from '../src/lib/roleMembership';
import {trainingRoleLabels,workflowsForRole,newTrainingState} from '../src/lib/demoTraining';

test('one public practice code opens all role workflows without institutional network requests',async({context,page})=>{
 test.setTimeout(120000);
 const remote:string[]=[];
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  remote.push(url.hostname);
  return route.abort();
 });
 await page.setViewportSize({width:390,height:850});
 await page.goto('/demo/training?role=agent');
 await expect(page.getByRole('heading',{name:'Practise the UniPathway journey'})).toBeVisible();
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex, nofollow');
 const code=page.getByLabel('Practice access code');
 await code.fill('incorrect');
 await page.getByRole('button',{name:'Start practice'}).click();
 await expect(page.getByRole('alert')).toContainText('public practice code');
 await code.fill('UNIPATHWAY');
 await page.getByRole('button',{name:'Start practice'}).click();
 await expect(page.getByRole('heading',{name:'Agent workspace'})).toBeVisible();
 const rolePicker=page.getByLabel('Switch practice role');
 const records=page.getByRole('region',{name:'Practice records'});
 const initial=newTrainingState().nextRecord;
 for(const [index,role] of KNOWN_UNIPATHWAY_ROLES.entries()){
  await rolePicker.selectOption(role);
  await expect(page.getByRole('heading',{name:trainingRoleLabels[role]+' workspace'})).toBeVisible();
  const w=workflowsForRole(role)[0];
  const action=w.steps.find(s=>s.role===role)!;
  const id='TR-'+String(initial+index).padStart(3,'0');
  await page.getByRole('button',{name:'Add practice record'}).click();
  const row=records.getByRole('listitem').filter({has:page.getByText(id,{exact:true})});
  await expect(row).toHaveCount(1);
  await row.getByRole('button',{name:action.action+' for '+id,exact:true}).click();
  await expect(page.getByRole('status')).toContainText(id);
 }
 await page.getByRole('button',{name:'Roles',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Explore all 21 practice roles'})).toBeVisible();
 await expect(page.getByText('21 / 21',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Activity',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Practice activity'})).toBeVisible();
 await expect(page.getByText('42',{exact:true})).toBeVisible();
 await rolePicker.selectOption('office_admin');
 await page.getByLabel('Role workflow').selectOption('suppliers');
 await page.getByLabel('Sample supplier').selectOption('Demo Cloud Services');
 await page.getByRole('button',{name:'Add practice record'}).click();
 const supplierId='TR-'+String(initial+21).padStart(3,'0');
 const supplier=records.getByRole('listitem').filter({has:page.getByText(supplierId,{exact:true})});
 await supplier.getByRole('button',{name:'Submit purchase request for '+supplierId}).click();
 await supplier.getByRole('button',{name:'Switch to Secretary for '+supplierId}).click();
 await expect(rolePicker).toHaveValue('secretary');
 await supplier.getByRole('button',{name:'Check practice request for '+supplierId}).click();
 await supplier.getByRole('button',{name:'Switch to Centre Director for '+supplierId}).click();
 await supplier.getByRole('button',{name:'Approve practice purchase for '+supplierId}).click();
 await supplier.getByRole('button',{name:'Switch to Finance Officer for '+supplierId}).click();
 await supplier.getByRole('button',{name:'Record simulated supplier receipt for '+supplierId}).click();
 await expect(supplier).toContainText('Practice procurement complete');
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(rolePicker).toBeVisible();
  await page.screenshot({path:test.info().outputPath('training-'+width+'.png'),fullPage:true});
 }
 await page.getByRole('button',{name:'Reset practice data'}).click();
 await page.getByRole('button',{name:'Confirm reset'}).click();
 await expect(page.getByRole('status')).toContainText('Practice dataset reset');
 await expect(supplier).toHaveCount(0);
 await page.getByRole('button',{name:'End practice'}).click();
 await expect(page.getByLabel('Practice access code')).toBeVisible();
 expect(remote).toEqual([]);
});

test('fictional supplier directory supports creation, correction and rework without real account data',async({context,page})=>{
 const remote:string[]=[];
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  remote.push(url.hostname);return route.abort();
 });
 await page.setViewportSize({width:390,height:850});
 await page.goto('/demo/training?role=office_admin');
 await page.getByLabel('Practice access code').fill('UNIPATHWAY');
 await page.getByRole('button',{name:'Start practice'}).click();
 await page.getByLabel('Role workflow').selectOption('suppliers');
 await page.getByText('Manage fictional examples (4)',{exact:true}).click();
 await page.getByRole('button',{name:'Add fictional example'}).click();
 await expect(page.getByText('Manage fictional examples (5)',{exact:true})).toBeVisible();
 await page.getByLabel('Sample supplier',{exact:true}).selectOption({label:'Demo supplier 05'});
 await page.getByRole('button',{name:'Add practice record'}).click();
 const id='TR-'+String(newTrainingState().nextRecord).padStart(3,'0');
 const record=page.getByRole('region',{name:'Practice records'}).getByRole('listitem').filter({has:page.getByText(id,{exact:true})});
 await expect(record).toContainText('Demo supplier 05');
 await record.getByText('Review or correct '+id,{exact:true}).click();
 await record.getByLabel('Revised fictional selection').selectOption({label:'Demo Cloud Services'});
 await record.getByRole('button',{name:'Save correction'}).click();
 await expect(record).toContainText('Demo Cloud Services');
 await record.getByRole('button',{name:'Submit purchase request for '+id}).click();
 await record.getByRole('button',{name:'Switch to Secretary for '+id}).click();
 await record.getByText('Review or correct '+id,{exact:true}).click();
 await record.getByRole('button',{name:'Return to previous step'}).click();
 await expect(record).toContainText('Purchase request draft');
 await record.getByRole('button',{name:'Switch to Office Administrator for '+id}).click();
 await record.getByRole('button',{name:'Submit purchase request for '+id}).click();
 await expect(record).toContainText('Requested');
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await page.getByRole('button',{name:'Reset practice data'}).click();
 await page.getByRole('button',{name:'Confirm reset'}).click();
 await expect(page.getByText('Manage fictional examples (4)',{exact:true})).toBeVisible();
 await expect(record).toHaveCount(0);
 expect(remote).toEqual([]);
});

test('payment practice reconciles distinct guardian Raast and student Adyen shares without network calls',async({context,page})=>{
 test.setTimeout(90000);
 const remote:string[]=[];
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  remote.push(url.hostname);return route.abort();
 });
 await page.setViewportSize({width:390,height:850});
 await page.goto('/demo/training?role=student');
 await page.getByLabel('Practice access code').fill('UNIPATHWAY');
 await page.getByRole('button',{name:'Start practice'}).click();
 await page.getByRole('button',{name:'Payment practice',exact:true}).click();
 const role=page.getByLabel('Switch practice role');
 const invoice=page.getByLabel('Fictional invoice');
 await invoice.selectOption('DEMO-INV-002');
 await page.getByLabel('Payment channel',{exact:true}).selectOption('adyen');
 await page.getByLabel('Amount in PKR').fill('10000');
 await page.getByRole('button',{name:'Submit practice receipt'}).click();
 const ledger=page.getByRole('region',{name:'Fictional receipts'});
 await expect(ledger).toContainText('Adyen · student');
 await expect(ledger).toContainText('pending');
 await role.selectOption('parent_guardian');
 await expect(invoice).toHaveValue('DEMO-INV-002');
 await page.getByLabel('Payment channel',{exact:true}).selectOption('raast');
 await page.getByLabel('Amount in PKR').fill('5000');
 await page.getByRole('button',{name:'Submit practice receipt'}).click();
 await expect(ledger).toContainText('Raast · guardian');
 await expect(ledger).not.toContainText('Adyen · student');
 await role.selectOption('finance_officer');
 await invoice.selectOption('DEMO-INV-002');
 const adyen=ledger.getByRole('listitem').filter({hasText:'Adyen · student'});
 const raast=ledger.getByRole('listitem').filter({hasText:'Raast · guardian'});
 await adyen.getByRole('button',{name:'Simulate card authorisation'}).click();
 await expect(adyen).toContainText('authorised');
 await adyen.getByRole('button',{name:'Verify practice settlement'}).click();
 await raast.getByRole('button',{name:'Verify practice settlement'}).click();
 await expect(adyen).toContainText('verified');
 await expect(raast).toContainText('verified');
 // The original guardian receipt is preserved while a partial refund is handed
 // through finance and a different role for approval.
 await role.selectOption('parent_guardian');
 await invoice.selectOption('DEMO-INV-002');
 const refunds=page.getByRole('region',{name:'Fictional refund review'});
 await refunds.getByLabel('Refund amount in PKR',{exact:true}).fill('1250');
 await refunds.getByRole('button',{name:'Request practice refund',exact:true}).click();
 await expect(refunds).toContainText('requested');
 await role.selectOption('finance_officer');
 await invoice.selectOption('DEMO-INV-002');
 await refunds.getByRole('button',{name:'Review practice refund',exact:true}).click();
 await expect(refunds).toContainText('reviewed');
 await expect(refunds.getByRole('button',{name:'Approve practice refund',exact:true})).toHaveCount(0);
 await role.selectOption('centre_director');
 await invoice.selectOption('DEMO-INV-002');
 await refunds.getByRole('button',{name:'Approve practice refund',exact:true}).click();
 await expect(refunds).toContainText('approved');
 await role.selectOption('finance_officer');
 await invoice.selectOption('DEMO-INV-002');
 await refunds.getByRole('button',{name:'Record fictional refund completion',exact:true}).click();
 await expect(refunds).toContainText('completed');
 await expect(raast).toContainText('verified');
 await expect(page.getByText('Due: PKR 1,250.00',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Add practice invoice'}).click();
 await expect(invoice.locator('option')).toHaveCount(4);
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await page.getByRole('button',{name:'Reset practice data'}).click();
 await page.getByRole('button',{name:'Confirm reset'}).click();
 await expect(invoice.locator('option')).toHaveCount(3);
 await expect(ledger).toContainText('No receipts for this invoice and role.');
 expect(remote).toEqual([]);
});

test('task inbox finds an exact cross-workflow handoff on mobile, tablet and desktop',async({context,page})=>{
 const remote:string[]=[];
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  remote.push(url.hostname);return route.abort();
 });
 await page.setViewportSize({width:360,height:850});
 await page.goto('/demo/training?role=office_admin');
 await page.getByLabel('Practice access code').fill('UNIPATHWAY');
 await page.getByRole('button',{name:'Start practice'}).click();
 await page.getByLabel('Role workflow').selectOption('suppliers');
 await page.getByRole('button',{name:'Add practice record'}).click();
 const id='TR-'+String(newTrainingState().nextRecord).padStart(3,'0');
 await page.getByRole('button',{name:'My tasks',exact:true}).click();
 const inbox=page.getByRole('region',{name:'Role task inbox'});
 await inbox.getByLabel('Find tasks across workflows').fill(id);
 await expect(inbox.getByRole('listitem')).toHaveCount(1);
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(page.getByRole('navigation',{name:'Training views'})).toBeVisible();
 }
 await inbox.getByRole('button',{name:'Open practice task '+id,exact:true}).click();
 const records=page.getByRole('region',{name:'Practice records'});
 await expect(records.getByLabel('Find practice records')).toHaveValue(id);
 const row=records.getByRole('listitem').filter({has:page.getByText(id,{exact:true})});
 await row.getByRole('button',{name:'Submit purchase request for '+id}).click();
 await row.getByRole('button',{name:'Switch to Secretary for '+id}).click();
 await expect(records.getByLabel('Find practice records')).toHaveValue(id);
 await expect(row.getByRole('button',{name:'Check practice request for '+id})).toBeVisible();
 await page.getByRole('button',{name:'My tasks',exact:true}).click();
 await inbox.getByLabel('Find tasks across workflows').fill(id);
 await expect(inbox.getByRole('listitem')).toHaveCount(1);
 expect(remote).toEqual([]);
});

test('finance academy practice replays trades and financial models without remote requests',async({context,page})=>{
 const remote:string[]=[];
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();remote.push(url.hostname);return route.abort();});
 await page.setViewportSize({width:390,height:850});
 await page.goto('/demo/training?role=student');
 await page.getByLabel('Practice access code').fill('UNIPATHWAY');
 await page.getByRole('button',{name:'Start practice'}).click();
 await page.getByRole('button',{name:'Finance learning lab',exact:true}).click();
 const lab=page.getByRole('region',{name:'Synthetic trading practice'});
 await lab.getByLabel('Market exercise').selectOption('future');
 await lab.getByRole('button',{name:'Open practice position'}).click();
 await lab.getByRole('button',{name:'Advance fictional price'}).click();
 await lab.getByRole('button',{name:'Close practice position'}).click();
 await expect(lab.getByRole('region',{name:'Fictional trade journal'})).toContainText('Net 1.70 credits');
 await page.getByRole('button',{name:'Investment banking models',exact:true}).click();
 const models=page.getByRole('region',{name:'Financial modelling exercises'});
 await expect(models).toContainText('-2.50');
 await models.getByLabel('Discount rate / WACC (%)',{exact:true}).fill('2');
 await expect(models.getByRole('alert')).toContainText('WACC must');
 await models.getByRole('button',{name:'Restore valuation example'}).click();
 await expect(models.getByRole('alert')).toHaveCount(0);
 await page.getByRole('button',{name:'Islamic finance concepts',exact:true}).click();
 await page.getByRole('radio',{name:'Murabaha',exact:true}).check();
 await expect(page.getByRole('region',{name:'Islamic finance conceptual exercises'})).toContainText('Concept identified.');
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:850});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(page.getByRole('navigation',{name:'Finance learning areas'})).toBeVisible();
 }
 await page.getByRole('button',{name:'Paper trading exercises',exact:true}).click();
 await expect(lab.getByRole('region',{name:'Fictional trade journal'})).toContainText('Net 1.70 credits');
 expect(remote).toEqual([]);
});
