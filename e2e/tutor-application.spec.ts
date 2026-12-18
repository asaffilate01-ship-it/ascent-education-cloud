import { test, expect } from '@playwright/test';
import { fields, readTutor } from '../supabase/functions/_shared/tutor-form';
import { dismissConsent } from './support/layoutEvidence';
for (const width of [360, 390, 768, 1440])
  test('plain text application ' + width, async ({ page }) => {
    test.setTimeout(120000);
    const online =
      process.env.VITE_UNIPATHWAY_TUTOR_INTAKE_ENABLED === 'true' &&
      !!process.env.VITE_TURNSTILE_SITE_KEY;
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
    const attempts: string[] = [];
    await page.route('**/*', async (r) => {
      const u = new URL(r.request().url());
      if (['localhost', '127.0.0.1'].includes(u.hostname)) return r.continue();
      if (
        u.hostname === 'unipathway-browser-ci.invalid' &&
        u.pathname.endsWith('/unipathway-tutor-apply')
      ) {
        const headers = {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
        };
        if (r.request().method() === 'OPTIONS')
          return r.fulfill({ headers, status: 204 });
        const b = r.request().postDataJSON();
        expect(readTutor(b.application)).toBeTruthy();
        attempts.push(b.request_id);
        return r.fulfill({
          headers,
          json:
            attempts.length === 1
              ? { ok: true }
              : {
                  request_id: b.request_id,
                  kind: 'tutor-v1',
                  reference: 'UP-123456789ABC',
                },
        });
      }
      return r.abort();
    });
    await page.goto('/teach-with-us/apply');
    await page.locator('#t-name').waitFor({ state: 'visible', timeout: 60000 });
    await dismissConsent(page);
    await expect(page.locator('#t-name')).toBeVisible();
    if (process.env.REVIEW_DIR)
      await page.screenshot({
        path: process.env.REVIEW_DIR + '/tutor-' + width + '.png',
      });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.locator('#t-name')).toBeFocused();
    const values: Record<string, string> = {
      name: 'Example Tutor',
      signature: 'Example Tutor',
      phone: '03000000000',
      whatsapp: '03000000000',
      email: 'test@example.invalid',
      start: '2027-01-15',
      hours: '12',
      years: '4.5',
      industry: '1',
      cv: 'Teaching mathematics in small groups. <b>plain text</b> '.repeat(4),
    };
    for (let i = 0; i < 5; i++) {
      for (const f of fields.filter((f) => f.step === i && !f.optional)) {
        const el = page.locator('#t-' + f.key);
        if (f.type === 'multi') await el.locator('input').first().check();
        else if (f.type === 'consent') await el.check();
        else if (f.type === 'select') await el.selectOption({ index: 1 });
        else await el.fill(values[f.key] || 'Example');
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.locator('main button[type=submit]').click();
    }
    await expect(page.locator('input[type=file]')).toHaveCount(0);
    const cvSection = page.locator('main summary').last();
    await cvSection.press('Enter');
    await expect(
      page
        .locator('main details')
        .getByText('<b>plain text</b>', { exact: false }),
    ).toBeVisible();
    if (!online) {
      const draft = page.getByRole('link', { name: 'Open email draft' });
      expect(decodeURIComponent((await draft.getAttribute('href')) || '')).toBe(
        'mailto:info@unipathway.pk?subject=Tutor Jobs – Example Tutor',
      );
      const contents = await page
        .getByRole('textbox', { name: 'Complete application', exact: true })
        .inputValue();
      expect(contents).toContain(values.cv.trim());
      expect(contents).toContain(values.email);
      expect(attempts).toHaveLength(0);
      await expect(
        page.getByRole('button', { name: 'Send application' }),
      ).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      return;
    }
    await page.getByRole('button', { name: 'Send application' }).click();
    await expect(page.getByText(/couldn’t confirm receipt/)).toBeVisible();
    await page.getByRole('button', { name: 'Send application' }).click();
    await expect(page.getByText('UP-123456789ABC')).toBeVisible();
    expect(attempts).toHaveLength(2);
    expect(attempts[0]).toBe(attempts[1]);
    expect(
      await page.evaluate(() =>
        JSON.stringify([localStorage, sessionStorage, location.href]),
      ),
    ).not.toContain('test@example.invalid');
  });
