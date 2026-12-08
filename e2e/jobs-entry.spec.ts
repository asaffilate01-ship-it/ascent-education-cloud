import { test, expect } from '@playwright/test';

for (const viewport of [{width:390,height:844},{width:1024,height:768},{width:1440,height:900}]) {
  test(`public jobs entry at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/jobs');
    await expect(page.getByRole('heading', {name:'Find your next opportunity.'})).toBeVisible();
    await expect(page.getByRole('link', {name:'Student jobs dashboard'})).toHaveAttribute('href','/student/opportunities');
    await expect(page.getByRole('link', {name:'Employer dashboard'})).toHaveAttribute('href','/employer/jobs');
    await expect(page.getByRole('link', {name:'Search independent vacancies'})).toHaveAttribute('href','https://xpertjobs.lovable.app/jobs');
    await expect(page.getByText('This public page does not publish unapproved or student-only vacancies.', {exact:false})).toBeVisible();
    await expect(page).toHaveTitle(/Jobs, Internships/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
  });
}

test('career guidance links to jobs', async ({page}) => {
  await page.goto('/careers');
  await expect(page.getByRole('link', {name:'Find jobs & internships'})).toHaveAttribute('href','/jobs');
});
