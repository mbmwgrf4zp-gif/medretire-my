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
  assert.equal(sp[10].m_bip, M.BIP.UD13, 'UD13 gazetted: BIP at UD13 rate');
  assert.equal(sp[11].lastGrade, 'UD14', 'accelerated: UD14 two years after UD13 once gazetted');
  assert.equal(sp[11].m_bip, M.BIP.UD14);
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
  for (const x of led) { const c = Math.floor(x.i / 12); cal[c] = (cal[c] || 0) + x.taxable + x.oncall - (x.ocEx || 0); } // taxable income only [118]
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

test('first annual increment: appointment in each of the 12 months waits for the following year (reg. 27)', () => {
  const MRSim = require('../sim.js');
  for (let m = 0; m < 12; m++) {
    const start = 2027 * 12 + m, q = m - (m % 3); // TPG month = start of the appointment quarter
    const r = MRSim.simulate({ path: 'MO', oc: 0, scheme: 'pencen' }, start);
    assert.ok(!r.errors, 'no errors');
    // Every month in the first 12 must be at RM3,130 until the first TPG in the following year
    const firstInc = 2028 * 12 + q, monthsAtStart = firstInc - start;
    const n = Math.min(12, monthsAtStart);
    assert.equal(r.years[0].basic, 3130 * n + 3355 * (12 - n), `appointed month ${m + 1}: first-year basic`);
  }
});

test('specialise: education relief on qualifying fees lowers tax; off by default', () => {
  const MRSim = require('../sim.js');
  const base = { scheme: 'pencen', oc: 4, trainAt: 5, trainYears: 4, gazettingYears: 1, fees: 60000 };
  const a = MRSim.specialise(base, 2027 * 12), b = MRSim.specialise({ ...base, feesRelief: true }, 2027 * 12);
  const tax = r => r.sp.years.reduce((t, y) => t + y.tax, 0);
  assert.ok(tax(b) < tax(a), 'relief lowers specialist tax');
  assert.ok(Math.abs(tax(a) - tax(b)) <= 7000 * 0.3 * 5, 'bounded by cap');
  assert.equal(tax(MRSim.specialise({ ...base, fees: 0 }, 2027 * 12)) , tax(MRSim.specialise({ ...base, fees: 0, feesRelief: true }, 2027 * 12)));
});

test('specialise: break-even is after the last year behind, and the end gap can be negative', () => {
  const MRSim = require('../sim.js');
  const r = MRSim.specialise({ scheme: 'pencen', oc: 4, trainAt: 5, trainYears: 4, gazettingYears: 1, fees: 900000 }, 2027 * 12);
  const neg = r.rows.map((x, k) => x.gap < 0 ? k : -1).filter(k => k >= 0);
  if (r.breakEven !== null) assert.ok(r.rows.slice(r.breakEven).every(x => x.gap >= 0));
  if (neg.length && neg[neg.length - 1] === r.rows.length - 1) { assert.equal(r.breakEven, null); assert.ok(r.endGap < 0); }
});

test('specialise: HLP Kadar A adds RM51,300 of listed study allowances over four years', () => {
  const a = sz({}), b = sz({ hlp: 'A' });
  const st = b.sp.years.reduce((t, y) => t + y.study, 0);
  assert.equal(st, 51300);
  assert.equal(Math.round(b.endGap - a.endGap), 51300);
});

test('explorer: KWSP is the default scheme for a new recruit', () => {
  const r = S.simulate({ path: 'MO', oc: 4 }, CUR);
  assert.equal(r.v.scheme, 'kwsp');
  assert.ok(r.years[0].m_ee > 0);
});
test('explorer: extended housemanship of 4 years keeps UD9 house officer and delays UD10', () => {
  const r = S.simulate({ path: 'MO', oc: 4, hoYears: 4 }, CUR);
  assert.equal(r.years[3].lastStatus, 'HO'); assert.equal(r.years[3].lastGrade, 'UD9');
  assert.equal(r.years[3].m_oncall, 0);
  assert.equal(r.years[4].lastGrade, 'UD10');
  const d = S.simulate({ path: 'MO', oc: 4 }, CUR);
  assert.equal(d.years[2].lastGrade, 'UD10');
});

test('Career Explorer taxes taxable income only, not gross [118]', () => {
  const T = require('../tax.js');
  const r = S.simulate(base({ path: 'SP', gazAfter: 10 }), CUR);
  const y = r.years.find(z => z && z.lastStatus === 'SP' && z.months === 12);
  assert.ok(y, 'a full specialist year');
  // A gazetted specialist's BI Pakar and ETAP are exempt, so tax is far below tax on gross
  const t = T.assess({}, y.cal, y.gross + y.oncall, y.ee, 0).payable;
  assert.ok(y.tax < t - 1000, `explorer tax ${y.tax} should be well below tax on gross ${t}`);
});
