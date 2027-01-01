const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), T = require('../tax.js');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const P = { taxable: 10000, sep: 0, sepLoc: 0, sepFpp: 0, ee: 0, socso: 0, gross: 12000 }, V = (rec, o = {}) => ({ start: '2016-03-01', xcl: [], txY: JSON.stringify({ 2026: rec }), ...o });
test('new year: last year\'s reliefs are put away and the new year starts empty', () => {
  const s = T.rollReliefs({ tx_medins: '3000', tx_zakat: '500', tx_kids: '2', tx_spouse: true, pcbYtd: '9000', volYtd: '400', sal: '9950' }, 2027), p = T.pastReliefs(s)[2026];
  assert.deepEqual([p.tx_medins, p.tx_zakat, p.pcbYtd, p.tx_kids, p.tx_spouse], ['3000', '500', '9000', '2', true]);
  assert.deepEqual([s.tx_medins, s.tx_zakat, s.pcbYtd, s.volYtd], ['', '', '', '']); assert.deepEqual([s.tx_kids, s.tx_spouse, s.sal, s.txYr], ['2', true, '9950', '2027']);
});
test('new year: rolling twice, or in the same year, changes nothing', () => { const a = T.rollReliefs({ tx_medins: '3000' }, 2027); assert.deepEqual(T.rollReliefs(a, 2027), a); const b = T.rollReliefs({ ...a, tx_medins: '100' }, 2027); assert.equal(b.tx_medins, '100'); assert.equal(T.pastReliefs(b)[2026].tx_medins, '3000'); });
test('new year: a second rollover keeps both years', () => { const a = T.rollReliefs({ ...T.rollReliefs({ tx_life: '1' }, 2027), tx_life: '2' }, 2028), p = T.pastReliefs(a); assert.deepEqual([p[2026].tx_life, p[2027].tx_life, a.tx_life], ['1', '2', '']); });
test('new year: still 2026, or a clock set back, moves nothing', () => { assert.equal(T.rollReliefs({ tx_life: '5' }, 2026).tx_life, '5'); const s = T.rollReliefs({ tx_life: '5', txYr: '2027' }, 2026); assert.equal(s.tx_life, '5'); assert.equal(s.txYr, '2027'); });
test('past year: EA figures, its own reliefs and 2026 rates, checked by hand', () => {
  // 130,000 - 9,000 self - 3,000 medical insurance = 118,000. Tax to 100,000: 0+150+450+900+2,200+5,700 = 9,400; 18,000 at 25% = 4,500
  const y = T.pastYear(V({ eaInc: '130000', eaPcb: '15000', tx_medins: '3000' }, { tx_medins: '9999' }), P, 2026);
  assert.equal(y.tax.chargeable, 118000); assert.equal(y.tax.payable, 13900); assert.equal(y.refund, 1100); assert.equal(y.owe, 0); assert.equal(y.fromEA, true);
});
test('past year: owing, and no PCB typed', () => { assert.equal(T.pastYear(V({ eaInc: '130000', eaPcb: '10000' }), P, 2026).owe, 4650); const y = T.pastYear(V({ eaInc: '130000' }), P, 2026); assert.deepEqual([y.paid, y.refund, y.owe], [null, 0, 0]); });
test('past year: without an EA form it is months served at this payslip', () => { assert.equal(T.pastYear(V({}), P, 2026).tax.income, 120000); assert.equal(T.pastYear(V({}, { start: '2026-10-01' }), P, 2026).tax.income, 30000); });
test('past year: locum from the claims log is added once, and decides the form and date', () => {
  const X = [{ k: 'loc', m: '2026-05', amt: 2000, pay: [], done: false }], b = T.pastYear(V({ eaInc: '130000' }, { xcl: X, locBasis: 'biz' }), P, 2026), e = T.pastYear(V({ eaInc: '130000' }), P, 2026);
  assert.equal(b.tax.income, 132000); assert.deepEqual([b.form, b.due, b.paper], ['B', '2027-07-15', '2027-06-30']); assert.deepEqual([e.form, e.due, e.paper], ['BE', '2027-05-15', '2027-04-30']);
});
test('past year: broken saved data never throws', () => { assert.deepEqual(T.pastReliefs({ txY: '{oops' }), {}); assert.deepEqual(T.pastReliefs({ txY: '[1]' }), {}); assert.ok(T.pastYear({ start: '', txY: 'x' }, P, 2026).tax.payable > 0); });
test('page: the year is saved with the profile, Ledger is a fold, no second copy of tax rules', () => { assert.ok(I.includes('id="txYr"') && I.includes('id="txY"') && I.includes("txYr:'',txY:''")); assert.ok(!I.includes('data-p="lg"') && I.includes('id="lgFold"')); assert.ok(!/BANDS_20/.test(I)); });
test('page: typing in one Form EC box never rebuilds the others', () => { assert.ok(I.includes('if(ea.dataset.k!==key){') && !I.includes('!ea.contains(document.activeElement)')); });
