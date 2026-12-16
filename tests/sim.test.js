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
