import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
const dist = resolve('dist');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  for (const width of [360, 390, 768, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 920 },
      hasTouch: true,
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
      colorScheme: width === 768 ? 'dark' : 'light',
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== 'https://preview.invalid') return r.abort();
      let file = resolve(dist, '.' + url.pathname);
      if (!file.startsWith(dist + sep)) return r.abort();
      if (r.request().resourceType() === 'document') file += '/index.html';
      return existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    const fits = async () => {
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        )
        .toBe(true);
    };
    const capture = async (name) => {
      if (process.env.REVIEW_DIR)
        await page.screenshot({
          path: process.env.REVIEW_DIR + '/' + name + '-' + width + '.png',
        });
    };
    await page.goto('https://preview.invalid/tuition');
    await page.getByRole('button', { name: 'Reject all' }).click();
    await page
      .getByRole('link', { name: 'Cambridge O Level', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Cambridge O Level tuition' }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await fits();
    await capture('path');
    const budget = page.getByText('Compare fees for multiple learners', { exact: true });
    await budget.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Estimated family total · PKR 6,000')).toBeVisible();
    await page.getByRole('group', { name: 'Learner 2' }).getByLabel('Delivery').selectOption('centre');
    await expect(page.getByText('Estimated family total · PKR 7,000')).toBeVisible();
    await page.getByRole('group', { name: 'Learner 2' }).getByLabel('Subjects').selectOption('3');
    await expect(page.getByText('Known subtotal · PKR 3,000')).toBeVisible();
    await fits();
    if (width === 390) {
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      await fits();
      await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    }
    await capture('family-budget');
    await budget.focus();
    await page.keyboard.press('Enter');
    const button = (name) => page.getByRole('button', { name, exact: true });
    await button('Continue').click();
    await page.getByLabel('Mathematics', { exact: true }).check();
    await page.getByLabel('Physics', { exact: true }).check();
    for (const subject of ['Biology', 'English'])
      await page.getByLabel(subject, { exact: true }).check();
    await expect(page.getByLabel('Chemistry', { exact: true })).toBeDisabled();
    for (const subject of ['Biology', 'English'])
      await page.getByLabel(subject, { exact: true }).uncheck();
    await button('Continue').click();
    await page.getByRole('button', { name: /Jhelum centre PKR/ }).click();
    await page.getByLabel('Preferred class time').selectOption('evening');
    await page.getByLabel('Budget period').selectOption('6');
    await expect(page.getByText(/Estimated total · PKR 48,000/)).toBeVisible();
    await fits();
    await button('Continue').click();
    await page
      .getByRole('link', { name: 'Request a trial lesson', exact: true })
      .click();
    await expect(page.getByLabel('Preferred time window')).toHaveValue(
      'evening',
    );
    await expect(page.getByLabel('Course interest (optional)')).toHaveValue(
      'intl9',
    );
    await page.getByRole('link', { name: 'Review enquiry' }).click();
    await expect(page.getByLabel('Message *')).toHaveValue(
      /Mathematics \+ Physics.*PKR 8,000/,
    );
    assert(!/Physics|guardian|Mathematics/i.test(page.url()));
    await page
      .getByRole('link', { name: 'Change request preferences' })
      .click();
    await expect(page.getByText(/Mathematics \+ Physics/)).toBeVisible();
    await page.getByLabel('Programme', { exact: true }).selectOption('acca');
    await expect(page.getByText(/Mathematics \+ Physics/)).toHaveCount(0);
    await page.goto('https://preview.invalid/prospectus');
    await button('Family guide').click();
    await fits();
    if (width === 390) {
      await page.evaluate(
        () => (document.documentElement.style.fontSize = '200%'),
      );
      await fits();
    }
    await capture('guide');
    assert.deepEqual(errors, []);
    console.log('Family journey verified', width);
    await page.close();
  }
} finally {
  await browser.close();
}

