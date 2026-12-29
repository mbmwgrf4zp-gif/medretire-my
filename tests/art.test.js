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
test('the pictures stay still with Reduce Motion on', () => { assert.ok(I.includes('.lva i,.cpa .bk,.jr .cn,.lcb .br i{animation:none!important}')); });
const cut = (a, b) => I.slice(I.indexOf(a), I.indexOf(b, I.indexOf(a)));
const cm = (L, ho) => new Function('todayISO', 'dIdx', 'statusAt0', cut('function claimMonths(', 'let MKD=null;') + ';return claimMonths')(() => T, d => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1, () => ho ? 'HO' : 'SP')(L, {}, 2026 * 12 + 11);
test('earlier months: this month is left out, each month counts once, newest first', () => {
  const m = cm({ calls: [{ d: '2026-12-02' }, { d: '2026-11-02' }, { d: '2026-11-09' }, { d: '2025-01-05' }], xt: [{ k: 'ss', d: '2026-10-03' }, { k: 'loc', d: '2026-09-03' }], claims: { [2026 * 12 + 10]: { st: 'claimed' } } });
  assert.deepEqual(m.map(x => [x.i % 12 + 1, x.st]), [[11, 'claimed'], [10, ''], [1, '']]);
});
test('earlier months: house officer calls are not chased, because the app pays them no ETAP', () => { assert.equal(cm({ calls: [{ d: '2026-11-02' }], xt: [], claims: {} }, true).length, 0); });
test('marking old months never writes an amount or a date', () => { const f = cut("if('mkall' in D)", 'saveLog()'); assert.ok(f.includes("{st:'recv'}") && !/amt|on:/.test(f)); });
test('a month marked received without an amount and date leaves the pay figures alone', () => { assert.ok(I.includes("c.st==='recv'&&+c.amt>=0&&c.on")); });
