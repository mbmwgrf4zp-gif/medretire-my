// Public holidays, weekends by state and replacement days (v2.81)
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../engine.js'), rep = (y, s) => Object.entries(M.holidays(y, s)).filter(([, x]) => x.rep).map(([d]) => d);
test('the tables: real dates in order, known states only', () => {
  for (let y = 2011; y <= 2027; y++) { let last = ''; for (const r of M.HOL[y]) { const [md, name, w] = r.split('|'), d = y + '-' + md.slice(0, 5); assert.equal(new Date(d + 'T00:00:00Z').toISOString().slice(0, 10), d); assert.ok(d >= last, r); last = d; assert.ok(name);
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
test('past years: known dates, including moved, cancelled and one-off holidays', () => {
  const n = (d, s) => (M.dayOff(d, s).hol || {}).name;
  assert.equal(n('2024-12-11', 'SGR'), "Sultan of Selangor's birthday"); for (const d of ['2025-09-15', '2022-11-28', '2018-05-10', '2017-09-04']) assert.equal(n(d, 'SGR'), 'Extra public holiday');
  assert.equal(n('2014-11-27', 'PRK'), undefined); assert.equal(n('2015-11-27', 'PRK'), "Sultan of Perak's birthday"); assert.equal(n('2014-10-22', 'SGR'), 'Deepavali'); assert.equal(n('2014-10-23', 'SGR'), undefined);
  assert.equal(n('2013-11-22', 'JHR'), "Sultan of Johor's birthday"); assert.equal(n('2015-03-23', 'JHR'), "Sultan of Johor's birthday"); assert.equal(n('2011-08-30', 'KUL'), 'Hari Raya Puasa'); assert.equal(n('2011-09-01', 'KUL'), 'Replacement for National Day');
});
test('past replacement days people remember', () => {
  for (const [d, s] of [['2017-06-27', 'SGR'], ['2017-01-30', 'SGR'], ['2019-05-20', 'KUL'], ['2022-05-04', 'SGR'], ['2024-07-08', 'SGR'], ['2020-05-03', 'JHR'], ['2018-06-17', 'KTN'], ['2025-09-01', 'JHR']]) assert.ok(M.dayOff(d, s).hol, d + s);
  assert.equal(M.dayOff('2023-04-24', 'KDH').hol, null); // a one-off holiday on a Friday is not replaced
});
test('Kedah: a Friday holiday is replaced on Sunday; 2026 corrections', () => {
  assert.equal(M.dayOff('2026-12-27', 'KDH').hol.name, 'Replacement for Christmas'); assert.ok(M.dayOff('2026-05-03', 'KDH').hol); assert.ok(M.dayOff('2026-07-05', 'KDH').hol); assert.equal(M.dayOff('2026-06-21', 'KDH').hol, null);
  for (const s of ['SBH', 'SWK', 'SGR']) assert.ok(M.dayOff('2026-03-20', s).hol);
});
test('every state has a list for every year from 2011, none before', () => {
  for (const s of Object.keys(M.STATES)) for (let y = 2011; y <= 2027; y++) { const n = Object.keys(M.holidays(y, s)).length; assert.ok(n >= 14 && n <= 32, y + s + n); } assert.equal(M.holidays(2010, 'SGR'), null);
});
