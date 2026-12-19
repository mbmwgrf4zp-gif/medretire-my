// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../tax.js');
const M = require('../engine.js');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg || ''} expected ${b}, got ${a}`);

test('YA 2026 cumulative tax matches LHDN table at each band edge', () => {
  for (const [x, t] of [[0, 0], [5000, 0], [20000, 150], [35000, 600], [50000, 1500], [70000, 3700], [100000, 9400], [400000, 84400], [600000, 136400], [2000000, 528400], [2000001, 528400.30]])
    assert.equal(T.taxOnChargeable(x, 2026).tax, t, `RM${x}`);
});
test('YA 2027 cumulative tax matches the PCB 2027 specification (M/B columns)', () => {
  for (const [x, t] of [[70000, 3700], [100000, 9100], [150000, 21100], [400000, 83600], [600000, 135600], [1000000, 247600], [1000001, 247600.30]])
    assert.equal(T.taxOnChargeable(x, 2027).tax, t, `RM${x}`);
});
test('marginal rate reported', () => {
  assert.equal(T.taxOnChargeable(120000, 2027).marginal, 24);
  assert.equal(T.taxOnChargeable(120000, 2026).marginal, 25);
});
test('self relief RM9,000 in 2026, RM12,000 from 2027; later years labelled as assumed', () => {
  assert.equal(T.rulesFor(2026).self, 9000); assert.equal(T.rulesFor(2027).self, 12000);
  assert.equal(T.rulesFor(2030).assumed, true); assert.equal(T.rulesFor(2030).self, 12000);
  assert.throws(() => T.rulesFor(2025));
});
test('EPF RM4,000 cap shared with voluntary EPF; life insurance and remaining voluntary RM3,000', () => {
  let r = T.reliefs({ tx_life: 1000 }, 2026, 2000, 6000); assert.equal(r.epf, 4000); assert.equal(r.lifeVol, 3000);
  r = T.reliefs({}, 2026, 8000, 1000); assert.equal(r.epf, 4000); assert.equal(r.lifeVol, 1000);
  r = T.reliefs({ tx_life: 5000 }, 2026, 0, 0); assert.equal(r.epf, 0); assert.equal(r.lifeVol, 3000, 'pensionable officer: life insurance still capped at RM3,000');
});
test('only reliefs the user enters are claimed, each capped', () => {
  const r = T.reliefs({ tx_medins: 9000, tx_lifestyle: 100, tx_sports: 5000, tx_kids: 2, tx_kidsTert: 1, tx_spouse: true, tx_socso: 999 }, 2026, 0, 0);
  assert.equal(r.medEduIns, 4000); assert.equal(r.lifestyle, 100); assert.equal(r.sports, 1000);
  assert.equal(r.children, 2 * 2000 + 8000); assert.equal(r.spouse, 4000); assert.equal(r.socso, 350);
  assert.equal(T.reliefs({}, 2026, 0, 0).total, 9000);
});
test('rebate RM400 at chargeable income up to RM35,000; zakat rebate up to tax', () => {
  assert.equal(T.assess({}, 2026, 44000, 0, 0).payable, 200);       // chargeable 35,000: 600 − 400
  assert.equal(T.assess({}, 2026, 44001, 0, 0).payable, 600.06);    // above threshold: no rebate
  const z = T.assess({ tx_zakat: 50000 }, 2026, 180000, 0, 0); assert.equal(z.payable, 0);
});
test('starter example: RM180,000 with RM10,000 other reliefs, YA 2026', () => {
  const t = T.assess({ tx_other: 10000 }, 2026, 180000, 0, 0);
  assert.equal(t.chargeable, 161000); assert.equal(t.payable, 24650);
});

// Integration with the engine's ledger
const base = o => Object.assign({
  dob: '1985-05-20', retAge: 60, retType: 'wajib', scheme: 'kwsp', start: '2012-02-01', grade: 'UD14', sal: 9950, tpg: '0',
  house: 'full', status: 'SP', gaz: '2021-06', c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: true, ocEnd: 60, oc_aw: 4,
  gcr: 180, epf: 0, vol: 0, inf: 3, life: 80
}, o);
const CUR = 2026 * 12 + 11;
test('annual tax aggregates gaji and separately paid income once per year', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR), ys = T.byYear(r.ledger, base());
  const y27 = ys.find(y => y.year === 2027);
  assert.equal(y27.months, 12);
  near(y27.tax.income, y27.gaji + y27.separate);
  const expected = T.assess(base(), 2027, y27.gaji + y27.separate, y27.ee, 0);
  assert.equal(y27.tax.payable, expected.payable);
  assert.ok(y27.tax.payable > 0 && y27.takeHome < y27.gaji + y27.separate + y27.allowEx);
  assert.ok(y27.allowEx > 0, 'exempt allowances are paid but not taxed [112]');
});
test('your profile, 2027: EPF relief capped at RM4,000; on-call is exempt, not taxable income', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR), y27 = T.byYear(r.ledger, base()).find(y => y.year === 2027);
  assert.equal(y27.tax.reliefs.epf, 4000);
  assert.equal(y27.separate, 0); assert.ok(y27.allowEx >= 12 * 4 * 325, 'ETAP counted as exempt [118]');
});
test('retirement year is a partial year', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR), ys = T.byYear(r.ledger, base());
  assert.equal(ys[ys.length - 1].year, 2045); assert.equal(ys[ys.length - 1].months, 5);
});
test('present value of tax uses each month\'s own date', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR), ys = T.byYear(r.ledger, base());
  let e = 0; for (const y of ys) for (const i of y.is) e += (y.tax.payable + y.tax.zakat) / y.months * Math.pow(1.03, -(i - CUR) / 12);
  near(T.taxPV(ys, CUR, 0.03), e);
});

test('on-call (ETAP) is tax-exempt; a separately paid locum line is not [118]', () => {
  const MR = require('../engine.js');
  const base = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', epf: 100000, kwV: 3 };
  const cur = 2027 * 12;
  const no = T.byYear(MR.project({ ...base, c_oc: false }, 'kwsp', 5.75, cur - 1).ledger, base).find(y => y.year === 2027);
  const oc = T.byYear(MR.project({ ...base, c_oc: true, oc_aw: 4 }, 'kwsp', 5.75, cur - 1).ledger, base).find(y => y.year === 2027);
  assert.ok(oc.allowEx > no.allowEx, 'ETAP counted as exempt');
  assert.equal(oc.tax.payable, no.tax.payable, 'on-call adds no tax');
  const lo = T.byYear(MR.project({ ...base, c_oc: false, ex: [{ name: 'Locum', amt: 2000, sep: true }] }, 'kwsp', 5.75, cur - 1).ledger, base).find(y => y.year === 2027);
  assert.ok(lo.tax.payable > no.tax.payable, 'locum is taxed');
});

test('relief categories are capped, and time-limited reliefs stop after their last year [120]', () => {
  const v = { tx_med: 15000, tx_parents: 9000, tx_childcare: 5000, tx_okuEquip: 7000, tx_ev: 3000, tx_tour: 2000, tx_sspn: 9000, tx_prs: 4000, tx_breast: 1500 };
  const r26 = T.reliefs(v, 2026, 0, 0), r28 = T.reliefs(v, 2028, 0, 0), r31 = T.reliefs(v, 2031, 0, 0);
  assert.deepEqual([r26.med, r26.parents, r26.childcare, r26.okuEquip, r26.ev, r26.tour, r26.sspn, r26.prs, r26.breast], [10000, 8000, 3000, 6000, 2500, 1000, 8000, 3000, 1000]);
  assert.deepEqual([r28.ev, r28.tour, r28.sspn, r28.prs, r28.breast, r28.med], [0, 0, 0, 3000, 0, 10000], 'breastfeeding inside the RM10,000 health relief from YA 2027');
  assert.equal(r31.prs, 0);
});
test('disability reliefs: self, spouse only with spouse relief, children [120]', () => {
  assert.equal(T.reliefs({ tx_oku: true, tx_oku_sp: true }, 2026, 0, 0).oku, 7000, 'no spouse relief, no disabled-spouse relief');
  assert.equal(T.reliefs({ tx_oku: true, tx_oku_sp: true, tx_spouse: true, tx_kidsOku: 1, tx_kidsOkuTert: 1 }, 2026, 0, 0).oku, 7000 + 6000 + 8000 + 16000);
});
test('first-home loan interest: three years from the first, RM5,000 cap over RM500,000 [120]', () => {
  const v = { tx_home: 9000, tx_homeY: 2026 };
  assert.deepEqual([2025, 2026, 2028, 2029].map(y => T.homeInterest(v, y)), [0, 7000, 7000, 0]);
  assert.equal(T.homeInterest({ ...v, tx_homeHi: true }, 2027), 5000);
});
test('PCB reconciliation: refund or balance to pay [120]', () => {
  assert.equal(T.pcbBalance(10000, { pcbYtd: '' }, 1), null);
  assert.deepEqual(T.pcbBalance(10000, { pcbYtd: 9900, pcbMo: 900 }, 1), { paid: 10800, refund: 800, owe: 0 });
  assert.deepEqual(T.pcbBalance(10000, { pcbYtd: 8000, pcbMo: 500 }, 2), { paid: 9000, refund: 0, owe: 1000 });
});

test('private locum line: taxed, not a KWSP wage [121]', () => {
  const base = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, epf: 100000, kwV: 3 };
  const a = M.project(base, 'kwsp', 5.75, 2027 * 12 - 1).ledger[0], b = M.project({ ...base, ex: [{ name: 'Private locum', amt: 3000, sep: true, kwsp: false }] }, 'kwsp', 5.75, 2027 * 12 - 1).ledger[0];
  assert.equal(b.wage, a.wage); assert.equal(b.ee, a.ee); assert.equal(b.gross, a.gross);
  assert.equal(b.oncall - a.oncall, 3000); assert.equal(b.ocEx, a.ocEx, 'not exempt');
});

test('locum and FPP: taxed with gaji in the year entered, carried forward only if asked [125]', () => {
  const base = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, epf: 100000, kwV: 3 };
  const ys = v => T.byYear(M.project(v, 'kwsp', 5.75, 2027 * 12 - 1).ledger, v);
  const a = ys(base), b = ys({ ...base, inc_loc: 24000, inc_fpp: 6000, incY: 2027 }), c = ys({ ...base, inc_loc: 24000, inc_fpp: 6000, incY: 2027, inc_carry: true });
  const y = (r, yr) => r.find(z => z.year === yr);
  assert.equal(y(b, 2027).tax.income - y(a, 2027).tax.income, 30000);
  assert.ok(y(b, 2027).tax.payable > y(a, 2027).tax.payable);
  assert.equal(y(b, 2028).tax.payable, y(a, 2028).tax.payable, 'not carried forward');
  assert.equal(y(c, 2028).tax.income - y(a, 2028).tax.income, 30000, 'carried forward');
  assert.equal(T.otherIncome({ inc_loc: 5000 }, 2027).sum, 0, 'no year: ignored');
});
test('current year (December): locum added once, the same as the main calculator [125]', () => {
  const v = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, kwV: 3 };
  const P = M.payslip(v, 2026 * 12 + 11);
  const a = T.currentYear(v, P, 0, 2026), b = T.currentYear({ ...v, inc_loc: 12000, incY: 2026 }, P, 0, 2026);
  assert.equal(b.tax.income - a.tax.income, 12000);
  assert.equal(b.otherInc.loc, 12000);
});
test('first projected year counts KWSP already paid this year in the EPF relief (fix for v2.41)', () => {
  const v = { dob: '1995-01-01', start: '2020-01-01', grade: 'UD9', sal: 4000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, kwV: 3 };
  const y = T.byYear(M.project(v, 'kwsp', 5.75, 2027 * 12 + 5).ledger, v)[0];
  assert.ok(y.ee < 4000, 'the projected months alone stay under the cap');
  assert.equal(y.year, 2027); assert.ok(y.months < 12);
  assert.equal(y.tax.reliefs.epf, 4000, 'six months already paid plus the rest reach the RM4,000 cap');
});

test('claims are the one source: an estimate is kept and reported but not added once the year has claims [125]', () => {
  const v = { incY: 2026, inc_loc: 20000, inc_fpp: 3000, xcl: [{ k: 'loc', m: '2026-11', amt: 500, pay: [] }] };
  const o = T.otherIncome(v, 2026);
  assert.deepEqual([o.loc, o.src.loc, o.est.loc], [500, 'log', 20000], 'claims replace the locum estimate, which is still known');
  assert.deepEqual([o.fpp, o.src.fpp, o.est.fpp, o.sum], [3000, 'manual', 3000, 3500], 'FPP has no claims, so its estimate counts');
  const n = T.otherIncome({ ...v, xcl: [] }, 2026);
  assert.deepEqual([n.loc, n.src.loc], [20000, 'manual'], 'remove the claims and the estimate is used again');
});
test('claims log: FPP by year received; locum (business) by month worked; each kind on its own [125]', () => {
  const v = { incY: 2027, inc_loc: 50000, inc_carry: true, xcl: [
    { k: 'fpp', m: '2026-12', amt: 1200, pay: [{ rcv: 1200, d: '2027-02-28' }] },
    { k: 'fpp', m: '2027-11', amt: 4000, pay: [{ rcv: 4000, d: '2028-01-05' }] },
    { k: 'loc', m: '2027-03', amt: 3000, pay: [] }, { k: 'loc', m: '2027-05', amt: 2500, pay: [{ rcv: 2000, d: '2027-08-01' }], done: true }] };
  const y27 = T.otherIncome(v, 2027);
  assert.deepEqual([y27.loc, y27.fpp, y27.src.loc, y27.src.fpp], [5000, 1200, 'log', 'log'], 'locum earned in 2027: 3,000 claimed (unpaid) + 2,000 settled');
  assert.deepEqual([T.otherIncome(v, 2028).fpp, T.otherIncome(v, 2028).loc, T.otherIncome(v, 2028).src.loc], [4000, 50000, 'manual'], 'December work paid in January: FPP next year; locum total carried forward');
  const e = T.otherIncome({ ...v, locBasis: 'emp' }, 2027);
  assert.equal(e.loc, 2000, 'locum as employment income: only what was received in 2027');
  assert.equal(T.otherIncome({ xcl: [{ k: 'loc', rcv: 900, rcvD: '2027-04-01' }], locBasis: 'emp' }, 2027).loc, 900, 'old one-payment entries still read');
});
test('audit 7: manual locum and logged FPP in the same year are both counted [125]', () => {
  const o = T.otherIncome({ incY: 2027, inc_loc: 12000, xcl: [{ k: 'fpp', m: '2027-04', amt: 20000, pay: [{ rcv: 20000, d: '2027-05-01' }] }] }, 2027);
  assert.deepEqual([o.loc, o.fpp, o.sum], [12000, 20000, 32000]);
});
test('audit 8: one FPP claim paid in two instalments across two years [125]', () => {
  const v = { xcl: [{ k: 'fpp', m: '2026-11', amt: 20000, pay: [{ rcv: 10000, d: '2026-12-20' }, { rcv: 10000, d: '2027-01-25' }] }] };
  assert.deepEqual([T.otherIncome(v, 2026).fpp, T.otherIncome(v, 2027).fpp], [10000, 10000]);
});
test('audit 9: a locum payslip line is skipped when the claims log or totals cover locum [125]', () => {
  const base = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, kwV: 3,
    ex: [{ name: 'Private locum', amt: 1000, sep: true, kind: 'loc' }] };
  const y = r => T.byYear(M.project(r, 'kwsp', 5.75, 2027 * 12 - 1).ledger, r).find(z => z.year === 2027);
  const lineOnly = y(base), both = y({ ...base, incY: 2027, inc_loc: 12000 });
  assert.equal(both.tax.income, lineOnly.tax.income, '12,000 counted once, not twice');
  assert.equal(both.dupSkipped, 12000);
  assert.equal(M.exKind({ name: 'Elaun Bertugas Selepas Waktu Pejabat (locum)' }), '', 'KKM after-hours allowance is not private locum');
});
test('audit 10 and outstanding: full-year tax kept, incremental tax, part-paid claims still outstanding [125]', () => {
  const v = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, kwV: 3, incY: 2027, inc_loc: 20000 };
  const y = T.byYear(M.project(v, 'kwsp', 5.75, 2027 * 12 + 5).ledger, v)[0];
  assert.ok(y.months < 12 && y.tax.yearPayable > y.tax.payable, 'the year figure is the whole year');
  assert.ok(y.otherTax > 0 && y.otherTax < 20000 * 0.3);
  assert.deepEqual(T.claimStatus({ amt: 17035, pay: [{ rcv: 14670, d: '2026-12-01' }] }), { got: 14670, amt: 17035, out: 2365, adj: 0 });
  assert.deepEqual(T.claimStatus({ amt: 17035, pay: [{ rcv: 14670, d: '2026-12-01' }], done: true }), { got: 14670, amt: 17035, out: 0, adj: 2365 });
});
test('claims log reaches the tax for that year through the ledger [125]', () => {
  const base = { dob: '1985-01-01', start: '2012-01-01', grade: 'UD12', sal: 9000, tpg: '1', scheme: 'kwsp', status: 'MO', retAge: 60, c_oc: false, kwV: 3 };
  const y = r => T.byYear(M.project(r, 'kwsp', 5.75, 2027 * 12 - 1).ledger, r).find(z => z.year === 2027);
  assert.equal(y({ ...base, xcl: [{ k: 'fpp', rcv: 8000, rcvD: '2027-06-30' }] }).tax.income - y(base).tax.income, 8000);
});
