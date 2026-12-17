const { chromium } = require('playwright'),
  assert = require('node:assert'),
  fs = require('node:fs');
(async () => {
  const bundle = await require('esbuild').build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `import Board from './src/components/labs/interactive/TouchBoard'
import Ops from './src/components/security/CampusOperations'
import Floor from './src/components/labs/interactive/PaperFloor'
import Access from './src/components/security/CampusAccess'
import {createRoot} from 'react-dom/client'
createRoot(document.querySelector('main')).render(<><Board/><Ops tenant="t" owner/><Floor tutor/><Floor/><Access tenant="t" cameras={[]}/></>)`,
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
      await page.setContent('<main></main>');
      await page.addStyleTag({
        path:
          'dist/assets/' +
          fs.readdirSync('dist/assets').find((n) => /^main-.*css$/.test(n)),
      });
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      await page
        .getByText('No current permissions.')
        .waitFor({ timeout: 3000 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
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
