// Yearly leave by appointment date, and the rings that look forward (v2.86)
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js');
const off = d => M.dayOff(d, 'SGR'), none = () => false;
test('yearly leave by first appointment', () => {
  const f = (s, t = '2026-12-27') => M.leaveDays(s, t);
  assert.equal(f('2011-10-16'), 25); assert.equal(f('2009-01-01'), 25); assert.equal(f('2008-12-31'), 30); assert.equal(f('2005-09-01'), 30); assert.equal(f('2005-08-31'), 35); assert.equal(f('2004-05'), 35);
  assert.equal(f('2004-05-02', '2014-05-01'), 30); assert.equal(f('2004-05-02', '2014-05-02'), 35); assert.equal(f('2026-03-01'), null); assert.equal(f(''), null);
});
test('free weekends: a call on either day counts, and Kelantan uses Friday and Saturday', () => {
  const W = M.freeWeekends('2026-12', 'SGR', d => d === '2026-12-13' || d === '2026-12-19'); assert.equal(W.all.length, 4); assert.deepEqual(W.free.map(w => w[0]), ['2026-12-05', '2026-12-26']);
  assert.equal(M.freeWeekends('2026-12', 'KTN', none).all[0][0], '2026-12-04');
});
test('next long weekend: found, still on, and skipped when working', () => {
  const a = M.longWeekend('2026-12-28', off, none); assert.ok(a.n >= 3 && a.from > '2026-12-28'); assert.ok(Array.from({ length: a.n }).length === a.n && off(a.from).off && off(a.to).off);
  assert.equal(M.longWeekend('2026-12-26', off, none).from, '2026-12-25');
  const b = M.longWeekend('2026-12-28', off, d => d === a.from); assert.ok(b.from > a.to); assert.equal(b.skip, 1);
});
test('an ordinary weekend is not a long one', () => { assert.equal(M.longWeekend('2026-12-28', d => ({ off: [0, 6].includes(new Date(d).getUTCDay()), hol: null }), none), null); });
