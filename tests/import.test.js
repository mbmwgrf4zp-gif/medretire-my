// Calls brought in from another app's CSV (v2.83)
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../engine.js');
test('reads the date and kind, and keeps no names', () => {
  const R = M.readCalls('"Event","Note","Date","Time"\n"Count","ICU - A, B","2026-12-12","11:55"\n"Count","ICU - Pasif","2023-09-02","08:26"\r\n"Count","Passive","2025-09-15","16:10"\n"Count","BIKPEH","2026-12-19","13:29"\n');
  assert.deepEqual(R, { rows: [{ d: '2023-09-02', t: 'pas' }, { d: '2025-09-15', t: 'pas' }, { d: '2026-12-12', t: 'act' }, { d: '2026-12-19', t: 'ss' }], bad: 0 });
});
test('Malaysian dates are day first; impossible dates are skipped and counted; repeats count once', () => {
  assert.deepEqual(M.readCalls('Tarikh;Nota\n3/12/2026;OT\n03-12-2026;OT\n31/2/2026;OT\n;OT'), { rows: [{ d: '2026-12-03', t: 'act' }], bad: 2 });
});
test('no date column or an empty file gives nothing', () => { assert.equal(M.readCalls('a,b\n1,2'), null); assert.equal(M.readCalls(''), null); });
test('days already logged are left alone; a call and a Saturday list can share a day', () => {
  const rows = [{ d: '2026-12-02', t: 'act' }, { d: '2026-12-12', t: 'act' }, { d: '2026-12-12', t: 'ss' }, { d: '2026-12-19', t: 'ss' }], L = { calls: [{ d: '2026-12-02', k: 'aw' }], xt: [{ k: 'ss', d: '2026-12-19', h: 5 }] };
  assert.deepEqual(M.newCalls(rows, L), [{ d: '2026-12-12', t: 'act' }, { d: '2026-12-12', t: 'ss' }]);
});
