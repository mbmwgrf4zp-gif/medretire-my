const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), MR = require('../engine.js'), T = require('../tax.js');
const used = L => new Function('loadLog', I.slice(I.indexOf('function leaveUsed('), I.indexOf('const bankSum=')) + ';return leaveUsed')(() => L);
const al = (d, n) => ({ t: 'al', d, n });
test('leave used: the HRMIS total, plus leave starting after the day it was copied', () => {
  const L = { hr: { 2026: { tk: 26, on: '2026-06-30' } }, leave: [al('2026-02-25', 1), al('2026-03-17', 3), al('2026-08-10', 2), { t: 'mc', d: '2026-08-20', n: 4 }] };
  const u = used(L)(2026); assert.equal(u.n, 28); assert.equal(u.gap, 22);
});
test('leave used: no HRMIS total, so the calendar alone; other years untouched', () => {
  assert.equal(used({ leave: [al('2026-02-25', 1), al('2025-02-25', 5)] })(2026).n, 1);
  assert.equal(used({ hr: { 2026: { tk: 26, on: '2026-12-29' } }, leave: [] })(2027).n, 0);
});
test('leave used: a real 0 from HRMIS counts, a blank does not', () => {
  assert.equal(used({ hr: { 2026: { tk: 0, on: '2026-12-29' } }, leave: [al('2026-02-25', 1)] })(2026).n, 0);
  assert.equal(used({ hr: { 2026: { tk: '', on: '2026-12-29' } }, leave: [al('2026-02-25', 1)] })(2026).n, 1);
});
const X = (i, oc) => ({ i, gross: 10000, taxable: 9000, oncall: oc, ocEx: oc, ee: 0, socso: 0, vol: 0 });
const yr = (v, i0) => T.byYear(Array.from({ length: 24 - i0 }, (_, k) => X(2026 * 12 + i0 + k, 1000)), Object.assign({ start: '2015-01' }, v))[0];
test('on-call money received replaces only the months it covers, and tax does not move', () => {
  const a = yr({}, 6), b = yr({ ocGot: { y: 2026, m: 2026 * 12 + 6, amt: 9000 } }, 6);
  assert.equal(Math.round(b.yearTakeHome - a.yearTakeHome), 9000 - 6 * 1000); assert.equal(b.tax.yearPayable, a.tax.yearPayable);
  const c = yr({ ocGot: { y: 2026, m: 2026 * 12 + 4, amt: 9000 } }, 6); assert.equal(Math.round(c.yearTakeHome - a.yearTakeHome), 9000 - 4 * 1000);
});
test("on-call money: last year's figure is ignored, and so is a blank", () => {
  assert.equal(yr({ ocGot: { y: 2025, m: 2025 * 12 + 6, amt: 9000 } }, 6).yearTakeHome, yr({}, 6).yearTakeHome); assert.equal(yr({ ocGot: { y: 2026, m: 2026 * 12 + 6, amt: '' } }, 6).yearTakeHome, yr({}, 6).yearTakeHome);
});
test('GCR collected is never taken from the days expected at retirement', () => { assert.ok(I.includes('bk=bankSum();')); assert.ok(!I.includes('Math.max(+v.gcr||0,LG.bank')); });
