import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('UniPathway remains the provider with compatible Academy links',()=>{const ui=read('src/components/finance/PakistanTradingAcademy.tsx');assert.ok(ui.includes('UniPathway Trading Academy'));assert.ok(ui.includes('Quantminster Academy'));assert.ok(ui.includes('https://quantminster.com/'));assert.ok(ui.includes('id="zakstrader-programmes"'));assert.ok(ui.includes('id="quantminster-programmes"'));const catalog=read('src/lib/pakistanTradingAcademy.ts');assert.ok(catalog.includes('Quantminster Academy — '));assert.ok(catalog.includes('ZaksTrader Academy — '));});
