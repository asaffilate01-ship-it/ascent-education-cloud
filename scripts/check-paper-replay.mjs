import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, readPracticeCode, moves } from '../src/components/paperReplay.ts';

test('cash, spread, fees and final marks use cents', () => {
  assert.equal(replay('').cash, 1000000);
  assert.equal(replay('B').cash, 899800);
  assert.equal(replay('B').pnl, -3200);
  assert.equal(replay('BS').pnl, -3400);
  assert.equal(replay('BS').fees, 200);
  assert.equal(replay('HHHHH').pnl, 0);
  assert.equal(replay('BBBHH').drawdown, 27200);
});
test('reject invalid quantities, extra decisions and forged results', () => {
  for (const value of ['S','BBBB','HHHHHH','BHX','BH\n',null]) assert.equal(replay(value),null);
  for (const code of ['QM1-SHHHH','QM1-BHSHH\n','QM2-HHHHH','QM1-BHSHH,pass']) assert.equal(readPracticeCode(code),null);
});
test('every possible decision path respects the position cap and replays exactly', () => {
  const check = path => {
    if (path.length < 5) return moves.forEach(move => check(path + move));
    let units = 0;
    const valid = [...path].every(m => { units += m === 'B' ? 10 : m === 'S' ? -10 : 0; return units >= 0 && units <= 30; });
    assert.equal(readPracticeCode('QM1-' + path),valid ? path : null);
    if (valid) {
      const r = replay(path);
      assert.equal(r.equity, r.cash + units * r.mark);
      assert.equal(r.fees,[...path].filter(x => x !== 'H').length * 100);
    }
  };
  check('');
});
