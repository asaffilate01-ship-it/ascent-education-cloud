import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
const dist = resolve('dist');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const manifest = JSON.parse(
    readFileSync('dist/manifest.webmanifest', 'utf8'),
  );
  for (const path of ['/teach-with-us/apply', '/online', '/jhelum', '/offline.html'])
    assert(manifest.shortcuts.some((item) => item.url === path));
  for (const base of ['/jhelum', '/online']) {
    const html = readFileSync('dist' + base + '/index.html', 'utf8');
    for (const area of ['tuition', 'ielts', 'acca', 'technology'])
      assert(html.includes('href="' + base + '/' + area + '"'));
  }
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
    await page.goto('https://preview.invalid/jhelum/technology?channel=google');
    await page.getByRole('button', { name: 'Reject all' }).click();
    assert.equal(
      await page.getByLabel('WhatsApp contact', { exact: true }).count(),
      0,
    );
    const sample = page.getByRole('region', { name: 'Course preview' });
    await sample.getByRole('button').nth(1).click();
    await sample.getByText('Correct.', { exact: true }).waitFor();
    await sample.getByLabel('Fee example').selectOption({ label: 'Python' });
    await sample.getByText('PKR 10,000', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Online', exact: true }).click();
    await sample.getByText('PKR 8,000', { exact: true }).waitFor();
    const fee = new URL(
      await sample
        .getByText('Check this fee and exclusions')
        .getAttribute('href'),
      page.url(),
    );
    assert.equal(fee.searchParams.get('option'), 'python');
    assert.equal(fee.searchParams.get('channel'), 'google');
    assert.equal(fee.searchParams.get('mode'), 'online');
    const fits = async () => {
      const bad = await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth + 1
          ? []
          : Array.from(document.querySelectorAll('body *'))
              .filter((n) => n.getBoundingClientRect().right > innerWidth + 1)
              .slice(0, 12)
              .map((n) => [
                n.tagName,
                n.className,
                String(n.textContent).slice(0, 32),
                n.getBoundingClientRect().right,
              ]),
      );
      if (bad.length) console.log(bad);
      assert.equal(bad.length, 0);
    };
    await fits();
    if (process.env.REVIEW_DIR)
      await sample.screenshot({
        path: process.env.REVIEW_DIR + '/preview-' + width + '.png',
      });
    for (const [label, id, mode] of [
      ['Python', 'python', 'online'],
      ['AWS Cloud', 'aws', 'centre'],
    ]) {
      await page.goto(
        'https://preview.invalid/jhelum/technology?channel=google',
      );
      await page
        .getByRole('button', {
          name: mode === 'online' ? 'Online' : 'In class',
          exact: true,
        })
        .click();
      await sample.getByLabel('Fee example').selectOption({ label });
      await sample
        .getByRole('link', { name: 'Request a trial lesson' })
        .click();
      const trial = new URL(page.url());
      assert.equal(trial.searchParams.get('intro_course'), id);
      assert.equal(trial.searchParams.get('mode'), mode);
      assert.equal(trial.searchParams.get('channel'), 'google');
      assert.equal(
        await page.getByLabel('Course interest (optional)').inputValue(),
        id,
      );
      await page.getByRole('link', { name: 'Compare course fees' }).click();
      assert.equal(new URL(page.url()).searchParams.get('option'), id);
      await page.getByRole('link', { name: 'Request an introductory lesson' }).click();
      assert.equal(await page.getByLabel('Course interest (optional)').inputValue(), id);
      await page.getByLabel('Preferred time window').selectOption('evening');
      await page.getByRole('link', { name: 'Review enquiry' }).click();
      const review = new URL(page.url());
      assert.equal(review.searchParams.get('intro_course'), id);
      assert.equal(review.searchParams.get('mode'), mode);
      await expect(page.getByLabel('Message *')).toHaveValue(
        /Course interest:/,
      );
      const message = await page.getByLabel('Message *').inputValue();
      assert(message.includes('Course interest: ' + label + '.'));
      assert(message.includes('Evening (Pakistan time)'));
      await page
        .getByRole('link', { name: 'Change request preferences' })
        .click();
      assert.equal(
        await page.getByLabel('Course interest (optional)').inputValue(),
        id,
      );
      assert.equal(
        await page.getByLabel('Preferred time window').inputValue(),
        'evening',
      );
      await page.getByLabel('Programme', { exact: true }).selectOption('ielts');
      await expect(page.getByLabel('Course interest (optional)')).toHaveValue(
        '',
      );
      await expect(
        page.locator('#intro-course option[value="python"]'),
      ).toHaveCount(0);
      assert.equal(new URL(page.url()).searchParams.get('programme'), 'ielts');
      assert.equal(new URL(page.url()).searchParams.has('intro_course'), false);
    }
    await page.goto('https://preview.invalid/teach-with-us?channel=google');
    await page.getByText(/Prepare your teaching application/).click();
    assert.equal(
      await page.getByRole('link', { name: 'Apply to teach now' }).getAttribute('href'),
      '/teach-with-us/apply?channel=google',
    );
    await page.getByText(/List the subjects and levels/).click();
    await page.getByText(/1 of 4/).waitFor();
    await fits();
    if (width === 390) {
      await page.evaluate(
        () => (document.documentElement.style.fontSize = '200%'),
      );
      await page.evaluate(() => document.fonts.ready);
      await fits();
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      'Public sample, fee, course links and recruitment checklist passed at',
      width,
    );
  }
} finally {
  await browser.close();
}
