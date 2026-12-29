import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Guided cloud practice is separate from provider and marking actions', () => {
  const source=read('src/components/GuidedCloudLab.tsx');
  assert.equal((source.match(/service: "/g)||[]).length,6);
  assert.doesNotMatch(source,/localStorage|sessionStorage|fetch\(|supabase|dangerouslySetInnerHTML/);
  assert.match(source,/No AWS session or assessed result/);
  assert.match(read('src/pages/labs/LMSVirtualLabs.tsx'), /<GuidedCloudLab/);
});
