import { test, expect } from '@playwright/test';

test.describe('public production smoke', () => {
  test('home and auth routes render without dead-end navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
    await page.goto('/login');
    await expect(page.locator('body')).toBeVisible();
  });

  test('protected student route does not expose dashboard anonymously', async ({ page }) => {
    await page.goto('/student');
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
  });

  test('native public bottom tabs navigate to international study and retain active state', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Quick navigation' });
    await expect(tabs).toBeVisible();

    // Cookie choice is a real modal and intentionally blocks the app until answered.
    const consent = page.getByRole('dialog', { name: 'Cookie preferences' });
    if (await consent.isVisible()) await consent.getByRole('button', { name: 'Reject all' }).click();

    await expect(tabs.getByRole('link')).toHaveCount(5);
    await expect(tabs.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('navigation', { name: 'Dashboard mobile tabs' })).toHaveCount(0);

    await tabs.getByRole('link', { name: 'Courses' }).click();
    await expect(page).toHaveURL(/\/study(?:\/?$|\?)/);
    await expect(tabs.getByRole('link', { name: 'Courses' })).toHaveAttribute('aria-current', 'page');

    await tabs.getByRole('link', { name: 'Abroad' }).click();
    await expect(page).toHaveURL(/\/international-study$/);
    await expect(tabs.getByRole('link', { name: 'Abroad' })).toHaveAttribute('aria-current', 'page');
  });
});

test('page navigation starts at top instead of carrying old scroll positions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Quick navigation' });
  await expect(tabs).toBeVisible();
  const consent = page.getByRole('dialog', { name: 'Cookie preferences' });
  if (await consent.isVisible()) await consent.getByRole('button', { name: 'Reject all' }).click();

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'auto' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await tabs.getByRole('link', { name: 'Courses' }).click();
  await expect(page).toHaveURL(/\/study(?:\/?$|\?)/);
  await expect(page.getByRole('heading', { name: 'Find the right course for you.' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(10);
});

test('new public service and awarding body routes render at the beginning', async ({ page }) => {
  for (const route of ['/qualifications', '/german-preparation', '/funded-courses', '/careers', '/student-support']) {
    await page.goto(route);
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(10);
  }
});

test('ladies Beauty Academy discloses pending centre and CPD accreditation',async({page})=>{
  await page.goto('/beauty-aesthetics');
  await expect(page.getByRole('heading',{name:/Professional beauty skills/i})).toBeVisible();
  await expect(page.getByText(/Application preparation — approval pending/i).first()).toBeVisible();
  await expect(page.getByRole('heading',{name:/Planned certificates, awards and diplomas/i})).toBeVisible();
  const count=page.getByRole('status').filter({hasText:'proposed qualification options'}).first();
  await expect(count).toBeVisible();
  await page.getByRole('button',{name:'Nails',exact:true}).click();
  await expect(count).toContainText('2 proposed qualification options');
  await page.getByLabel('Level').selectOption('3');
  await expect(count).toContainText('1 proposed qualification options');
});
test('unverified centre users cannot open staff Beauty Accreditation dashboard anonymously',async({page})=>{
  await page.goto('/director/beauty-accreditation');
  await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
});

test('Tech and Finance academies contain actual modules and exam-preparation boundaries',async({page})=>{
  await page.goto('/tech-academy');
  await expect(page.getByRole('heading',{name:/Build the skills to create/i})).toBeVisible();
  await expect(page.getByRole('heading',{name:/Python Programming/i})).toBeVisible();
  await expect(page.getByRole('heading',{name:/Cyber Security & Cyber Essentials Awareness/i})).toBeVisible();
  await page.goto('/finance-academy');
  await expect(page.getByRole('heading',{name:/Understand the numbers/i})).toBeVisible();
  await expect(page.getByRole('heading',{name:/IFA Professional Exam Preparation/i})).toBeVisible();
  await expect(page.getByRole('heading',{name:/ACCA Foundation and Qualification Exam Preparation/i})).toBeVisible();
});
test('six study destinations, Pakistan vocational and About pages render trustworthy routes',async({page})=>{
  for(const route of ['/usa','/canada','/australia','/pakistan','/uk','/germany']){
    await page.goto(route);
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page.getByRole('heading',{name:/Language requirements and preparation/i}).first()).toBeVisible();
  }
  await page.goto('/funded-courses');
  await expect(page.getByRole('heading',{name:/Explore vocational and employability subjects/i})).toBeVisible();
  await page.goto('/about');
  await expect(page.getByRole('heading',{name:/Learn here.*Go further/i})).toBeVisible();
  await expect(page.getByText('342+', {exact:true})).toHaveCount(0);
});
test('employer partnership management and student vacancies remain private when unauthenticated',async({page})=>{
  for(const route of ['/director/employers','/admissions/employers','/landlord/employers','/student/opportunities']){
    await page.goto(route);
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
  }
});

