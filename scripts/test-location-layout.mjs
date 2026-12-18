import { chromium, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve('dist');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  for (const width of [320, 360, 390, 768, 820, 1024, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      hasTouch: true,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      colorScheme: width === 820 ? 'dark' : 'light',
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== 'https://preview.invalid') return r.abort();
      let file = resolve(root, '.' + u.pathname);
      if (r.request().resourceType() === 'document')
        file = root + '/index.html';
      return file.startsWith(root + sep) && existsSync(file)
        ? r.fulfill({ path: file })
        : r.abort();
    });
    const check = async (label) => {
      await page.evaluate(() => document.fonts.ready);
      const bad = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            'main :is(button,a,h1,h2,h3,select,input),[role=dialog] :is(button,a)',
          ),
        )
          .filter(
            (el) =>
              el.clientWidth > 1 &&
              el.scrollWidth > el.clientWidth + 2 &&
              !el.closest('.sr-only'),
          )
          .map((el) => [
            el.innerText?.slice(0, 45),
            el.clientWidth,
            el.scrollWidth,
          ]),
      );
      assert.deepEqual(bad, [], label + ' clipped controls at ' + width);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        label + ' overflow ' + width,
      );
    };
    await page.goto('https://preview.invalid/');
    await page.getByRole('button', { name: 'Reject all' }).click();
    const pair = async (selector) => {
      const box = page.locator(selector);
      await box.first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      const sizes = await box.evaluateAll((nodes) =>
        nodes.map((n) => {
          const b = n.getBoundingClientRect();
          const r = document.createRange();
          r.selectNodeContents(
            n.lastChild.nodeType === 3 ? n.lastChild : n.childNodes[1],
          );
          const rect = r.getBoundingClientRect();
          return [
            b.y,
            b.height,
            rect.height,
            parseFloat(getComputedStyle(n).lineHeight),
          ];
        }),
      );
      assert.equal(sizes.length, 2, selector);
      assert.equal(sizes[0][0], sizes[1][0], selector + ' top at ' + width);
      assert.equal(sizes[0][1], sizes[1][1]);
      assert(
        sizes.every((x) => x[2] <= x[3] + 2),
        selector + ' split at ' + width + ' ' + JSON.stringify(sizes),
      );
    };
    await pair('[role=dialog] [data-location-pair] a');
    await check('modal');
    await page
      .getByRole('button', { name: 'Close January 2027 announcement' })
      .click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await pair('main [data-location-pair] a');
    await pair('.up-routes-top button');
    await check('home');
    await expect(
      page.getByRole('link', { name: 'Express teaching interest' }),
    ).toHaveAttribute('href', '/teach-with-us/apply');
    await expect(
      page.locator('header a[href="/teach-with-us"]:visible').first(),
    ).toBeVisible();
    assert.equal(await page.locator('a[href^="/demo"]').count(), 0);
    const headerHeight = await page
      .locator('header')
      .first()
      .evaluate((h) => h.offsetHeight);
    assert(
      headerHeight <= 100,
      'Navigation wraps at ' + width + 'px: ' + headerHeight,
    );
    if (process.env.REVIEW_DIR)
      await page.screenshot({
        path: process.env.REVIEW_DIR + '/header-' + width + '.png',
      });
    const cards = page
      .getByRole('region', { name: 'Choose where to learn' })
      .getByRole('heading');
    const labels = await cards.evaluateAll((nodes) =>
      nodes.map((n) => [
        n.offsetHeight,
        parseFloat(getComputedStyle(n).lineHeight),
      ]),
    );
    assert.equal(labels.length, 2);
    assert(labels.every(([height, line]) => height <= line + 1));
    if (process.env.REVIEW_DIR)
      await page.locator('main [data-location-pair]').screenshot({
        path: process.env.REVIEW_DIR + '/loc-' + width + '.png',
      });
    await page
      .getByRole('link', { name: 'Tutor & lecturer application', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Application preview', exact: true })
      .waitFor();
    assert.equal(await page.locator('main input,main form').count(), 0);
    await page.locator('main summary').nth(1).click();
    await check('preview');
    await expect(
      page.getByRole('link', { name: 'Email my interest' }),
    ).toHaveAttribute('href', /^mailto:jobs@unipathway\.pk\?subject=/);
    assert.equal(
      await page.getByRole('link', { name: 'Apply now' }).count(),
      0,
    );
    if (width < 1024) {
      const tabs = page.getByRole('navigation', { name: 'Quick navigation' });
      await expect(tabs.getByRole('link', { name: 'Teach' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      assert.equal(await tabs.locator('[aria-current]').count(), 1);
    }
    if (width === 390) {
      await page.evaluate(
        () => (document.documentElement.style.fontSize = '200%'),
      );
      await check('large preview');
    }
    for (const path of [
      '/teach-with-us',
      '/jhelum',
      '/online',
      '/fees',
      '/study',
      '/tuition/plan',
      '/prospectus',
    ]) {
      await page.goto('https://preview.invalid' + path);
      await page.locator('main h1').first().waitFor();
      await check(path);
      if (path === '/teach-with-us') {
        await expect(page.getByText('Why teach with us?')).toBeVisible();
        if (process.env.REVIEW_DIR)
          await page.screenshot({
            path: process.env.REVIEW_DIR + '/teach-' + width + '.png',
          });
        await expect(
          page.getByRole('link', { name: 'Preview tutor application' }),
        ).toHaveAttribute('href', '/teach-with-us/apply');
        assert.equal(await page.locator('main form').count(), 0);
      }
    }
    if (width === 390 || width === 1440) {
      for (const path of [
        '/demo?role=student',
        '/demo/training?role=agent',
        '/DEMO/',
      ]) {
        await page.goto('https://preview.invalid' + path);
        await page.waitForURL('https://preview.invalid/');
        await page.locator('#home-hero-title').waitFor();
      }
      await page.goto('https://preview.invalid/login');
      await page.locator('input').first().waitFor({ state: 'attached' });
      assert.equal(await page.locator('a[href^="/demo"]').count(), 0);
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Layout verified', width);
  }
} finally {
  await browser.close();
}
