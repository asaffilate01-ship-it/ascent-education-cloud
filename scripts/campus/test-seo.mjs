import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
for (const path of [
  '/',
  '/online',
  '/jhelum',
  '/jhelum/ielts',
  '/teach-with-us',
]) {
  const html = readFileSync('dist' + path + '/index.html', 'utf8');
  const url = 'https://unipathway.pk' + path;
  assert.ok(html.includes('rel="canonical" href="' + url + '"'));
  assert.ok(sitemap.includes('<loc>' + url + '</loc>'));
  assert.match(html, /<h1[^>]*>[^<]+<\/h1>/);
  assert.match(html, /aria-label="Explore UniPathway"/);
  assert.doesNotMatch(html, /Opening&hellip;/);
}
for (const path of ['/security', '/classroom-screen', '/student/trading-lab']) {
  assert.match(readFileSync('dist' + path + '/index.html', 'utf8'), /noindex/);
  assert.ok(!sitemap.includes('<loc>https://unipathway.pk' + path + '</loc>'));
}
console.log('Five public entry pages and three private route checks passed');
