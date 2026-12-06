import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('distinguishes static function references from dynamic targets without scanning comments', () => {
 const result=execFileSync(process.execPath,['scripts/audit-function-wiring.mjs','--self-test'],{encoding:'utf8',timeout:5000});
 expect(result).toContain('Function wiring scanner fixtures passed.');
},10000);
