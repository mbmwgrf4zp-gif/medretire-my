const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sim.js');
const M = require('../engine.js');
const I = (y, m) => y * 12 + m - 1;
const CUR = I(2026, 12);
const base = o => Object.assign({ path: 'MO', gazAfter: 10, scheme: 'pencen', oc: 4, bishA: 'A', house: 'full' }, o);

test('year 0: houseman at UD9 RM3,130 with housemanship allowance, no on-call', () => {
  const y0 = S.simulate(base(), CUR).years[0];
  assert.equal(y0.grade, 'UD9'); assert.equal(y0.status, 'HO');
  assert.equal(y0.basic / y0.months >= 3130, true);
  assert.equal(y0.oncall, 0);
  assert.ok(y0.other > 0, 'houseman flexi allowance');
});
test('default promotions: UD10 at 2 years, UD12 at 5, UD13 at 9, UD14 at 12', () => {
  const ys = S.simulate(base(), CUR).years;
  assert.equal(ys[2].grade, 'UD10'); assert.equal(ys[5].grade, 'UD12'); assert.equal(ys[9].grade, 'UD13'); assert.equal(ys[12].grade, 'UD14');
  assert.equal(ys[1].lastGrade, 'UD9');
});
test('MO pathway: no specialist allowance; specialist pathway: BIPPW while gazetting, BIP after gazettement', () => {
  const mo = S.simulate(base(), CUR).years, sp = S.simulate(base({ path: 'SP', gazAfter: 10 }), CUR).years;
  assert.ok(mo.every(y => y.bip === 0));
  assert.equal(sp[8].bip, 0);
  assert.ok(sp[9].bip > 0, 'gazetting six months before gazettement: BIPPW');
  assert.equal(sp[11].m_bip, M.BIP.UD13, 'UD13 gazetted: BIP at UD13 rate');
  assert.equal(sp[11].lastStatus, 'SP');
});
test('specialist on-call rates apply after gazettement', () => {
  const sp = S.simulate(base({ path: 'SP' }), CUR).years, mo = S.simulate(base(), CUR).years;
  assert.ok(sp[12].m_oncall > mo[12].m_oncall);
  assert.equal(mo[6].m_oncall, 4 * 280, 'four active weekday nights at MO rate');
});
test('take-home = gross + on-call − employee KWSP − tax; cumulative adds up', () => {
  const ys = S.simulate(base({ scheme: 'kwsp' }), CUR).years;
  for (const y of ys.slice(0, 15)) assert.ok(Math.abs(y.takeHome - (y.gross + y.oncall - y.ee - y.tax)) < 0.02);
  assert.ok(ys[5].ee > 0 && ys[5].er > 0);
  assert.ok(Math.abs(ys[4].cum - ys.slice(0, 5).reduce((t, y) => t + y.takeHome, 0)) < 0.1);
});
test('pension scheme: no employee KWSP; runs to retirement at 60 when starting at 25', () => {
  const r = S.simulate(base(), CUR);
  assert.ok(r.years.every(y => y.ee === 0));
  assert.equal(r.years.length, 35);
  assert.ok(r.ret.pension > 0);
});
test('UD15 only on the specialist pathway, and only when a year is given', () => {
  assert.ok(!S.simulate(base({ path: 'SP' }), CUR).years.some(y => y.grade === 'UD15'));
  assert.ok(S.simulate(base({ path: 'SP', ud15After: 16 }), CUR).years[16].grade === 'UD15');
  assert.equal(S.profile(base({ ud15After: 16 }), CUR).v.p_UD15, '');
});

// ---------- Should I specialise? ----------
const sz = o => S.specialise(Object.assign({ scheme: 'pencen', oc: 4, ocTrain: 6, ocSP: 4, trainAt: 5, trainYears: 4, gazettingYears: 1, fees: 0 }, o), CUR);
test('training window: gazetting at end of training, gazetted one year later (year 10)', () => {
  const p = S.profile({ path: 'SP', trainAt: 5, trainYears: 4, gazettingYears: 1, oc: 4 }, CUR);
  assert.equal(p.v.swe, `${Math.floor((CUR + 108) / 12)}-${String((CUR + 108) % 12 + 1).padStart(2, '0')}`);
  assert.equal(M.idxOf(p.v.gaz), CUR + 120);
});
test('on-call by stage: training calls at MO rate, specialist calls at specialist rate', () => {
  const r = sz();
  assert.equal(r.rows[6].sp.m_oncall, 6 * 280);
  assert.equal(r.rows[6].mo.m_oncall, 4 * 280);
  assert.equal(r.rows[12].sp.m_oncall, 4 * 325);
});
test('fees spread over training years and taken from take-home; break-even found', () => {
  const r = sz({ ocTrain: 4, fees: 60000 });
  assert.equal(r.rows[5].sp.cost, 15000);
  assert.equal(r.rows[9].sp.cost, 0);
  assert.ok(Math.abs(r.rows[5].sp.net - (r.rows[5].sp.takeHome - 15000)) < 0.01);
  assert.ok(r.worstGap < 0 && r.breakEven !== null && r.rows[r.breakEven].gap >= 0 && r.rows[r.breakEven - 1].gap < 0);
});
test('MO years identical on both paths before training (pay; tax differs only in the calendar year training starts)', () => {
  const r = sz();
  for (const k of [0, 1, 2, 3, 4]) { assert.equal(r.rows[k].sp.gross, r.rows[k].mo.gross); assert.equal(r.rows[k].sp.oncall, r.rows[k].mo.oncall); }
  for (const k of [0, 1, 2, 3]) assert.equal(r.rows[k].gap, 0);
});
test('first month of service is included: year 0 has 12 months starting in the appointment month', () => {
  const r = S.simulate(base(), CUR);
  assert.equal(r.years[0].months, 12);
  const led = M.project(r.v, 'pencen', 5.75, r.start - 1).ledger;
  assert.equal(led[0].i, r.start); assert.equal(led[0].basic, 3130);
});
test('explorer tax is by calendar year: sum of service-year tax equals calendar-year assessments', () => {
  const r = S.simulate(base({ scheme: 'pencen', oc: 4 }), CUR);
  const T = require('../tax.js');
  const led = M.project(r.v, 'pencen', 5.75, r.start - 1).ledger, cal = {};
  for (const x of led) { const c = Math.floor(x.i / 12); cal[c] = (cal[c] || 0) + x.gross + x.oncall; }
  const total = Object.entries(cal).reduce((t, [c, inc]) => t + T.assess(r.v, Math.max(2026, +c), inc, 0, 0).payable, 0);
  const sum = r.years.reduce((t, y) => t + y.tax, 0);
  assert.ok(Math.abs(total - sum) < 1, `${total} vs ${sum}`);
});
test('independent promotion timing for the specialist path', () => {
  const r = S.simulate(base({ path: 'SP', promoSP: { UD14: 10 } }), CUR), m = S.simulate(base({ promoSP: { UD14: 10 } }), CUR);
  assert.equal(r.years[10].grade, 'UD14'); assert.equal(m.years[10].grade, 'UD13');
});
test('explorer: Gred Khas C on the specialist path from the year given; 9% increments; MO path never', () => {
  const r = S.simulate(base({ path: 'SP', ud15After: 16, khasC: 22 }), CUR).years;
  assert.equal(r[22].grade, 'VK7');
  assert.equal(r[22].m_bish, 0); assert.equal(r[22].m_bipk, 0);
  assert.ok(r[24].m_basic > r[23].m_basic * 1.07);
  assert.equal(S.profile(base({ khasC: 22 }), CUR).v.p_VK7, '');
});
