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
