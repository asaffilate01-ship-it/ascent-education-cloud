const { chromium } = require('playwright'),
  assert = require('node:assert'),
  fs = require('node:fs');
(async () => {
  const bundle = await require('esbuild').build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `import Board from './src/components/labs/interactive/TouchBoard'
import Access from './src/components/security/CampusAccess'
import {createRoot} from 'react-dom/client'
createRoot(document.querySelector('main')).render(<><Board/><Access tenant="t" cameras={[]}/></>)`,
    },
    define: { 'import.meta.env': '{}' },
    jsx: 'automatic',
    bundle: true,
    write: false,
    plugins: [
      {
        name: 'mock',
        setup(b) {
          b.onResolve({ filter: /^@[/]lib[/]db$/ }, () => ({
            namespace: 'stub',
            path: 'db',
          }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents:
              "export const db={rpc:async()=>({data:{tenant:'t',entries:[]}})}",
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
