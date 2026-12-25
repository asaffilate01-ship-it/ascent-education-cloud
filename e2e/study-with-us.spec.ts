import { test, expect } from '@playwright/test';
import { dismissConsent } from './support/layoutEvidence';
for (const width of [360, 390, 768, 1440])
  test('study enquiry  ' + width, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 910 });
    await page.addInitScript(() =>
      Object.assign(window, {
        turnstile: {
          render: (_: unknown, o: { callback: (s: string) => void }) => {
            o.callback('synthetic-only-token-12345');
            return 'test';
          },
          remove: () => {},
        },
      }),
    );
    const refs: string[] = [];
    await page.route('**/*', async (route) => {
      const u = new URL(route.request().url());
      if (['127.0.0.1', 'localhost'].includes(u.hostname))
        return route.continue();
      if (
        u.hostname === 'unipathway-browser-ci.invalid' &&
        u.pathname.endsWith('/unipathway-public-message')
      ) {
        const body = route.request().postDataJSON();
        expect(body.study_profile).toMatchObject({
          learner: 'Example Student',
          contact: 'Example Parent',
          level: 'Class 10',
          stage: 'BISE',
          course: 'Maths and Biology',
          internet: 'Reliable',
        });
        refs.push(body.request_id);
        return route.fulfill({
          json: {
            request_id: body.request_id,
            channel: 'admissions',
            ok: true,
            recorded: true,
            team_accepted: true,
            receipt_accepted: refs.length > 1,
            retry_available: refs.length === 1,
          },
        });
      }
      return route.abort();
    });
    await page.goto('/study-with-us?school=tuition');
    await dismissConsent(page);
    const control = (key: string) => page.locator('#study-' + key);
    const next = async () => {
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.locator('main form button[type=submit]').click();
    };
    await control('role').selectOption('Parent');
    await control('learner').fill('Example Student');
    await control('age').fill('15');
    await control('city').fill('Jhelum');
    await control('status').selectOption('At school');
    await control('highest').fill('Class 9');
    await control('english').selectOption('Intermediate');
    await next();
    await control('level').selectOption('Class 10');
    await control('course').fill('Maths and Biology');
    await control('stage').fill('BISE');
    await next();
    await control('mode').selectOption('Hybrid');
    await control('devices').selectOption('Tablet');
    await control('internet').selectOption('Reliable');
    await control('load').selectOption('Part time');
    await control('start').selectOption('As soon as possible');
    await control('payer').selectOption('Parent or guardian');
    await next();
    await expect(control('availability')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await control('availability').fill('Sunday afternoons');
    await next();
    await control('goal').selectOption('Pass an exam');
    await next();
    await control('contact').fill('Example Parent');
    await control('email').fill('synthetic@example.invalid');
    await control('phone').fill('03000000000');
    await control('preference').selectOption('Email');
    await next();
    await page.locator('main form input[type=checkbox]').check();
    await next();
    await expect(
      page.getByRole('button', { name: 'Retry enquiry' }),
    ).toBeEnabled();
    await next();
    await expect(
      page.getByRole('heading', { name: 'Enquiry recorded' }),
    ).toBeVisible();
    expect(refs).toEqual([refs[0], refs[0]]);
  });

test('mobile study and teaching shortcuts stay visible and preserve the enquiry', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.route('**/*', (r) =>
    ['127.0.0.1', 'localhost'].includes(new URL(r.request().url()).hostname)
      ? r.continue()
      : r.abort(),
  );
  await page.setViewportSize({ width: 390, height: 812 });
  await page.goto('/schools/finance');
  await dismissConsent(page);
  const header = page.locator('header').first();
  const study = header.getByRole('link', {
    name: 'Study with us',
    exact: true,
  });
  const teach = header.getByRole('link', {
    name: 'Teach with us',
    exact: true,
  });
  await expect(study).toHaveAttribute('href', '/study-with-us?school=finance');
  await expect(teach).toHaveAttribute('href', '/teach-with-us');
  for (const width of [320, 360, 375, 390, 430, 768, 1023]) {
    await page.setViewportSize({ width, height: 812 });
    await expect(study).toBeInViewport();
    await expect(teach).toBeInViewport();
    for (const link of [study, teach])
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await header.evaluate((el) => el.offsetHeight)).toBeLessThan(100);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await expect(study).toBeInViewport();
  await expect(teach).toBeInViewport();
  expect(await header.evaluate(el => el.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await study.click();
  await page.locator('#study-learner').fill('Synthetic Learner');
  await page
    .getByRole('navigation', { name: 'Quick navigation' })
    .getByRole('link', { name: 'Study', exact: true })
    .click();
  await expect(page.locator('#study-enquiry')).toBeFocused();
  await expect(page.locator('#study-learner')).toHaveValue('Synthetic Learner');
  await expect(
    page.getByRole('link', { name: 'Open WhatsApp chat' }),
  ).toHaveCount(0);
  await teach.click();
  await expect(page).toHaveURL(/\/teach-with-us$/);
});

test('directory contact stays in flow and market enquiries keep their study area',async({page})=>{
 test.setTimeout(130000);
 await page.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 await page.setViewportSize({width:360,height:844});
 await page.goto('/tenant/unipathway/courses',{timeout:60000});
 await page.getByRole('dialog',{name:'Cookie preferences'}).waitFor({timeout:45000});
 await dismissConsent(page);
 for(const place of ['courses','schools']){
  const contact=page.getByLabel('WhatsApp contact',{exact:true});
  await expect(contact).toHaveCount(1);
  expect(await contact.evaluate(el=>getComputedStyle(el).position)).not.toBe('fixed');
  await contact.getByRole('button',{name:'Open WhatsApp chat'}).click();
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:844});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.keyboard.press('Escape');
  await expect(contact.getByRole('dialog')).toHaveCount(0);
  if(place==='courses'){
   await page.getByRole('main').getByRole('link',{name:'Explore all 12 schools'}).click();
   await expect(page.getByRole('heading',{name:'Explore our schools'})).toBeVisible();
  }
 }
 await page.goto('/schools/markets');
 await expect(page.locator('header').first().getByRole('link',{name:'Study with us',exact:true})).toHaveAttribute('href','/study-with-us?school=markets');
});
