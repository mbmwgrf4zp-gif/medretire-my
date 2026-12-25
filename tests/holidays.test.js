// Public holidays, weekends by state and replacement days (v2.81)
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../engine.js'), rep = (y, s) => Object.entries(M.holidays(y, s)).filter(([, x]) => x.rep).map(([d]) => d);
test('the tables: real dates in order, known states only', () => {
  for (const y of [2026, 2027]) { let last = ''; for (const r of M.HOL[y]) { const [md, name, w] = r.split('|'), d = y + '-' + md.slice(0, 5); assert.equal(new Date(d + 'T00:00:00Z').toISOString().slice(0, 10), d); assert.ok(d >= last, r); last = d; assert.ok(name);
    if (w !== '*') w.replace(/^-/, '').split(' ').forEach(s => assert.ok(M.STATES[s], r)); } }
});
test('Christmas is a holiday everywhere; state days only in their state', () => {
  for (const s of ['', ...Object.keys(M.STATES)]) assert.equal(M.dayOff('2026-12-25', s).hol.name, 'Christmas');
  assert.ok(M.dayOff('2026-12-11', 'SGR').off); assert.equal(M.dayOff('2026-12-10', 'SGR').off, false); assert.equal(M.dayOff('2026-12-11', 'KUL').hol, null);
  assert.equal(M.dayOff('2027-10-28', 'SWK').hol, null); assert.ok(M.dayOff('2027-10-28', 'PRK').hol.may);
});
test('weekend is Friday and Saturday in Kedah, Kelantan and Terengganu', () => {
  for (const s of ['KDH', 'KTN', 'TRG']) assert.deepEqual(['2026-12-04', '2026-12-05', '2026-12-06'].map(d => M.dayOff(d, s).we), [true, true, false]);
  assert.deepEqual(['2026-12-04', '2026-12-05', '2026-12-06'].map(d => M.dayOff(d, 'PRK').we), [false, true, true]);
  assert.equal(M.dayOff('2024-06-07', 'JHR').we, true); assert.equal(M.dayOff('2026-12-04', 'JHR').we, false);
});
test('Sunday holidays move on to the next free day', () => {
  assert.deepEqual(rep(2027, 'PRK'), ['2027-02-08', '2027-06-08', '2027-08-16']); assert.ok(rep(2026, 'SGR').includes('2026-06-02')); assert.ok(rep(2026, 'SWK').includes('2026-06-03'));
});
test('Kelantan and Terengganu replace Saturday, Kedah needs no weekday replacement', () => {
  assert.deepEqual(rep(2027, 'TRG'), ['2027-02-08', '2027-05-02', '2027-12-27']); assert.deepEqual(rep(2027, 'KDH'), []); assert.ok(rep(2026, 'KTN').includes('2026-03-23'));
});
test('no list for a year: says so, weekends still work', () => {
  assert.equal(M.holidays(2028, 'SGR'), null); const o = M.dayOff('2028-12-25', 'SGR'); assert.equal(o.listed, false); assert.equal(o.off, false); assert.equal(M.dayOff('2028-12-23', 'SGR').off, true);
});
test('leave across Christmas counts working days only when told which days are off', () => {
  const L = { calls: [], xt: [], cpd: [], notes: [], post: [], leave: [{ d: '2026-12-24', to: '2026-12-28', t: 'al' }] };
  const sum = r => r.tot.leave; assert.equal(sum(M.legacy(L, '2026-12-27')), 2); assert.equal(sum(M.legacy(L, '2026-12-27', d => M.dayOff(d, 'KUL').off)), 1);
});
