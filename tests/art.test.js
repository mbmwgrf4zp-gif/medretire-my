const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), M = require('../engine.js');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), T = '2026-12-29', wk = d => [0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay());
const al = (d, to, n) => ({ t: 'al', d, to, n }), sum = A => A.reduce((t, x) => t + x.n + x.plan, 0);
test('leave picture: typed days stay in their month, and only annual leave of that year counts', () => {
  const m = M.leaveByMonth([al('2026-03-17', '2026-03-19', 3), al('2026-02-25', '', 0.5), al('2025-02-25', '', 1), { t: 'mc', d: '2026-03-02', n: 2 }], 2026, T, wk);
  assert.equal(m[2].n, 3); assert.equal(m[1].n, 0.5); assert.equal(sum(m), 3.5);
});
test('leave picture: leave across two months splits by working day and never exceeds the typed days', () => {
  const m = M.leaveByMonth([al('2026-04-29', '2026-05-05', 4)], 2026, T, wk); assert.equal(m[3].n, 2); assert.equal(m[4].n, 2);
});
test('leave picture: planned leave is separate, and a damaged entry is ignored', () => {
  const m = M.leaveByMonth([al('2026-12-30', '2026-12-31', 2), { t: 'al' }, null, al('x', 'y', 3)], 2026, T, wk); assert.equal(m[11].plan, 2); assert.equal(m[11].n, 0); assert.equal(sum(m), 2);
});
test('the pictures stay still with Reduce Motion on', () => { assert.ok(I.includes('@media(prefers-reduced-motion:reduce){.lva i,.cpa .bk{animation:none!important}}')); });