test('UniPathway tenant homepage uses approved brand instead of legacy unverified claims', async ({ page }) => {
  await page.goto('/tenant/unipathway');
  await expect(page.locator('main h1').first()).toContainText('Learn online.');
  await expect(page.getByText('342+', { exact: true })).toHaveCount(0);
  await expect(page.getByText('95% Pass Rate', { exact: false })).toHaveCount(0);
  await expect(page.getByText('50–70%', { exact: false })).toHaveCount(0);
});

test('Pakistan universities are under domestic Study, not the Study Abroad menu',async({page})=>{
  await page.setViewportSize({width:1366,height:900});
  await page.goto('/');
  const consent=page.getByRole('dialog',{name:'Cookie preferences'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  await nav.getByRole('button',{name:'Study Abroad'}).click();
  await expect(nav.getByRole('link',{name:'Pakistan',exact:true})).toHaveCount(0);
  await expect(nav.getByRole('link',{name:/All overseas destinations/})).toBeVisible();
  await page.goto('/pathways');
  await expect(page.getByRole('heading',{name:/Where would you like to study abroad/i})).toBeVisible();
  await expect(page.getByRole('button',{name:'Pakistan',exact:true})).toHaveCount(0);
  await expect(page.getByRole('link',{name:/Study in Pakistan/i}).first()).toBeVisible();
  await page.goto('/pathways?destination=Pakistan');
  await expect(page).toHaveURL(/\/pakistan(?:[/?#]|$)/);
});

test('selected overseas university and awarding body stay in UniPathway enquiry',async({page})=>{
  await page.goto('/university-progression');
  const consent=page.getByRole('dialog',{name:'Cookie preferences'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
  await expect(page.getByRole('heading',{name:/Find universities that list OTHM or Qualifi/i})).toBeVisible();
  // The App shell also wraps navigation, footer and public social links in a main element.
  // Restrict this assertion to the university directory's own content, not the public contact surfaces.
  const directory=page.getByRole('main').filter({has:page.getByRole('heading',{name:/Find universities that list OTHM or Qualifi/i})});
  await expect(directory).toHaveCount(1);
  await expect(directory.locator('a[href^="http"],a[href^="//"]')).toHaveCount(0);
  await page.getByRole('button',{name:'USA',exact:true}).click();
  const card=page.locator('article').filter({has:page.getByRole('heading',{name:'Thomas Edison State University'})});
  await expect(card).toBeVisible();
  await card.getByRole('link',{name:/Check my eligibility/i}).click();
  await expect(page).toHaveURL(/\/tenant\/unipathway\/pathways\?destination=USA/);
  await expect(page.getByText('Selected university: Thomas Edison State University')).toBeVisible();
  await expect(page.getByLabel('Destination country')).toHaveValue('USA');
  await expect(page.getByLabel('Current or intended qualification')).toHaveValue('Qualifi');
});

test('Canada is not falsely advertised as an existing OTHM or Qualifi university agreement',async({page})=>{
 await page.goto('/university-progression');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});
 if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await page.getByRole('button',{name:'Canada',exact:true}).click();
 await expect(page.getByRole('heading',{name:/Canada: qualification-specific review required/i})).toBeVisible();
 await expect(page.getByRole('status').filter({hasText:'0 named universities'})).toBeVisible();
});

test('study Explore options buttons navigate to working academy and qualification routes',async({page})=>{
 await page.goto('/study');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});
 if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await page.locator('article').filter({has:page.getByRole('heading',{name:'Accounting and finance',exact:true})}).getByRole('link',{name:'View course details'}).click();
 await expect(page).toHaveURL(/\/finance-academy/);
 await expect(page.locator('main h1').first()).toBeVisible();
 await page.goto('/study');
 await page.locator('article').filter({has:page.getByRole('heading',{name:'UK business and professional diplomas'})}).getByRole('link',{name:'View course details'}).click();
 await expect(page).toHaveURL(/\/qualifications\?body=OTHM/);
 await expect(page.getByRole('button',{name:'OTHM',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('School partnerships offer optional standalone software and link to scholarships', async ({ page }) => {
  await page.goto('/school-partners');
  await expect(page.getByRole('heading', { name: /More learning opportunities for your school/i })).toBeVisible();
  await expect(page.getByText(/first 12 months/i).first()).toBeVisible();
  await page.getByRole('link', { name: /Explore scholarships/i }).click();
  await expect(page).toHaveURL(/\/scholarships(?:[/?#]|$)/);
  await expect(page.getByRole('heading', { name: /Talent deserves opportunity/i })).toBeVisible();
});
test('UniPathway scholarship decisions are never public dashboard pages', async ({ page }) => {
  for (const route of ['/director/opportunity-fund','/landlord/opportunity-fund','/finance/scholarships']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
  }
});

test('European explorer filters all EU and wider European countries and stays on-site', async ({ page }) => {
  await page.goto('/europe');
  await expect(page.getByRole('heading',{name:/Find your study route to Europe/i})).toBeVisible();
  const status=page.getByRole('status').filter({hasText:'destinations match your selection'}).first();
  await expect(status).toContainText('34 destinations');
  await page.getByLabel('Country grouping').selectOption('European Union');
  await expect(status).toContainText('27 destinations');
  await page.getByLabel('Country grouping').selectOption('Other Europe');
  await expect(status).toContainText('7 destinations');
  await page.getByLabel('Country grouping').selectOption('All Europe');
  await page.getByLabel('Find country, field or university').fill('Belgium');
  await expect(status).toContainText('1 destinations');
  await page.getByRole('link',{name:/Explore Belgium/i}).click();
  await expect(page).toHaveURL(/\/europe\/belgium(?:\/?$|\?)/);
  await expect(page.getByRole('heading',{name:/Prepare for university study in Belgium/i})).toBeVisible();
  await expect(page.getByRole('heading',{name:/Language requirements/i})).toBeVisible();
});

test('education-first homepage leads to learning and European explorer rather than only visa sales', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main h1')).toContainText('Learn online.');
  const consent=page.getByRole('dialog',{name:'Cookie preferences'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Study Abroad'}).click();
  const action=page.getByRole('link',{name:/Europe — all EU countries/i}).first();
  await expect(action).toBeVisible();
  await action.click();
  await expect(page).toHaveURL(/\/europe(?:\/?$|\?)/);
});

test('focused course menu closes with Escape and course search recovers from no matches',async({page})=>{
 await page.goto('/');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});
 if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const courses=page.getByRole('button',{name:'Courses',exact:true});
 await courses.click();
 await expect(courses).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Escape');
 await expect(courses).toHaveAttribute('aria-expanded','false');
 await page.goto('/study');
 await page.getByLabel('Search subjects and training').fill('zzzz-no-subject');
 await expect(page.getByRole('heading',{name:'No matching study options'})).toBeVisible();
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(page.getByLabel('Search subjects and training')).toHaveValue('');
 await expect(page.getByRole('heading',{name:'No matching study options'})).toHaveCount(0);
});

test('international study guides keep academic and immigration routes separate', async ({ page }) => {
  const countries = [
    ['uk', 'United Kingdom', 'www.gov.uk'],
    ['italy', 'Italy', 'www.universitaly.it'],
    ['germany', 'Germany', 'pakistan.diplo.de'],
    ['australia', 'Australia', 'immi.homeaffairs.gov.au'],
    ['canada', 'Canada', 'www.canada.ca'],
    ['usa', 'United States', 'travel.state.gov'],
    ['france', 'France', 'www.pakistan.campusfrance.org'],
    ['spain', 'Spain', 'www.exteriores.gob.es'],
    ['netherlands', 'Netherlands', 'ind.nl'],
  ];
  await page.goto('/');
  const mainNav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(mainNav.getByRole('button', { name: 'Study Abroad' })).toBeVisible();
  const consent = page.getByRole('dialog', { name: 'Cookie preferences' });
  if (await consent.isVisible()) await consent.getByRole('button', { name: 'Reject all' }).click();
  await mainNav.getByRole('button', { name: 'Study Abroad' }).click();
  await mainNav.getByRole('link', { name: /International study & visa guidance/i }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'International study & visa guidance' })).toBeVisible();
  const directory = page.getByRole('region', { name: 'Choose a destination' });
  await expect(directory.getByRole('link')).toHaveCount(countries.length);
  await expect(page.getByRole('link', { name: 'Explore the European study directory' })).toHaveAttribute('href', '/europe');

  for (const [slug, country, authority] of countries) {
    await directory.getByRole('link', { name: new RegExp(country) }).click();
    await expect(page).toHaveURL(new RegExp(`/international-study/${slug}$`));
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(country) })).toBeVisible();
    const education = page.getByRole('region', { name: 'Plan your academic application' });
    await expect(education.getByRole('link', { name: new RegExp(country) })).toHaveAttribute('href', /^\/(?!international-study)/);
    const immigration = page.getByRole('region', { name: /what to check/i });
    const links = await immigration.getByRole('link').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
    expect(links.some(href => href?.startsWith(`https://${authority}/`))).toBe(true);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://unipathway.pk/international-study/${slug}`);
    await expect(page.getByRole('complementary', { name: 'Scope of this guidance' })).toContainText('not individual immigration advice');
    await page.getByRole('link', { name: 'All international study guides' }).click();
  }

  await page.goto('/international-study/unknown');
  await expect(page.getByRole('heading', { level: 1, name: 'Destination guide not found' })).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^noindex/);
  await page.getByRole('link', { name: 'Open the guide directory' }).click();
  await expect(directory).toBeVisible();
});

test('UK visa transition and TOEFL enquiry survive the country-to-academic deep link on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/international-study/uk');
  await expect(page.getByRole('heading', { level: 1, name: 'Study in the United Kingdom' })).toBeVisible();
  const consent = page.getByRole('dialog', { name: 'Cookie preferences' });
  if (await consent.isVisible()) await consent.getByRole('button', { name: 'Reject all' }).click();
  await page.getByRole('link', { name: /see UK Student visa costs and dated financial rules/i }).click();
  await expect(page).toHaveURL(/\/tenant\/unipathway\/uk#student-visa-costs$/);
  const cost = page.getByRole('region', { name: 'UK Student visa costs and financial evidence' });
  await expect(cost.getByRole('heading', { level: 2 })).toBeInViewport();
  await expect(cost.getByText('Before 30 November 2026')).toBeVisible();
  await expect(cost.getByText(/£1,529\/month.*£1,171\/month/)).toBeVisible();
  await expect(cost.getByText('From 30 November 2026')).toBeVisible();
  await expect(cost.getByText(/£1,570\/month.*£1,203\/month/)).toBeVisible();
  await expect(cost.getByRole('link', { name: /£558/ })).toHaveAttribute('href', 'https://www.gov.uk/student-visa');
  await expect(cost.getByRole('link', { name: /£776 per year/ })).toBeVisible();
  await expect(cost.getByText(/28 consecutive days.*31 days/)).toBeVisible();
  await expect(cost).not.toContainText(/£1,483|£1,136|£524/);
  const toefl = page.locator('.surface-card').filter({ has: page.getByRole('heading', { name: 'TOEFL iBT preparation enquiries' }) });
  await expect(toefl).toContainText('Schedule to be confirmed');
  await expect(toefl).toContainText('Ask for current quote');
  await expect(toefl).not.toContainText(/Rs\.20,000|40 hours|Integrated and independent/i);
  await expect(page.getByRole('heading', { name: 'PTE Academic Preparation' })).toBeVisible();

  await page.reload();
  await expect(cost.getByRole('heading', { level: 2 })).toBeInViewport();
  await page.getByRole('link', { name: 'Read the UK student visa guide' }).click();
  await expect(page).toHaveURL(/\/international-study\/uk$/);
  await expect(page.getByRole('link', { name: 'Abroad' })).toHaveAttribute('aria-current', 'page');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await page.goto('/international-study/netherlands');
  await expect(page.getByRole('heading', { level: 1, name: 'Study in the Netherlands' })).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.getByRole('link', { name: /NetherlandsWorldwide/ })).toBeVisible();
});

// Existing navigation scenarios are independent of the announcement; the dedicated
// January campaign scenario below (public smoke) uses a fresh, unsuppressed visit.
test.beforeEach(async({page},testInfo)=>{if(testInfo.title==='January 2027 campaign closes and preserves both enquiry routes')return;await page.addInitScript(()=>sessionStorage.setItem('unipathway:jan-2027-campaign-shown','1'));});

test('January 2027 campaign closes and preserves both enquiry routes',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>localStorage.setItem('cookie_consent_v2',JSON.stringify({essential:true,analytics:false,marketing:false,timestamp:'2026-12-02T00:00:00.000Z'})));
 await page.goto('/');
 const popup=page.getByRole('dialog',{name:'Starting from January 2027'});
 const trigger=page.getByRole('button',{name:/January 2027 · Enrolment/});
 await expect(trigger).toBeVisible();await expect(popup).toHaveCount(0);
 await trigger.click();
 await expect(popup).toBeVisible();await expect(popup.getByRole('button',{name:'Close January 2027 announcement'})).toBeVisible();
 await expect(popup.getByText('Part-time tutors')).toBeVisible();
 await popup.getByRole('button',{name:'Close January 2027 announcement'}).click();await expect(popup).toHaveCount(0);
 const banner=page.getByRole('region',{name:'January 2027 enrolment and recruitment'});
 await expect(banner).toBeVisible();
 await expect(banner.getByRole('heading',{name:'Starting from January 2027'})).toBeVisible();
 for(const image of await banner.getByRole('img').all()){await image.scrollIntoViewIfNeeded();await expect.poll(()=>image.evaluate((node:HTMLImageElement)=>node.complete&&node.naturalWidth>0)).toBe(true);}
 for(const size of [{width:390,height:844},{width:768,height:1024},{width:1440,height:900}]){await page.setViewportSize(size);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await banner.getByRole('link',{name:/IELTS preparation/}).click();await expect(page).toHaveURL(/campaign=jan2027/);await expect(page.locator('#contact-message')).toHaveValue(/IELTS preparation/);
 await page.goBack();await expect(popup).toHaveCount(0);await banner.getByRole('link',{name:'Tutor & lecturer application'}).click();await expect(page).toHaveURL(/teach-with-us\/apply$/);await expect(page.getByRole('heading',{name:'Tutor & lecturer application'})).toBeVisible();
});

test('introductory date requests survive review and edit on phone, tablet and desktop',async({page})=>{
 await page.addInitScript(()=>sessionStorage.setItem('unipathway:jan-2027-campaign-shown','1'));
 for(const width of [390,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('/free-trial?programme=ielts&market=pakistan&mode=online&channel=google');
  const consent=page.getByRole('dialog',{name:'Cookie preferences'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
  const dateInput=page.getByLabel('Preferred date (optional)');
  await expect(dateInput).toBeVisible();
  const date=await dateInput.getAttribute('min');
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await dateInput.fill(date!);
  await page.getByLabel('Preferred time window').selectOption('evening');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole('link',{name:'Review enquiry'}).click();
  await expect(page.getByRole('heading',{name:'Introductory lesson request'})).toBeVisible();
  await expect(page.locator('#contact-message')).toHaveValue(new RegExp('Preferred introductory date \\(Pakistan time\\): '+date));
  expect(page.url()).not.toContain(date!);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole('link',{name:'Change request preferences'}).click();
  await expect(page.getByLabel('Preferred date (optional)')).toHaveValue(date!);
  await expect(page.getByLabel('Preferred time window')).toHaveValue('evening');
 }
});


test('branded trading academy preserves all proposed courses, search and study preference',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/trading-academy');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});
 if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const main=page.locator('#main-content');
 await expect(main.getByRole('heading',{name:'UniPathway Trading Academy',level:1})).toBeVisible();
 await expect(main.getByText('11 of 11 proposed trading programmes',{exact:true})).toBeVisible();
 await expect(main.getByText(/ZaksTrader/i)).toHaveCount(0);
 await main.getByLabel('Search proposed trading programmes').fill('energy');
 await expect(main.getByRole('heading',{name:'Energy & Commodity Trading',exact:true})).toBeVisible();
 await main.getByLabel('Pakistan delivery preference').selectOption('online');
 const interest=main.getByRole('link',{name:'Register interest in Energy & Commodity Trading',exact:true});
 const href=await interest.getAttribute('href');
 const url=new URL(href||'', 'https://unipathway.pk');
 expect(url.searchParams.get('course')).toBe('UniPathway Trading Academy — Energy & Commodity Trading');
 expect(url.searchParams.get('mode')).toBe('online');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 await page.setViewportSize({width:1440,height:900});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('UniPathway tenant courses include the branded specialist programme directory',async({page})=>{
 await page.goto('/tenant/unipathway/courses');
 const section=page.getByRole('region',{name:'Specialist finance and trading courses'});
 await expect(section.getByRole('heading',{name:'UniPathway Trading Academy',exact:true})).toBeVisible();
 await expect(section.getByText('11 of 11 proposed trading programmes',{exact:true})).toBeVisible();
 await expect(section.getByRole('link',{name:'Register interest in Financial Markets Foundation',exact:true})).toBeVisible();
});

test('workforce planner calculates indicative targets and links to existing enquiry route',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/workforce-development');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});
 if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const main=page.locator('#main-content');
 await expect(main.getByRole('heading',{name:'Develop the skills your workforce needs.'})).toBeVisible();
 await main.getByRole('spinbutton',{name:'Proposed learners',exact:true}).fill('50');
 await main.getByRole('spinbutton',{name:'Teaching weeks',exact:true}).fill('10');
 await main.getByRole('spinbutton',{name:'Hours per week',exact:true}).fill('4');
 const draft=main.getByLabel('Review your draft brief');
 await expect(draft).toHaveValue(/Planned learner-hours: 2000/);
 await expect(draft).toHaveValue(/Completion target \(not actual outcomes\): 40 \/ 50/);
 await expect(main.getByRole('link',{name:'Contact institutional partnerships'})).toHaveAttribute('href','/contact#contact-form');
 await main.getByRole('spinbutton',{name:'Proposed learners',exact:true}).fill('0');
 await expect(main.getByRole('alert')).toContainText('Enter whole numbers');
 await main.getByRole('button',{name:'Reset assumptions'}).click();
 await expect(main.getByLabel('Review your draft brief')).toHaveValue(/Planned learner-hours: 600/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});


test('quantity surveying academy preserves Pakistan course enquiry and practice controls',async({page})=>{
 for(const width of [390,1024,1440]){
  await page.setViewportSize({width,height:844});
  await page.goto('/quantity-surveying');
  const consent=page.getByRole('dialog',{name:'Cookie preferences'});
  if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
  const main=page.locator('#main-content');
  await expect(main.getByRole('heading',{name:'UniPathway Quantity Surveying & Construction Academy',level:1})).toBeVisible();
  await expect(main.getByText('20 of 20 quantity surveying course outlines')).toBeVisible();
  await main.getByRole('searchbox',{name:'Search quantity surveying courses'}).fill('retrofit');
  await main.getByLabel('Construction pathway',{exact:true}).selectOption('Digital & retrofit');
  await expect(main.getByRole('heading',{name:'Retrofit Cost Management',exact:true})).toBeVisible();
  await main.getByLabel('QS delivery preference',{exact:true}).selectOption('online');
  const link=main.getByRole('link',{name:'Register interest in Retrofit Cost Management',exact:true});
  const href=new URL((await link.getAttribute('href'))||'','https://unipathway.pk');
  expect(href.searchParams.get('course')).toBe('UniPathway Quantity Surveying & Construction Academy — Retrofit Cost Management');
  expect(href.searchParams.get('mode')).toBe('online');
  const calc=main.getByRole('region',{name:'Practise a quantity and rate calculation'});
  await expect(calc.getByText('PKR 22,312.50',{exact:true})).toBeVisible();
  await calc.getByRole('spinbutton',{name:'Quantity (consistent unit)',exact:true}).fill('0');
  await expect(calc.getByRole('alert')).toBeVisible();
  await calc.getByRole('button',{name:'Reset practice example'}).click();
  await expect(calc.getByText('PKR 22,312.50',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 }
});
