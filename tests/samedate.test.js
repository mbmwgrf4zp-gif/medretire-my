const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), M = require('../engine.js');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), SP = () => 'SP', c = (d, k = 'ae') => ({ d, k }), x = (d, h = 5, k = 'ss') => ({ d, h, k });
test('same date: only one is counted, the one worth more', () => {
  const C = [c('2026-12-19'), c('2026-12-18', 'aw')], X = [x('2026-12-19'), x('2026-12-12')], r = M.sameDate(C, X, SP);
  assert.equal(r.days.length, 1); assert.deepEqual([r.days[0].keep, r.days[0].call, r.days[0].list], ['list', 350, 1000]); assert.ok(r.out.has(C[0])); assert.equal(r.out.size, 1);
});
test('same date: a medical officer with a short list keeps the call', () => { const X = [x('2026-12-19', 2)], r = M.sameDate([c('2026-12-19')], X, () => 'MO'); assert.deepEqual([r.days[0].keep, r.days[0].call, r.days[0].list], ['call', 300, 160]); assert.ok(r.out.has(X[0])); });
test('same date: the rate follows the date of the call', () => { assert.equal(M.sameDate([c('2025-09-27')], [x('2025-09-27')], SP).days[0].call, 250); assert.equal(M.sameDate([c('2025-10-04')], [x('2025-10-04')], SP).days[0].call, 350); });
test('same date: the doctor can pick, and extended hours count too', () => { const C = [c('2026-12-19')], r = M.sameDate(C, [x('2026-12-19', 5, 'xh')], SP, { '2026-12-19': 'call' }); assert.equal(r.days[0].keep, 'call'); assert.ok(!r.out.has(C[0])); });
test('same date: locum on the same date, empty logs and missing hours', () => { assert.equal(M.sameDate([c('2026-12-19')], [x('2026-12-19', 5, 'loc')], SP).days.length, 0); assert.equal(M.sameDate(null, null, SP).days.length, 0); assert.equal(M.sameDate([c('2026-12-19')], [x('2026-12-19', '')], SP).days[0].keep, 'call'); });
test('a month whose only call is left out still counts as logged, not as your usual number', () => { assert.ok(I.includes('m[i]=m[i]||{};if(!X.has(c))')); });
test('no function in index.html is defined twice (a second one silently replaces the first)', () => { const n = [...I.matchAll(/^(?:async )?function ([\w$]+)/gm)].map(m => m[1]), d = n.filter((x, i) => n.indexOf(x) !== i); assert.deepEqual(d, []); });
