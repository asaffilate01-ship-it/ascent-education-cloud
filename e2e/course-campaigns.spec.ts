import { test, expect } from '@playwright/test';
import { dismissConsent } from './support/layoutEvidence';
test('mobile campaign links retain course, delivery and source through registration', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 360, height: 860 });
  await page.route('**/*', (r) =>
    ['localhost', '127.0.0.1'].includes(new URL(r.request().url()).hostname)
      ? r.continue()
      : r.abort(),
  );
  for (const [area, course, fee] of [
    ['technology', 'Database and SQL', '13,000'],
    ['trading', 'Energy & Commodity Trading', '35,000'],
    ['acca', 'ACCA · BT, MA, FA', '22,000'],
    ['ielts', 'IELTS preparation', '18,000'],
    ['tuition', 'Pakistan board · Class 9', '4,000'],
  ]) {
    await page.goto(
      '/find-a-course?area=' + area + '&mode=centre&channel=facebook',
    );
    const card = page
      .getByRole('article')
      .filter({
        has: page.getByRole('heading', { name: course, exact: true }),
      });
    await expect(card).toBeVisible({ timeout: 25000 });
    if (area === 'technology') await dismissConsent(page);
    await expect(card).toContainText('PKR ' + fee);
    if (area === 'technology')
      await expect(page.getByRole('article')).toHaveCount(19);
    if (area === 'trading')
      await expect(page.getByRole('article')).toHaveCount(11);
    await card.getByRole('button', { name: 'Register interest' }).click();
    const dialog = page.getByRole('dialog', { name: 'Register interest' });
    await expect(dialog).toContainText('Facebook');
    await expect(dialog).toContainText(course);
    await expect(dialog).toContainText('Jhelum');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await page.keyboard.press('Escape');
  }
});
