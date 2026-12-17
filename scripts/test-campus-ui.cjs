const { chromium } = require('playwright'),
  assert = require('node:assert'),
  fs = require('node:fs');
(async () => {
  const bundle = await require('esbuild').build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `import Desk from './src/components/finance/TradingPracticeLab'
import Board from './src/components/labs/interactive/TouchBoard'
import Ops from './src/components/security/CampusOperations'
import Floor from './src/components/labs/interactive/PaperFloor'
import Access from './src/components/security/CampusAccess'
import {createRoot} from 'react-dom/client'
createRoot(document.querySelector('main')).render(<><Desk multi/><Board/><Ops tenant="t" owner/><Floor tutor/><Floor/><Access tenant="t" cameras={[]}/></>)`,
    },
    define: {
      'import.meta.env':
        '{"VITE_UNIPATHWAY_SITE_OPERATIONS_ENABLED":"true","VITE_UNIPATHWAY_PHYSICAL_SECURITY_ENABLED":"true"}',
    },
    jsx: 'automatic',
    bundle: true,
    write: false,
    plugins: [
      {
        name: 'mock',
        setup(b) {
          b.onResolve({ filter: /AuthContext$/ }, () => ({
            namespace: 'auth',
            path: 'mock',
          }));
          b.onLoad({ filter: /.*/, namespace: 'auth' }, () => ({
            contents:
              "export const useAuth=()=>({user:{id:'11111111-1111-4111-8111-111111111111',role:'student',roles:['student'],tenantId:'t'}})",
          }));
          b.onResolve({ filter: /^@[/]lib[/]db$/ }, () => ({
            namespace: 'stub',
            path: 'db',
          }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents: `const id='11111111-1111-4111-8111-111111111111'
              export const db={rpc:(name,p)=>name==='campus_floor'?{abortSignal:async()=>({data:{tenant:'t',action:p.p_action,room:p.p_room,rooms:[{id,task:'Simulation exercise',deadline:new Date().toISOString(),seats:[{person:id,name:'Demo',status:'working',recent:true}]}]}})}:Promise.resolve({data:{tenant:'t',entries:[],links:[],events:[],sessions:[],delegates:[],notices:[]}})}`,
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    for (const width of [360, 390, 768, 1440, 3840]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 3840 ? 2160 : 900 },
        hasTouch: true,
      });
      const css = [
        ...fs
          .readFileSync('dist/index.html', 'utf8')
          .matchAll(/href="(\/assets\/[A-Za-z0-9_.-]+\.css)"/g),
      ];
      assert(css.length > 0);
      await page.route('https://fixture.test/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/')
          return route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><main></main>',
          });
        if (/^\/assets\/[a-z0-9_.-]+\.(css|woff2?)$/i.test(path))
          return route.fulfill({ path: 'dist' + path });
        return route.abort();
      });
      await page.goto('https://fixture.test/');
      for (const [, path] of css)
        await page.addStyleTag({ url: 'https://fixture.test' + path });
      assert(
        await page.evaluate(() => {
          const el = document.createElement('div');
          el.className = 'grid';
          document.body.append(el);
          const ok = getComputedStyle(el).display === 'grid';
          el.remove();
          return ok;
        }),
      );
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      await page
        .getByText('No current permissions.')
        .waitFor({ timeout: 3000 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.getByText('Plan local or cloud installation').tap();
      await page.getByText('Cloud servers', { exact: true }).tap();
      await page
        .getByLabel('Wi-Fi authentication', { exact: false })
        .first()
        .selectOption('0');
      const url = await page
        .getByText('Download installation plan')
        .getAttribute('href');
      const plan = JSON.parse(decodeURIComponent(url.split(',')[1]));
      assert.equal(plan.options.radius, 0);
      assert.equal(plan.options.video, 1);
      assert.equal(plan.options.desk, 0);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (process.env.CAMPUS_REVIEW_DIR) {
        await page
          .getByText('Plan local or cloud installation')
          .locator('..')
          .screenshot({
            path:
              process.env.CAMPUS_REVIEW_DIR + '/installation-' + width + '.png',
          });
        await page
          .getByRole('region', { name: 'Trading display controls' })
          .screenshot({
            path: process.env.CAMPUS_REVIEW_DIR + '/displays-' + width + '.png',
          });
      }
      if (width === 1440) {
        const screens = [];
        for (const n of [1, 2, 3]) {
          const opened = page.waitForEvent('popup', { timeout: 5000 });
          await page.getByText('Open ' + n + ' ·', { exact: false }).tap();
          screens.push(await opened);
        }
        await screens[1]
          .getByText('Open practice position', { exact: true })
          .click({ timeout: 5000 });
        await screens[0]
          .getByText('Advance fictional price')
          .click({ timeout: 5000 });
        await screens[1]
          .getByText('Close practice position', { exact: true })
          .click({ timeout: 5000 });
        await screens[2].locator('li').first().waitFor({ timeout: 4000 });
        await page.getByText('Close all views').tap();
        assert(screens.every((p) => p.isClosed()));
      }
      await page.getByText('Equipment and staff permissions').tap();
      assert.equal(await page.locator('option[value="screen-9"]').count(), 2);
      await page
        .getByText('Virtual trading floor', { exact: false })
        .first()
        .tap();
      await page
        .getByText('Virtual trading floor', { exact: false })
        .last()
        .tap();
      await page.getByText('Join practice').tap({ timeout: 3000 });
      await page.getByText('Ask for help').tap();
      await page.getByText('Help requested.').waitFor({ timeout: 3000 });
      await page
        .getByLabel('Explain your simulated decision')
        .fill('Practice response');
      await page.getByText('Submit explanation').tap();
      await page.getByText('Answer received.').waitFor({ timeout: 3000 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.getByText('Start board').tap();
      const svg = page.locator('dialog svg'),
        r = await svg.boundingBox();
      await page.touchscreen.tap(r.x + 40, r.y + 40);
      await page.mouse.move(r.x + 50, r.y + 50);
      await page.mouse.down();
      await page.mouse.move(r.x + 150, r.y + 150, { steps: 5 });
      await page.mouse.up();
      assert.equal(await page.locator('polyline').count(), 2);
      await page.getByText('Undo').tap();
      assert.equal(await page.locator('polyline').count(), 1);
      await page.getByText('Hide', { exact: true }).tap();
      assert.equal(await svg.count(), 0);
      await page.getByText('Reveal').tap();
      await page.getByText('Undo').tap();
      await page.getByText('End board').tap();
      await page.close();
      console.log('passed', width);
    }
  } finally {
    await browser.close();
  }
})();
