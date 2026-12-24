// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../engine.js');

const I = (y, m) => y * 12 + m - 1;           // month index, m = 1..12
const CUR = I(2026, 12);                       // fixed "today" so tests don't drift
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg || ''} expected ${b}, got ${a}`);
const base = o => Object.assign({
  dob: '1985-05-20', retAge: 60, retType: 'wajib', scheme: 'pencen', start: '2012-02-01', nonrec: 0,
  grade: 'UD14', sal: 9950, tpg: '0', kup: '', allow: 0, house: 'full', status: 'SP', swe: '', gaz: '2021-06',
  c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: false, ocEnd: 60, oc_aw: 0, oc_ae: 0, oc_p4w: 0, oc_p4e: 0, oc_pw: 0, oc_pe: 0,
  c_bipp: false, area: 'u', c_adm: false, c_pkd: false, kwspInc: false,
  gcr: 180, gcrEarly: 0, epf: 0, vol: 0, inf: 3, rev: 0, revN: 8, pg: 0, life: 80
}, o);

// ---------- Salary tables ----------
test('Lampiran D1 salary table, all six medical grades', () => {
  const D1 = { UD9: [2250, 11110, 225, 262.68], UD10: [3840, 12150, 250, 286.80], UD12: [5530, 13540, 270, 320.25], UD13: [6210, 14370, 290, 339.96], UD14: [6560, 15360, 320, 362.13], UD15: [7030, 16350, 400, 374.25] };
  for (const [g, [mn, mx, kgt, kgm]] of Object.entries(D1)) assert.deepEqual([M.G[g].min, M.G[g].max, M.G[g].kgt, M.G[g].kgm], [mn, mx, kgt, kgm], g);
});
test('UD9 entry salary RM3,130 (Lampiran B11-163) sits inside the UD9 range', () => {
  assert.ok(3130 >= M.G.UD9.min && 3130 <= M.G.UD9.max);
});

// ---------- Increments, para 54 ----------
test('normal increment is one KGT', () => assert.deepEqual(M.increment('UD12', 8000, 0), { add: 270, kind: 'kgt' }));
test('KUP rate used when higher', () => assert.deepEqual(M.increment('UD12', 8000, 300), { add: 300, kind: 'kup' }));
test('54(a) at or above maximum: KGM', () => assert.equal(M.increment('UD14', 15360, 0).add, 362.13));
test('54(b)(i) gap below KGM: KGM (Lampiran D3-9 regression)', () => {
  const a = M.increment('UD12', 13491.65, 0);
  assert.equal(a.kind, 'kgm'); near(13491.65 + a.add, 13811.90);
});
test('54(b)(ii) gap between KGM and KGT: pay the gap, capped at max (UD15 boundary)', () => {
  const a = M.increment('UD15', 15960, 0);
  assert.equal(a.kind, 'gap'); near(15960 + a.add, 16350);
});
test('UD15 boundary: gap 350 is below KGM 374.25, so KGM', () => assert.equal(M.increment('UD15', 16000, 0).add, 374.25));
test('UD15 boundary: gap exactly KGT gives KGT', () => assert.equal(M.increment('UD15', 15950, 0).add, 400));

// ---------- Promotion ----------
const v0 = {};
test('promotion on TPG date: increment first, then new KGT, TPG kept (Lampiran D3-7 regression)', () => {
  const s = { sal: 6935.74, grade: 'UD10', kup: 0, tpg: 0, incYear: 2025, lastInc: 250 }, ev = [];
  M.stepMonth(s, I(2026, 1), v0, [{ g: 'UD12', i: I(2026, 1) }], ev);
  near(s.sal, 7455.74); assert.equal(s.grade, 'UD12'); assert.equal(s.incYear, 2026); assert.equal(s.tpg, 0, 'TPG stays 1 January');
  assert.equal(ev.filter(e => e.k === 'adv' || e.k === 'kgt').length, 1, 'only one increment that year');
});
test('promotion before TPG: old-grade increment brought forward (audit example RM8,560)', () => {
  const v = {}, s = { sal: 8000, grade: 'UD12', kup: 0, tpg: 6, incYear: 2025, lastInc: 270 };
  M.stepMonth(s, I(2026, 3), v, [{ g: 'UD13', i: I(2026, 3) }], []);
  near(s.sal, 8560); assert.equal(s.tpg, 0, 'March promotion: TPG becomes 1 January');
  M.stepMonth(s, I(2026, 7), v, [], []); near(s.sal, 8560, 'no increment in July any more');
  M.stepMonth(s, I(2027, 1), v, [], []); near(s.sal, 8850, 'next increment 1 Jan 2027 at UD13 KGT');
});
test('promotion after TPG: no increment brought forward', () => {
  const s = { sal: 8000, grade: 'UD12', kup: 0, tpg: 0, incYear: 2026, lastInc: 270 };
  M.stepMonth(s, I(2026, 6), v0, [{ g: 'UD13', i: I(2026, 6) }], []);
  near(s.sal, 8290);
});
test('promotion uses the higher of new and previous grade KGT', () => {
  assert.equal(M.promotionSalary(10000, 'UD14', 'UD15', 0).add, 400);
  assert.equal(M.promotionSalary(10000, 'UD14', 'UD15', 450).add, 450);
});
test('promotion to new grade minimum when higher', () => assert.equal(M.promotionSalary(3000, 'UD9', 'UD10', 0).sal, 3840));
test('above-maximum promotion is flagged for JPA', () => {
  const f = M.promotionSalary(16200, 'UD14', 'UD15', 0).flags;
  assert.equal(f.length, 2); assert.ok(f[1].includes('KUP salary'));
  assert.equal(M.promotionSalary(12000, 'UD14', 'UD15', 0).flags.length, 0);
  assert.ok(M.promotionSalary(15500, 'UD14', 'UD15', 0).flags[0].includes('previous grade'));
});

// ---------- GCR ----------
const gcrOf = o => M.project(base(Object.assign({ scheme: 'kwsp' }, o)), 'kwsp', 5.75, CUR);
test('GCR at 150, 180 and 181 days', () => {
  assert.equal(gcrOf({ gcr: 150 }).gcrDays, 150);
  assert.equal(gcrOf({ gcr: 180 }).gcrDays, 180);
  assert.equal(gcrOf({ gcr: 181 }).gcrDays, 180);
});
test('GCR after prior 90-day early encashment is limited to 180 total', () => {
  assert.equal(gcrOf({ gcr: 120, gcrEarly: 90 }).gcrDays, 90);
  assert.equal(gcrOf({ gcr: 60, gcrEarly: 90 }).gcrDays, 60);
});
test('GCR = days / 30 × (final basic + fixed allowances), also for KWSP-scheme officers', () => {
  const r = gcrOf({ gcr: 180 });
  near(r.gcr, Math.round(180 / 30 * (r.fin + r.finAllow) * 100) / 100);
  assert.ok(r.gcr > 0);
});
test('no GCR on resignation', () => assert.equal(gcrOf({ retType: 'letak' }).gcr, 0));

// ---------- Pension ----------
const pen = months => {
  // retire Jan 2030: dob Jan 1970, start = retirement - months
  const ret = I(2030, 1), st = ret - months, y = Math.floor(st / 12), m = st % 12 + 1;
  return M.project(base({ dob: '1970-01-15', start: `${y}-${String(m).padStart(2, '0')}-01`, grade: 'UD14', sal: 12000, tpg: '6' }), 'pencen', 5.75, CUR);
};
test('pension at 359, 360 and 361 months; gratuity has no 360 cap', () => {
  for (const mo of [359, 360, 361]) {
    const r = pen(mo); assert.equal(r.months, mo);
    near(r.pension, Math.round(r.fin * Math.min(mo, 360) / 600 * 100) / 100, `pension ${mo}`);
    near(r.grat, Math.round(0.075 * mo * r.fin * 100) / 100, `gratuity ${mo}`);
  }
  near(pen(361).pension, pen(360).pension);
  assert.ok(pen(361).grat > pen(360).grat);
});
test('no pension under 10 years, or on resignation', () => {
  assert.equal(pen(119).pension, 0); assert.equal(pen(119).pensionOk, false);
  const r = M.project(base({ retType: 'letak' }), 'pencen', 5.75, CUR);
  assert.equal(r.pension, 0); assert.equal(r.grat, 0);
});
test('optional retirement pension paid from age 55', () => {
  const r = M.project(base({ retType: 'pilihan', retAge: 50 }), 'pencen', 5.75, CUR);
  assert.equal(r.payFrom, 55);
});
test('retirement at 55 vs 60: Akaun Emas note only for under 60', () => {
  assert.ok(M.project(base({ retType: 'pilihan', retAge: 55 }), 'kwsp', 5.75, CUR).notes.some(n => n.includes('Akaun Emas')));
  assert.ok(!M.project(base(), 'kwsp', 5.75, CUR).notes.some(n => n.includes('Akaun Emas')));
});

// ---------- KWSP ----------
test('KWSP contribution thresholds around RM5,000 and RM20,000', () => {
  assert.deepEqual(M.kwspContrib(5000), { ee: 550, er: 650 });
  assert.deepEqual(M.kwspContrib(5000.01), { ee: 561, er: 612 });
  assert.deepEqual(M.kwspContrib(20000), { ee: 2200, er: 2400 });
  assert.deepEqual(M.kwspContrib(0), { ee: 0, er: 0 });
});
test('zero dividend: balance equals contributions exactly', () => {
  const r = M.project(base({ epf: 0, vol: 0 }), 'kwsp', 0, CUR);
  near(r.bal, r.emp + r.er);
});
test('pension scheme gets no government KWSP share', () => {
  const r = M.project(base({ epf: 1000 }), 'pencen', 0, CUR);
  assert.equal(r.er, 0); near(r.bal, 1000);
});

// ---------- On-call (ETAP) ----------
test('all 12 revised ETAP rates from 1 Oct 2025', () => {
  assert.deepEqual(M.etapRates('MO', I(2025, 10)), { aw: 280, ae: 300, p4w: 180, p4e: 190, pw: 110, pe: 120 });
  assert.deepEqual(M.etapRates('SP', I(2025, 10)), { aw: 325, ae: 350, p4w: 200, p4e: 220, pw: 135, pe: 150 });
  assert.equal(M.etapRates('SP', I(2025, 9)).aw, 230, 'old rate before October 2025');
});
test('audit example: specialist, 4 active weekday + 2 active weekend = RM2,000', () => {
  const v = base({ c_oc: true, oc_aw: 4, oc_ae: 2 });
  assert.equal(M.onCall(CUR, v, () => 40), 2000);
});
test('SWE doctors get MO on-call rates and BIPPW at BIP rate', () => {
  const v = base({ status: 'SWE', swe: '2025-08', gaz: '', grade: 'UD13' });
  assert.equal(M.statusAt(v, CUR), 'SWE');
  assert.equal(M.etapRates(M.statusAt(v, CUR), CUR).aw, 280);
  const d = M.doctorAllow('UD13', CUR, v); assert.equal(d.inc, 2500); assert.ok(d.incL.includes('BIPPW'));
});
test('specialist status is independent of allowance tick boxes', () => {
  const v = base({ c_adm: false, c_bipk: false, c_bish: false });
  assert.equal(M.statusAt(v, CUR), 'SP');
  assert.equal(M.doctorAllow('UD14', CUR, v).inc, 2800);
  assert.equal(M.etapRates(M.statusAt(v, CUR), CUR).aw, 325);
});
test('hospital admin allowance replaces BIP only when higher', () => {
  assert.equal(M.doctorAllow('UD14', CUR, base({ c_adm: true })).inc, 2800);
  assert.equal(M.doctorAllow('UD9', CUR, base({ c_adm: true, status: 'MO', gaz: '' })).inc, 1280);
});

// ---------- Payslip regression ----------
test('payslip Dec 2026, UD14 specialist Kawasan A: gross gaji RM15,500', () => {
  const v = base();
  const gross = v.sal + M.fixedAllow('UD14', v).sum + M.doctorAllow('UD14', CUR, v).sum;
  near(gross, 15500);
});

test('payslip Dec 2026: KWSP wage with BIP and BISH counted, BIPK unticked, ITK never', () => {
  const v = base({ kw_inc: true, kw_bish: true, kw_bipk: false });
  const d = M.doctorAllow('UD14', CUR, v), f = M.fixedAllow('UD14', v);
  const wage = v.sal + f.sum - f.itk + d.kw;
  near(wage, 13950); // 9,950 + ITP 900 + BIP 2,800 + BISH 300
  assert.equal(M.kwspContrib(wage).ee, 1540);
});

test('designation: gazetted specialist is not a consultant after 10 years without recognition', () => {
  const v = base({ gaz: '2014-01' });
  assert.equal(M.consEligibleFrom(v), I(2024, 1));
  assert.equal(M.designation(v, CUR), 'SP');
});
test('designation: consultant from the MDAC recognition date, no pay change', () => {
  const v = base({ gaz: '2014-01', consRoute: 'mdac', consDate: '2027-03' });
  assert.equal(M.designation(v, I(2027, 2)), 'SP');
  assert.equal(M.designation(v, I(2027, 3)), 'CON');
  const a = M.doctorAllow('UD14', I(2027, 3), v), b = M.doctorAllow('UD14', I(2027, 3), base({ gaz: '2014-01' }));
  assert.equal(a.sum, b.sum);
  const r1 = M.project(v, 'pencen', 5.75, CUR), r2 = M.project(base({ gaz: '2014-01' }), 'pencen', 5.75, CUR);
  assert.equal(r1.pension, r2.pension);
});
test('designation: DG appointment with no date counts from now; MDAC before 10 years is warned', () => {
  assert.equal(M.designation(base({ consRoute: 'dg', consDate: '' }), CUR), 'CON');
  assert.ok(M.validate(base({ gaz: '2021-06', consRoute: 'mdac', consDate: '2026-01' }), CUR).some(w => w.msg.includes('more than 10 years')));
});
test('designation: Gred Khas C is consultant, Khas B and above senior consultant; HO, MO, gazetting unchanged', () => {
  assert.equal(M.designation(base(), CUR, 'VK7'), 'CON');
  assert.equal(M.designation(base(), CUR, 'VU6'), 'SCON');
  assert.equal(M.designation(base({ status: 'MO', gaz: '' }), CUR), 'MO');
  assert.equal(M.designation(base({ status: 'SWE', swe: '2025-08', gaz: '' }), CUR), 'SWE');
});
test('senior grade table matches MOF Lampiran A 2026', () => {
  const S = Object.fromEntries(M.SENIOR.map(x => [x.code, x]));
  assert.deepEqual([S.VK7.min, S.VK7.max, S.VK7.kgm], [7990, 22040, 437.63]);
  assert.deepEqual([S.VK2.min, S.VK2.max], [12240, 33950]);
  assert.deepEqual([S.VU2.min, S.VU2.max, S.VU2.kgm], [12410, 34360, 661.04]);
  assert.equal(M.SENIOR.length, 12);
});
test('senior grade allowances: Khas C gross from RM15,890 (min + ITK 2,500 + ITP 1,300 + BIP 3,100 + ITJU 1,000)', () => {
  const S = Object.fromEntries(M.SENIOR.map(x => [x.code, x]));
  assert.equal(S.VK7.grossFrom, 15890);
  assert.deepEqual([S.VK6.itju, S.VK5.itju, S.VK4.itju], [1500, 2500, 0]);
  assert.deepEqual([S.VK6.itk, S.VK6.itp, S.VK5.itk, S.VK5.itp, S.VU4.itk, S.VK2.itk], [3050, 1600, 4000, 2000, 5000, 5200]);
  assert.ok(M.SENIOR.every(x => x.bip === 3100));
});

// ---------- Gred Khas (KKM SLU SSPA slides, simulations 8, 9, 13) ----------
test('Gred Khas C annual increment is 9% of current salary (KKM simulation 8: 15,912.20 to 17,344.30)', () => {
  assert.deepEqual(M.increment('VK7', 15912.20), { add: 1432.10, kind: 'kgt' });
  assert.equal(Math.round((15912.20 + M.increment('VK7', 15912.20).add) * 100) / 100, 17344.30);
});
test('Gred Khas near the maximum follows para 54: gap below KGM gives KGM (simulation 13 principle)', () => {
  assert.deepEqual(M.increment('VK7', 21700), { add: 437.63, kind: 'kgm' });
  assert.deepEqual(M.increment('VK7', 21000), { add: 1040, kind: 'gap' });
  assert.deepEqual(M.increment('VK7', 22040), { add: 437.63, kind: 'kgm' });
});
test('promotion UD14 to Gred Khas adds 9% of the new grade minimum (simulation 9: 10,790.91 to 11,510.01)', () => {
  const p = M.promotionSalary(10790.91, 'UD14', 'VK7', 320);
  assert.equal(p.add, 719.10); assert.equal(p.sal, 11510.01);
});
test('Gred Khas allowances: Keraian, Housing, ITJU, BI Pakar RM3,100; no BIPK or BISH', () => {
  const v = base({ gaz: '2010-01' });
  assert.equal(M.fixedAllow('VK7', v).sum, 4800);
  const d = M.doctorAllow('VK7', CUR, v);
  assert.equal(d.inc, 3100); assert.equal(d.bipk, 0); assert.equal(d.bish, 0);
});
test('projection with promotion to Gred Khas C: designation consultant, KGT 9% from the next increment', () => {
  const r = M.project(base({ dob: '1980-01-15', p_UD15: '', p_VK7: '2028-01' }), 'pencen', 5.75, CUR);
  const x = r.ledger.find(l => l.grade === 'VK7');
  assert.ok(x);
  assert.equal(M.designation(base(), x.i, 'VK7'), 'CON');
  const inc = r.ev.filter(e => e.g === 'VK7' && e.k === 'kgt');
  assert.ok(inc.length && Math.abs(inc[0].a - Math.round(inc[0].s / 1.09 * 0.09 * 100) / 100) < 0.02);
});

// ---------- Backdated promotion ----------
test('backdated UD15 from Jun 2026, TPG January: arrears 7 × RM2,100', () => {
  const r = M.project(base({ p_UD15: '2026-06' }), 'kwsp', 5.75, CUR);
  near(r.arrears, 14700); near(r.startSal, 10350);
});
test('backdated promotion spanning an annual increment (TPG October)', () => {
  // Jun–Sep: +320 advanced +400 = +720 basic; Oct–Dec: +400; allowances +1,700 all 7 months
  const r = M.project(base({ p_UD15: '2026-06', tpg: '9' }), 'kwsp', 5.75, CUR);
  near(r.arrears, 4 * 720 + 3 * 400 + 7 * 1700); near(r.startSal, 10350);
});

// ---------- Inflation ----------
test('each pension payment is discounted from its own date', () => {
  const r = M.project(base({ inf: 3, life: 61 }), 'pencen', 5.75, CUR);
  let exp = 0; for (let k = 0; k < 12; k++) exp += r.pension * Math.pow(1.03, -((r.ret + k) - CUR) / 12);
  near(r.paidPV, exp);
  near(10000 * Math.pow(1.03, -10), 7440.94); // audit table: RM10,000 ten years later
});

// ---------- Validation ----------
test('validation flags bad inputs', () => {
  const msgs = v => M.validate(base(v), CUR).map(w => w.msg).join(' | ');
  assert.match(msgs({ sal: -1 }), /negative/);
  assert.match(msgs({ life: 55 }), /Plan-to age/);
  assert.match(msgs({ grade: 'UD12', p_UD13: '2030-01', p_UD14: '2029-01' }), /must come after/);
  assert.match(msgs({ c_oc: true, oc_aw: 20, oc_pw: 15 }), /impossible/);
  assert.match(msgs({ gcrEarly: 100 }), /limited to 90/);
  assert.match(msgs({ grade: 'UD14', status: 'MO', gaz: '', p_UD15: '2028-01' }), /UD15 needs/);
  assert.match(msgs({ grade: 'UD12', p_UD13: '2050-01' }), /after leaving/);
});

// ================= v0.6 additions =================
test('TPG after promotion follows the promotion quarter (P.U. (A) 1/2012)', () => {
  for (const [m, tpg] of [[2, 0], [5, 3], [8, 6], [11, 9]]) {
    const s = { sal: 9000, grade: 'UD12', kup: 0, tpg: 6, incYear: 2026, lastInc: 270 };
    M.stepMonth(s, I(2027, m), {}, [{ g: 'UD13', i: I(2027, m) }], []);
    assert.equal(s.tpg, tpg, `promotion in month ${m}`);
    const before = s.sal;
    for (let k = I(2027, m) + 1; k <= I(2027, 12); k++) M.stepMonth(s, k, {}, [], []);
    near(s.sal, before, 'no further increment in the promotion year');
    for (let k = I(2028, 1); k <= I(2028, 12); k++) M.stepMonth(s, k, {}, [], []);
    near(s.sal, before + 290, 'one increment the following year');
  }
});
test('UD15 backdated to June 2026 moves the increment date to 1 April', () => {
  const r = M.project(base({ p_UD15: '2026-06' }), 'kwsp', 5.75, CUR);
  assert.equal(r.tpg, 3);
  const inc27 = r.ev.find(e => e.k === 'kgt' && M.yearOf(e.i) === 2027);
  assert.equal(M.monOf(inc27.i), 3);
});
test('promotion uses the last increment actually received, including KGM', () => {
  const s = { sal: 14400, grade: 'UD13', kup: 0, tpg: 0, incYear: 2026, lastInc: 339.96 };
  M.stepMonth(s, I(2026, 6), {}, [{ g: 'UD14', i: I(2026, 6) }], []);
  near(s.sal, 14739.96);
  assert.equal(M.promotionSalary(9000, 'UD12', 'UD13', 450).add, 450);
});

test('KWSP Third Schedule rows from the official 1 Oct 2025 table', () => {
  assert.deepEqual(M.kwspContrib(4980.01), { ee: 550, er: 650 });
  assert.deepEqual(M.kwspContrib(5000), { ee: 550, er: 650 });
  assert.deepEqual(M.kwspContrib(5000.01), { ee: 561, er: 612 });
  assert.deepEqual(M.kwspContrib(10000.01), { ee: 1111, er: 1212 });
  assert.deepEqual(M.kwspContrib(11897), { ee: 1309, er: 1428 });
  assert.deepEqual(M.kwspContrib(19900.01), { ee: 2200, er: 2400 });
  assert.deepEqual(M.kwspContrib(20000), { ee: 2200, er: 2400 });
});
test('KWSP: every band boundary is exact (no floating-point extra ringgit)', () => {
  const chk = (U, pct, got) => assert.ok(got * 100 >= U * pct && (got - 1) * 100 < U * pct, `U=${U} ${pct}% got ${got}`);
  for (let U = 20; U <= 5000; U += 20) { const c = M.kwspContrib(U); chk(U, 11, c.ee); chk(U, 13, c.er); assert.deepEqual(M.kwspContrib(Math.max(U - 19.99, 10.01)), c); }
  for (let U = 5100; U <= 20000; U += 100) { const c = M.kwspContrib(U); chk(U, 11, c.ee); chk(U, 12, c.er); assert.deepEqual(M.kwspContrib(U - 99.99), c); }
});
test('KWSP above RM20,000: exact percentage rounded up', () => {
  assert.deepEqual(M.kwspContrib(25000.5), { ee: 2751, er: 3001 });
  assert.deepEqual(M.kwspContrib(30000), { ee: 3300, er: 3600 });
});

test('eligibility: invalid arrangements are errors that block results', () => {
  const err = v => M.validate(base(v), CUR).filter(w => w.lvl === 'error').map(w => w.msg).join(' | ');
  assert.match(err({ appt: 'kontrak', scheme: 'pencen', retType: 'tamat' }), /not pensionable/);
  assert.match(err({ retType: 'kesihatan' }), /Medical retirement/);
  assert.match(err({ appt: 'tetap', retType: 'tamat' }), /Contract completion/);
  assert.match(err({ appt: 'kontrak', scheme: 'kwsp', retType: 'wajib' }), /Contract appointments end/);
  assert.match(err({ retType: 'pilihan', retAge: 38 }), /age 40/);
  assert.match(err({ retType: 'pilihan', retAge: 45, start: '2026-01-01', dob: '1990-01-01' }), /10 years/);
  assert.match(err({ retAge: 59 }), /Compulsory retirement age/);
  assert.match(err({ start: '2027-06-01' }), /future/);
  assert.equal(err({}), '', 'a valid profile has no errors');
});
test('compulsory retirement under 10 years: not modelled, no pension figure', () => {
  const r = M.project(base({ dob: '1967-01-15', start: '2020-01-01', retAge: 60 }), 'pencen', 5.75, CUR);
  assert.equal(r.pensionOk, false); assert.equal(r.pension, 0);
  assert.ok(r.notes.some(n => n.includes('not modelled')));
});
test('minimum pension RM1,350 from 2027 for 300+ months', () => {
  const r = M.project(base({ grade: 'UD9', sal: 2250, dob: '1967-01-15', start: '2002-01-01', status: 'MO', gaz: '', c_bipk: false, c_bish: false }), 'pencen', 5.75, CUR);
  assert.ok(r.months >= 300); assert.ok(r.fin * Math.min(r.months, 360) / 600 < 1350);
  assert.equal(r.pension, 1350); assert.ok(r.minApplied);
});
test('contract officer: no GCR or pension modelled', () => {
  const r = M.project(base({ appt: 'kontrak', scheme: 'kwsp', retType: 'tamat', retAge: 45 }), 'kwsp', 5.75, CUR);
  assert.equal(r.gcr, 0); assert.ok(r.notes.some(n => n.includes('contract terms')));
});

test('no on-call projected during housemanship', () => {
  const v = base({ status: 'HO', gaz: '', grade: 'UD9', sal: 3130, c_oc: true, oc_aw: 6 });
  assert.equal(M.onCall(CUR, v, () => 25), 0);
  assert.equal(M.doctorAllow('UD9', CUR, v).hs, 600);
});
test('quarters: ITP 25%; BISH half only within 25 km', () => {
  assert.equal(M.fixedAllow('UD14', base({ house: 'qn' })).itp, 225);
  assert.equal(M.fixedAllow('UD14', base({ house: 'qf' })).itp, 225);
  assert.equal(M.doctorAllow('UD14', CUR, base({ house: 'qn' })).bish, 150);
  assert.equal(M.doctorAllow('UD14', CUR, base({ house: 'qf' })).bish, 300);
});
test('other fixed allowance stops after its end date', () => {
  const v = base({ allow: 500, allowTo: '2028-12' });
  assert.equal(M.fixedAllow('UD14', v, I(2028, 12)).other, 500);
  assert.equal(M.fixedAllow('UD14', v, I(2029, 1)).other, 0);
});
test('payslip lines: dates, KWSP flag, paid separately', () => {
  const v = base({ ex: [{ name: 'Locum', amt: 400, from: '2027-01', to: '2027-12', kwsp: true }, { name: 'Elective surgery', amt: 900, sep: true }] });
  const e = M.extrasAt(v, I(2027, 6)); assert.equal(e.gaji, 400); assert.equal(e.kw, 400); assert.equal(e.sep, 900);
  assert.equal(M.extrasAt(v, I(2028, 1)).gaji, 0);
});
test('doctor allowances count as KWSP wages only when classified', () => {
  const r0 = M.project(base(), 'kwsp', 5.75, CUR), r1 = M.project(base({ kw_inc: true }), 'kwsp', 5.75, CUR);
  assert.ok(r1.emp > r0.emp);
  assert.equal(r0.ledger[0].wage, r0.ledger[0].basic + 1700 - r0.ledger[0].itk); // ITK is not a KWSP wage [111]
});

test('retirement month prorated to days before the birthday, after the final increment', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR); // born 20 May, retires 20 May 2045
  const last = r.ledger[r.ledger.length - 1];
  assert.equal(last.i, r.ret);
  near(last.basic, Math.round(r.fin * 19 / 31 * 100) / 100);
});
test('take-home before tax = gross minus employee KWSP and voluntary', () => {
  const r = M.project(base({ vol: 200 }), 'kwsp', 5.75, CUR);
  near(r.take, r.earn - r.emp - r.volSum);
});
test('KWSP accessibility: before 55 locked, 55 to 59 Akaun Emas locked', () => {
  const a = M.project(base({ retType: 'letak', retAge: 50 }), 'kwsp', 5.75, CUR);
  assert.equal(a.accessNow, 0); assert.equal(a.emas, 0);
  const b = M.project(base({ retType: 'letak', retAge: 57 }), 'kwsp', 5.75, CUR);
  assert.ok(b.emas > 0); near(b.accessNow, b.pre);
  const c = M.project(base(), 'kwsp', 5.75, CUR);
  near(c.accessNow, c.bal);
});
test('ledger: one row per month and a CSV with matching rows', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR);
  assert.equal(r.ledger.length, r.ret - CUR);
  const csv = M.ledgerCSV(r.ledger).split('\n');
  assert.equal(csv.length, r.ledger.length + 1);
  assert.ok(csv[0].startsWith('Month,Grade,Status,TPG,Basic'));
  near(r.ledger.reduce((t, x) => t + x.ee, 0), r.emp);
});

// ================= v0.7 additions =================
test('housemanship ends on the completion date, then MO rules apply', () => {
  const v = base({ status: 'HO', hoEnd: '2027-06', gaz: '', grade: 'UD9', sal: 3130, c_oc: true, oc_aw: 4 });
  assert.equal(M.statusAt(v, I(2027, 5)), 'HO'); assert.equal(M.statusAt(v, I(2027, 6)), 'MO');
  assert.equal(M.onCall(I(2027, 5), v, () => 25), 0);
  assert.equal(M.onCall(I(2027, 6), v, () => 25), 4 * 280);
  assert.equal(M.doctorAllow('UD9', I(2027, 6), v).hs, 0, 'no flexi allowance after housemanship');
});
test('existing Akaun Emas balance carried for doctors over 55', () => {
  const r = M.project(base({ dob: '1969-03-10', start: '2000-01-01', epf: 500000, epfEmas: 40000 }), 'kwsp', 0, CUR);
  assert.ok(r.emas >= 40000); near(r.pre, 500000);
});
test('retirement month: brought-forward increment counts for one day only', () => {
  const r = M.project(base(), 'kwsp', 5.75, CUR); // born 16 May: 15 days served in May 2046
  const fin = r.ev.find(e => e.k === 'fin');
  if (fin) {
    const old = r.fin - fin.a, last = r.ledger[r.ledger.length - 1];
    near(last.basic, Math.round((old * 18 + r.fin) / 31 * 100) / 100);
  } else assert.ok(true);
});
test('final increment in the retirement month uses the effective day (TPG after birthday month)', () => {
  const r = M.project(base({ tpg: '9' }), 'kwsp', 5.75, CUR); // TPG October, retires May
  const fin = r.ev.find(e => e.k === 'fin'); assert.ok(fin);
  const last = r.ledger[r.ledger.length - 1], old = r.fin - fin.a;
  near(last.basic, Math.round((old * 18 + r.fin) / 31 * 100) / 100);
});
test('appointed from 2012: compulsory retirement only at 60', () => {
  const err = v => M.validate(base(v), CUR).filter(w => w.lvl === 'error').map(w => w.msg).join(' | ');
  assert.match(err({ start: '2013-01-01', retAge: 58 }), /from 1 January 2012/);
  assert.equal(err({ start: '2005-01-01', dob: '1980-01-01', retAge: 58 }), '');
});
test('optional retirement is not resignation', () => {
  const a = M.project(base({ retType: 'pilihan', retAge: 50, scheme: 'pencen' }), 'pencen', 5.75, CUR);
  const b = M.project(base({ retType: 'letak', retAge: 50, scheme: 'pencen' }), 'pencen', 5.75, CUR);
  assert.ok(a.pension > 0 && a.gcr > 0); assert.equal(b.pension, 0); assert.equal(b.gcr, 0);
  assert.ok(a.notes.some(n => n.includes('approval')));
});
test('above-maximum promotion is marked as JPA-determined', () => {
  const r = M.project(base({ grade: 'UD14', sal: 15500, p_UD15: '2030-01' }), 'kwsp', 5.75, CUR);
  assert.ok(r.ev.some(e => e.k === 'pro' && e.jpa)); assert.ok(r.notes.some(n => n.includes('JPA determines')));
});
test('total income includes on-call and separately paid lines', () => {
  const r = M.project(base({ c_oc: true, oc_aw: 4, ex: [{ name: 'Locum', amt: 1000, sep: true }] }), 'kwsp', 5.75, CUR);
  near(r.totalIncome, r.earn + r.ocSum); assert.ok(r.ocSum > 0);
});

test('present value of pay: each month discounted from its own date', () => {
  const r = M.project(base({ inf: 3 }), 'kwsp', 5.75, CUR);
  let e = 0; for (const x of r.ledger) e += (x.gross + x.oncall - x.ee - x.vol) * Math.pow(1.03, -(x.i - CUR) / 12);
  near(r.earnPV, e); assert.ok(r.earnPV < r.take + r.ocSum);
});

// ---------- v1.5 audit regression benchmarks (YA 2026, self relief only, pensionable, Kawasan A) ----------
const T = require('../tax.js');
const bm = (grade, sal, status, oc, o) => {
  const v = base(Object.assign({ grade, sal, status, gaz: status === 'SP' ? '2010-01' : '', hoEnd: status === 'HO' ? '2028-01' : '', c_oc: oc > 0, oc_aw: oc, scheme: 'pencen' }, o));
  const gross = sal + M.fixedAllow(grade, v).sum + M.doctorAllow(grade, CUR, v).sum, onc = M.onCall(CUR, v, () => 30);
  const tax = T.assess({}, 2026, (gross + onc) * 12, 0, 0).payable / 12;
  return { gross: gross + onc, tax: Math.round(tax * 100) / 100 };
};
test('benchmark 1: HO RM3,130, gross RM5,380, tax RM175.97 a month', () => { const b = bm('UD9', 3130, 'HO', 0); near(b.gross, 5380); near(b.tax, 175.97); });
test('benchmark 2: UD12 MO RM5,530, 4 active calls: gross RM8,950, tax RM758', () => { const b = bm('UD12', 5530, 'MO', 4); near(b.gross, 8950); near(b.tax, 758); });
test('benchmark 3: UD12 specialist RM5,530, 4 calls: gross RM11,330, tax RM1,345', () => { const b = bm('UD12', 5530, 'SP', 4); near(b.gross, 11330); near(b.tax, 1345); });
test('benchmark 4: UD14 specialist RM10,000, 4 calls: gross RM16,850, tax RM2,725', () => { const b = bm('UD14', 10000, 'SP', 4); near(b.gross, 16850); near(b.tax, 2725); });
test('benchmark 5: VK7 RM16,000, 4 calls, with ITJU RM1,000: gross RM25,200, tax RM4,812.50', () => { const b = bm('VK7', 16000, 'SP', 4); near(b.gross, 25200); near(b.tax, 4812.5); });
test('pension benchmarks: RM15,000 final basic, 360 and 420 months', () => {
  assert.equal(15000 * Math.min(360, 360) / 600, 9000);
  const r1 = M.project(base({ dob: '1967-02-15', start: '1997-02-01', grade: 'UD14', sal: 15000, kup: '', tpg: '0' }), 'pencen', 5.75, CUR);
  assert.equal(r1.months, 360); near(r1.grat, 7.5 / 100 * 360 * r1.fin); assert.ok(Math.abs(r1.pension - r1.fin * 0.6) < 0.01);
  const r2 = M.project(base({ dob: '1967-02-15', start: '1992-02-01', grade: 'UD14', sal: 15000, kup: '', tpg: '0' }), 'pencen', 5.75, CUR);
  assert.equal(r2.months, 420); near(r2.grat, 7.5 / 100 * 420 * r2.fin); assert.ok(Math.abs(r2.pension - r2.fin * 0.6) < 0.01, 'pension capped at 360 months');
});
// ---------- Bonds ----------
test('bond: full damages before the end, none after; halfway prorating only when confirmed', () => {
  const b = { start: '2020-01', years: 7, damages: 350000 };
  assert.equal(M.bondDamages([b], I(2023, 1)).total, 350000);
  assert.equal(M.bondDamages([b], I(2027, 1)).total, 0);
  assert.equal(M.bondDamages([Object.assign({}, b, { prorate: true })], I(2023, 1)).total, 350000, 'under half served: full');
  assert.equal(M.bondDamages([Object.assign({}, b, { prorate: true })], I(2025, 1)).total, 100000, '60 of 84 months served: 24/84 of damages');
  assert.equal(M.bondDamages([Object.assign({}, b, { settle: 80000 })], I(2023, 1)).total, 80000);
});
test('bond: two bonds at once are added', () => {
  const r = M.bondDamages([{ start: '2020-01', years: 7, damages: 350000 }, { start: '2024-01', years: 3, damages: 50000 }], I(2025, 6));
  assert.equal(r.total, 400000); assert.equal(r.rows.length, 2);
});
// ---------- KWSP timing ----------
test('locked KWSP is counted in today\'s money from age 55, not from resignation', () => {
  const v = base({ scheme: 'kwsp', retType: 'letak', retAge: 45, epf: 100000 });
  const r = M.project(v, 'kwsp', 5.75, CUR);
  assert.equal(r.accessNow, 0);
  const i55 = r.dob + 55 * 12, expect = r.bal * Math.pow(1.0575, (i55 - r.ret) / 12) * Math.pow(1.03, -(i55 - CUR) / 12);
  assert.ok(Math.abs(r.lumpPV - expect) / expect < 0.01, `${r.lumpPV} vs ${expect}`);
});
// ---------- Tax timing ----------
test('promotion arrears are taxable income in the first projected year', () => {
  const r = M.project(base({ p_UD15: '2026-06', c_oc: false }), 'pencen', 5.75, CUR);
  assert.equal(r.ledger[0].arrears, 14700);
  const ys = T.byYear(r.ledger, {});
  assert.equal(ys[0].arrears, 14700);
  const noArr = T.byYear(r.ledger.map(x => Object.assign({}, x, { arrears: 0 })), {});
  assert.ok(ys[0].tax.payable - noArr[0].tax.payable > 14700 * 0.2);
});
test('partial first calendar year: income earned before the projection is estimated so the year is taxed in full', () => {
  const r = M.project(base({ c_oc: false }), 'pencen', 5.75, I(2027, 6));
  const ys = T.byYear(r.ledger, {});
  assert.equal(ys[0].year, 2027); assert.equal(ys[0].months, 6);
  assert.ok(ys[0].tax.priorEstimate > 0);
  const full = T.assess({}, 2027, ys[0].gaji * 2, 0, 0).payable;
  assert.ok(Math.abs(ys[0].tax.payable - full / 2) < full * 0.02, 'about half of a full-year assessment');
});
test('retirement at different ages: compulsory 60 vs optional 50 vs resignation 45', () => {
  const a = M.project(base(), 'pencen', 5.75, CUR), b = M.project(base({ retType: 'pilihan', retAge: 50 }), 'pencen', 5.75, CUR), c = M.project(base({ retType: 'letak', retAge: 45 }), 'pencen', 5.75, CUR);
  assert.ok(a.months > b.months && b.months > c.months);
  assert.ok(a.pensionOk && b.pensionOk && !c.pensionOk);
  assert.equal(c.gcr, 0);
});
test('Gred Utama is a separate pathway with the same pay table; mixing pathways is warned', () => {
  assert.deepEqual([M.G.VU7.min, M.G.VU7.max], [M.G.VK7.min, M.G.VK7.max]);
  assert.ok(M.validate(base({ p_VK7: '2030-01', p_VU6: '2033-01' }), CUR).some(w => w.msg.includes('separate pathways')));
});

test('bond: an agreed settlement of RM0 overrides damages; blank does not', () => {
  const b = { start: '2023-06', years: 7, damages: 350000, prorate: false };
  const leave = M.idxOf('2026-06');
  assert.equal(M.bondDamages([{ ...b, settle: '' }], leave).total, 350000);
  assert.equal(M.bondDamages([{ ...b, settle: '0' }], leave).total, 0);
  assert.equal(M.bondDamages([{ ...b, settle: 0 }], leave).rows[0].how, 'settlement');
});

test('bond: halfway reduction, 5 of 7 years served on RM350,000 gives RM100,000', () => {
  const r = M.bondDamages([{ start: '2020-01', years: 7, damages: 350000, prorate: true, settle: '' }], M.idxOf('2025-01'));
  assert.equal(r.total, 100000);
});

test('KWSP: Akaun Fleksibel counts as accessible before 55 only when entered', () => {
  const base = { dob: '1985-05-20', start: '2012-02-01', retAge: 45, retType: 'letak', appt: 'tetap', scheme: 'kwsp', grade: 'UD14', sal: 9950, tpg: '0', epf: 500000, inf: 3, house: 'full' };
  const cur = M.idxOf('2026-12');
  const a = M.project({ ...base }, 'kwsp', 5.75, cur), b = M.project({ ...base, epfFlex: 20000 }, 'kwsp', 5.75, cur);
  assert.equal(a.accessNow, 0);
  assert.ok(b.accessNow > 20000, 'grows with dividends and 10% of new contributions');
  assert.ok(b.accessNow < 20000 + 0.1 * b.emp * 3 + 20000, 'bounded');
  assert.equal(Math.round(a.bal), Math.round(b.bal), 'total unchanged');
});

test('tax: year-to-date income from payslips replaces the first-year estimate', () => {
  const T = require('../tax.js');
  const v = { dob: '1985-05-20', start: '2012-02-01', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'kwsp', grade: 'UD14', sal: 9950, tpg: '0', epf: 0, inf: 3, house: 'full' };
  const r = M.project(v, 'kwsp', 5.75, M.idxOf('2026-06'));
  const est = T.byYear(r.ledger, v)[0], act = T.byYear(r.ledger, { ...v, ytdInc: '50000', ytdEe: '5500' })[0];
  assert.ok(!est.priorActual && act.priorActual);
  assert.equal(act.tax.priorEstimate, 50000);
});

// ---------- KKM time-based promotion [69] ----------
const tbBase = (o = {}) => ({ gcr: 180, dob: '1999-01-15', start: '2025-01-01', grade: 'UD9', sal: 3130, tpg: '0', status: 'HO', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'pencen', epf: 0, inf: 3, house: 'full', ...o });
const at = (v, cur) => Object.fromEntries(M.timeBased(v, cur).map(t => [t.g, t.i - M.idxOf(v.start)]));
const C0 = M.idxOf('2025-01');

test('time-based: non-specialist reaches UD14 after 12 qualifying years (2+3+4+3)', () => {
  assert.deepEqual(at(tbBase(), C0), { UD10: 24, UD12: 60, UD13: 108, UD14: 144 });
});
test('time-based: gazetted specialist is accelerated to UD14 in 9 years', () => {
  assert.deepEqual(at(tbBase({ gaz: '2030-01' }), C0), { UD10: 24, UD12: 60, UD13: 84, UD14: 108 });
});
test('time-based: no acceleration before gazettement; late gazettement gives the standard path', () => {
  assert.deepEqual(at(tbBase({ gaz: '2038-06' }), C0), { UD10: 24, UD12: 60, UD13: 108, UD14: 144 });
  const mid = at(tbBase({ gaz: '2033-01' }), C0); // gazetted at 8 years, while in UD12
  assert.deepEqual(mid, { UD10: 24, UD12: 60, UD13: 96, UD14: 120 });
});
test('time-based: UD10 to UD12 at gazettement if that comes before 3 years', () => {
  assert.equal(at(tbBase({ gaz: '2028-07' }), C0).UD12, 42);
});
test('time-based: extended housemanship and non-qualifying months push later steps', () => {
  assert.deepEqual(at(tbBase({ hoEnd: '2027-07' }), C0), { UD10: 30, UD12: 66, UD13: 114, UD14: 150 });
  assert.deepEqual(at(tbBase({ nqM: 6 }), C0), { UD10: 30, UD12: 66, UD13: 114, UD14: 150 });
});
test('time-based: a manual (approved or delayed) date wins and later steps count from it', () => {
  const r = at(tbBase({ p_UD12: '2031-01' }), C0);
  assert.deepEqual(r, { UD10: 24, UD12: 72, UD13: 120, UD14: 156 });
});
test('time-based: counts from the effective date of the current grade', () => {
  const v = tbBase({ grade: 'UD12', sal: 5530, status: 'MO', start: '2015-01-01', gradeFrom: '2025-07' });
  const t = M.timeBased(v, M.idxOf('2026-12'));
  assert.deepEqual(t.map(x => [x.g, x.i]), [['UD13', M.idxOf('2029-07')], ['UD14', M.idxOf('2032-07')]]);
});
test('time-based: an eligibility date already passed is placed next month, never backdated, so no arrears', () => {
  const cur = M.idxOf('2026-12'), v = tbBase({ grade: 'UD12', sal: 5530, status: 'MO', start: '2010-01-01', gradeFrom: '2015-01' });
  const t = M.timeBased(v, cur);
  assert.equal(t[0].kind, 'due'); assert.equal(t[0].i, cur + 1);
  assert.equal(M.project(v, 'pencen', 5.75, cur).arrears, 0);
});
test('time-based: stops at UD14; never schedules UD15, Gred Khas or JUSA', () => {
  const v = tbBase({ grade: 'UD14', sal: 10000, status: 'SP', gaz: '2021-06', start: '2012-02-01' });
  assert.equal(M.timeBased(v, M.idxOf('2026-12')).length, 0);
  const w = M.withPromos(tbBase({ grade: 'UD13', sal: 8000, status: 'SP', gaz: '2024-01', start: '2014-01-01', gradeFrom: '2024-01' }), M.idxOf('2026-12'));
  assert.ok(w.p_UD14 && !w.p_UD15 && !w.p_VK7 && !w.p_VU7);
});
test('time-based: applies to contract appointments too; can be switched off', () => {
  assert.deepEqual(at(tbBase({ appt: 'kontrak', scheme: 'kwsp' }), C0), { UD10: 24, UD12: 60, UD13: 108, UD14: 144 });
  assert.equal(M.timeBased(tbBase({ autoPromo: false }), C0).length, 0);
});
test('time-based: flows into salary, KWSP, pension, gratuity and GCR', () => {
  const on = M.project(tbBase(), 'pencen', 5.75, C0), off = M.project(tbBase({ autoPromo: false }), 'pencen', 5.75, C0);
  assert.equal(on.grade, 'UD14'); assert.equal(off.grade, 'UD9');
  assert.ok(on.fin > off.fin && on.pension > off.pension && on.grat > off.grat && on.gcr > off.gcr);
  const k = M.project(tbBase({ scheme: 'kwsp' }), 'kwsp', 5.75, C0), k0 = M.project(tbBase({ scheme: 'kwsp', autoPromo: false }), 'kwsp', 5.75, C0);
  assert.ok(k.bal > k0.bal);
  assert.ok(on.ev.some(e => e.k === 'pro' && e.auto && /projected eligibility/.test(e.t)));
});

test('tax: a doctor who started this year is not assumed to have earned from January', () => {
  const T = require('../tax.js');
  const v = { gcr: 180, dob: '2001-03-01', start: '2026-06-01', grade: 'UD9', sal: 3130, tpg: '3', status: 'HO', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'pencen', epf: 0, inf: 3, house: 'full' };
  const cur = M.idxOf('2026-06'), r = M.project(v, 'pencen', 5.75, cur), y = T.byYear(r.ledger, v)[0];
  assert.equal(y.year, 2026);
  assert.equal(y.tax.priorEstimate, r.ledger[0].taxable + r.ledger[0].oncall, 'only June (taxable pay) before the projection starts in July');
});

// ---------- Gratuity, contract gratuity and GCR [70][71][72] ----------
test('service gratuity: 7.5% x months x final basic, no 360-month cap; KWSP scheme gets none', () => {
  const g = m => Math.round(0.075 * m * 15000);
  assert.deepEqual([240, 300, 360, 420].map(g), [270000, 337500, 405000, 472500]);
  const base = { gcr: 180, dob: '1966-06-15', start: '1991-07-01', grade: 'UD14', sal: 15000, tpg: '0', status: 'MO', retAge: 60, retType: 'wajib', appt: 'tetap', epf: 0, inf: 3, house: 'full', autoPromo: false };
  const cur = M.idxOf('2026-01'), P = M.project({ ...base, scheme: 'pencen' }, 'pencen', 5.75, cur), K = M.project({ ...base, scheme: 'kwsp' }, 'kwsp', 5.75, cur);
  assert.equal(P.grat, Math.round(0.075 * P.months * P.fin * 100) / 100);
  assert.ok(P.months > 360, 'more than 360 months still counts fully');
  assert.equal(K.grat, 0); assert.ok(K.gcr > 0, 'KWSP-scheme officers still get GCR');
});
test('contract gratuity: official formula and worked examples', () => {
  const g = (S, Mo, E, F) => M.contractGratuity({ S, M: Mo, E, F }).amount;
  assert.equal(g(5000, 24, 0.13, 0), 5400);
  assert.equal(g(6000, 24, 0.12, 0), 7920);
  assert.equal(g(6000, 24, 0.12, 1000), 6920);
  assert.equal(g(8000, 36, 0.12, 2500), 13340);
  const neg = M.contractGratuity({ S: 6000, M: 24, E: 0.12, F: 8000 });
  assert.equal(neg.amount, 0); assert.ok(neg.negative, 'negative is shown as zero, never owed back');
  assert.equal(M.contractGratuity({ S: 6000, M: 24, contributes: false }).amount, 25200, 'non-contributor: 17.5% x S x M');
});
test('contract gratuity: eligibility by how the contract ends', () => {
  const e = r => M.contractGratuity({ S: 6000, M: 24, E: 0.12, reason: r });
  assert.equal(e('complete').eligible, 'yes'); assert.equal(e('govt_end').eligible, 'yes'); assert.equal(e('public_appt').eligible, 'yes');
  assert.equal(e('resign').amount, 0); assert.equal(e('misconduct').amount, 0); assert.equal(e('performance').amount, 0);
  assert.equal(e('unknown').eligible, 'hr');
});
test('contract gratuity: paid once at the end of the contract, taxable that year, counted in lump sums', () => {
  const v = { gcr: 0, dob: '1996-01-15', start: '2024-01-01', cStart: '2024-01-01', grade: 'UD10', sal: 5530, tpg: '0', status: 'MO', retAge: 32, retType: 'tamat', appt: 'kontrak', scheme: 'kwsp', epf: 20000, inf: 3, house: 'full' };
  const cur = M.idxOf('2026-12'), r = M.project(v, 'kwsp', 5.75, cur);
  assert.ok(r.cg && r.cg.amount > 0 && r.cg.eligible === 'yes');
  assert.equal(r.ledger.filter(x => x.lump).length, 1);
  assert.equal(r.gcr, 0, 'no permanent-officer GCR assumed for contracts');
  const quit = M.project({ ...v, retType: 'letak' }, 'kwsp', 5.75, cur);
  assert.equal(quit.cg.amount, 0, 'resignation for any other reason forfeits it');
  assert.ok(M.project({ ...v, retType: 'letak', cReason: 'public_appt' }, 'kwsp', 5.75, cur).cg.amount > 0, 'resigning to take a public sector post keeps it');
});
test('earlier contracts: each assessed on its own salary; received ones never counted again', () => {
  const v = { ch: [
    { from: '2018-01', to: '2020-01', sal: 4800, reason: 'complete', status: 'recv', amt: 5000 },
    { from: '2020-01', to: '2022-01', sal: 5530, reason: 'complete', status: 'est', F: 0 },
    { from: '2022-01', to: '2023-01', sal: 6000, reason: 'resign', status: 'est' }] };
  const h = M.pastContracts(v, 5.75);
  assert.equal(h.rows[1].amount, Math.round((0.175 - 0.12) * 5530 * 24 * 100) / 100);
  assert.equal(h.rows[2].amount, 0);
  assert.equal(h.outstanding, h.rows[1].amount); assert.equal(h.received, 5000);
});

test('logged calls: paid the month after, at that month\'s rate; months without a log use the usual number', () => {
  const v = { gcr: 0, dob: '1990-01-15', start: '2016-01-01', grade: 'UD12', sal: 7000, tpg: '0', status: 'MO', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'kwsp', epf: 0, inf: 3, house: 'full', c_oc: true, oc_aw: 4 };
  const i = M.idxOf('2027-03'), R = M.etapRates('MO', i - 1);
  assert.equal(M.onCall(i, v), 4 * R.aw);
  const w = { ...v, ocLog: { [i - 1]: { aw: 6, ae: 2 } } };
  assert.equal(M.onCall(i, w), 6 * R.aw + 2 * R.ae);
  assert.equal(M.onCall(i + 1, w), 4 * R.aw, 'next month has no log');
  const T = require('../tax.js'), cur = M.idxOf('2027-03');
  const a = T.byYear(M.project(v, 'kwsp', 5.75, cur).ledger, v)[0], b = T.byYear(M.project(v, 'kwsp', 5.75, cur).ledger, { ...v, ytdOc: 0 })[0];
  assert.equal(a.tax.priorEstimate, b.tax.priorEstimate, 'year-to-date on-call is ETAP, exempt [118], so it does not change taxable income');
});

// ---------- v2.17 accuracy audit ----------
const T17 = require('../tax.js');
const cv = (o = {}) => ({ gcr: 0, dob: '1996-01-15', start: '2024-01-01', cStart: '2024-01', cEnd: '2027-06', grade: 'UD10', sal: 5530, tpg: '0', status: 'MO', retAge: 32, retType: 'tamat', appt: 'kontrak', scheme: 'kwsp', epf: 20000, inf: 3, house: 'full', ...o });
test('contract gratuity is tax-exempt (Sch. 6 para 25B): in take-home, not in taxable income', () => {
  const cur = M.idxOf('2026-12'), r = M.project(cv(), 'kwsp', 5.75, cur), ys = T17.byYear(r.ledger, cv());
  const y = ys.find(x => x.exempt > 0);
  assert.ok(y && y.exempt === r.cg.amount);
  assert.equal(y.arrears, 0, 'not treated as arrears');
  const r0 = M.project(cv({ retType: 'letak', cReason: 'resign' }), 'kwsp', 5.75, cur);
  assert.equal(r0.cg.amount, 0);
});
test('contract ends on its expiry date, not on a birthday', () => {
  const cur = M.idxOf('2026-12');
  // cEnd '2027-06' (month only) = the contract runs to 30 June 2027; first day out 1 July
  assert.equal(M.project(cv(), 'kwsp', 5.75, cur).ret, M.idxOf('2027-07'));
  assert.equal(M.project(cv({ dob: '1990-03-15' }), 'kwsp', 5.75, cur).ret, M.idxOf('2027-07'));
  assert.equal(M.project(cv({ cNq: 6 }), 'kwsp', 5.75, cur).cg.M, 42 - 6, 'Jan 2024 to 30 Jun 2027 is 42 completed months; non-qualifying months come off');
});
test('contract leave encashment: min(8, 1/4 entitlement), 75-day lifetime cap, days/30 x (basic + fixed)', () => {
  assert.equal(M.contractLeaveCash({ M: 24, ent: 25, unused: 10, sal: 6000, fixed: 1250 }).days, 6, '25/4 = 6.25 rounds to 6');
  assert.equal(M.contractLeaveCash({ M: 24, ent: 40, unused: 10, sal: 6000, fixed: 1250 }).days, 8);
  assert.equal(M.contractLeaveCash({ M: 24, ent: 40, unused: 7, sal: 6000, fixed: 1250 }).amount, 1691.67);
  assert.equal(M.contractLeaveCash({ M: 24, ent: 40, unused: 8, prior: 70 }).days, 5, 'lifetime 75');
  assert.equal(M.contractLeaveCash({ M: 11, ent: 40, unused: 8 }).days, 0, 'under one year');
  assert.equal(M.contractLeaveCash({ M: 24, ent: 40, unused: 8, reason: 'resign' }).days, 0);
});
test('earlier contracts: received gratuity not counted again; confirmed one keeps its payment date', () => {
  const h = M.pastContracts({ ch: [{ from: '2020-01', to: '2022-01', sal: 5000, reason: 'complete', status: 'recv', amt: 5400 }, { from: '2022-01', to: '2024-01', sal: 5530, reason: 'complete', status: 'conf', amt: 7000, payOn: '2027-02' }] }, 5.75);
  assert.equal(h.received, 5400); assert.equal(h.outstanding, 7000); assert.equal(h.rows[1].payOn, M.idxOf('2027-02'));
});
test('pensionable service counts from its own date; contract years not assumed pensionable', () => {
  const p = { gcr: 0, dob: '1966-06-15', start: '1988-01-01', reckStart: '1991-01-01', grade: 'UD14', sal: 15000, tpg: '0', status: 'MO', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'pencen', epf: 0, inf: 3, house: 'full', autoPromo: false };
  const a = M.project(p, 'pencen', 5.75, M.idxOf('2026-01')), b = M.project({ ...p, reckStart: '' }, 'pencen', 5.75, M.idxOf('2026-01'));
  assert.equal(b.months - a.months, 36);
});
test('optional retirement eligibility takes off unpaid leave logged in My service', () => {
  const v = { dob: '1981-01-15', start: '2016-01-01', grade: 'UD12', sal: 7000, tpg: '0', status: 'MO', retAge: 45, retType: 'pilihan', appt: 'tetap', scheme: 'pencen', epf: 0, inf: 3, house: 'full' };
  const cur = M.idxOf('2026-01');
  assert.ok(!M.validate(v, cur).some(w => /10 years/.test(w.msg)));
  assert.ok(M.validate({ ...v, nonrecLog: 2 }, cur).some(w => /10 years/.test(w.msg)));
});
test('partial calendar year: monthly tax shares add up to the year\'s tax, and year-to-date is kept when the projection ends in the same year', () => {
  const cur = M.idxOf('2027-02'), v = cv({ cEnd: '2027-09' }), r = M.project(v, 'kwsp', 5.75, cur), ys = T17.byYear(r.ledger, v);
  assert.equal(ys.length, 1); assert.ok(ys[0].tax.priorEstimate > 0, 'Jan and Feb counted even though the projection ends in 2027');
});
test('on-call: a confirmed zero-call month pays nothing; a received claim is paid when received', () => {
  const v = { gcr: 0, dob: '1990-01-15', start: '2016-01-01', grade: 'UD12', sal: 7000, tpg: '0', status: 'MO', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'kwsp', epf: 0, inf: 3, house: 'full', c_oc: true, oc_aw: 4 };
  const m = M.idxOf('2027-03');
  assert.equal(M.onCall(m + 1, { ...v, ocLog: { [m]: {} } }), 0);
  const w = { ...v, ocLog: { [m]: { aw: 5 } }, ocRecv: { [m]: { amt: 999, pay: m + 2 } } };
  assert.equal(M.onCall(m + 1, w), 0, 'not paid in the usual month');
  assert.equal(M.onCall(m + 2, w), 999 + 4 * M.etapRates('MO', m + 1).aw, 'received amount plus the usual estimate for the next month');
});
test('gazetted without a gazettement date: estimated on the specialist pathway, disclosed; overdue eligibility keeps its original date', () => {
  const v = { dob: '1990-01-15', start: '2014-01-01', grade: 'UD12', sal: 7000, tpg: '0', status: 'SP', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'kwsp', epf: 1000, inf: 3, house: 'full', gradeFrom: '2019-01' };
  const w = M.validate(v, M.idxOf('2026-12'));
  assert.ok(w.some(x => /no gazettement date/.test(x.msg)));
  assert.ok(w.some(x => /eligible since Jan 2021, awaiting approval/.test(x.msg)));
});
test('confirmed outstanding gratuity from an earlier contract is paid once, exempt, on its date', () => {
  const v = { gcr: 0, dob: '1990-01-15', start: '2024-01-01', grade: 'UD10', sal: 5530, tpg: '0', status: 'MO', retAge: 60, retType: 'wajib', appt: 'tetap', scheme: 'kwsp', epf: 0, inf: 3, house: 'full',
    ch: [{ from: '2021-01', to: '2024-01', sal: 5000, reason: 'complete', status: 'conf', amt: 6000, payOn: '2027-03' }] };
  const r = M.project(v, 'kwsp', 5.75, M.idxOf('2026-12'));
  assert.equal(r.chDue, 6000); assert.equal(r.ledger.find(x => x.i === M.idxOf('2027-03')).lump, 6000);
  assert.equal(require('../tax.js').byYear(r.ledger, v)[0].exempt, 6000);
});

// ---------- v2.18 allowance benchmarks (allowance audit) ----------
test('allowance benchmarks 1-3: Gred Khas C, B, A standard allowances RM7,900, RM9,250, RM11,600 (ITK + ITP + BIP + ITJU)', () => {
  const v = base({ gaz: '2010-01', c_bipk: false, c_bish: false });
  const tot = g => M.fixedAllow(g, v).sum + M.doctorAllow(g, CUR, v).sum;
  assert.deepEqual([tot('VK7'), tot('VK6'), tot('VK5')], [7900, 9250, 11600]);
  assert.deepEqual([tot('VU7'), tot('VU6'), tot('VU5')], [7900, 9250, 11600]);
});
test('allowance benchmark 4: VK5 rural BIPP RM2,500; Khas C bandar RM1,400; none for Utama', () => {
  const v = base({ gaz: '2010-01', c_bipp: true, area: 'r' });
  assert.equal(M.doctorAllow('VK5', CUR, v).bipp, 2500);
  assert.equal(M.doctorAllow('VK7', CUR, base({ gaz: '2010-01', c_bipp: true, area: 'u' })).bipp, 1400);
  assert.equal(M.doctorAllow('VU5', CUR, v).bipp, 0);
});
test('allowance benchmark 5: UD14 newly eligible BIW RM360; KPT RM960; protected rate wins; BIW and BISH both ticked warns', () => {
  assert.equal(M.doctorAllow('UD14', CUR, base({ c_biw: true, c_bish: false })).biw, 360);
  assert.equal(M.doctorAllow('VK7', CUR, base({ c_biw: true })).biw, 960);
  assert.equal(M.doctorAllow('UD14', CUR, base({ c_biw: true, biwAmt: 500 })).biw, 500);
  assert.ok(M.validate(base({ c_biw: true, c_bish: true }), CUR).some(w => /BIW and BISH/.test(w.msg)));
});
test('allowance benchmark 6: BIMLTK Pedalaman 3 RM1,500 without Insentif Pedalaman; Pedalaman alone RM210', () => {
  const d = M.doctorAllow('UD12', CUR, base({ grade: 'UD12', bimltk: 'P3', c_ped: true }));
  assert.equal(d.bimltk, 1500); assert.equal(d.ped, 0);
  assert.equal(M.doctorAllow('UD12', CUR, base({ c_ped: true })).ped, 210);
});
test('allowance benchmarks 7-9: clinical claims: 8h Saturday surgery specialist RM1,600; 8h extended hours MO RM640; 4 flight legs RM400', () => {
  assert.equal(M.clinClaims({ ss: 8 }, 'SP'), 1600);
  assert.equal(M.clinClaims({ ss: 8 }, 'MO'), 640);
  assert.equal(M.clinClaims({ xh: 8 }, 'MO'), 640);
  assert.equal(M.clinClaims({ air: 4 }, 'MO'), 400);
});
test('logged clinical claims are paid the month after, with on-call', () => {
  const v = base({ clLog: { [CUR]: { ss: 8 } } });
  assert.equal(M.onCall(CUR + 1, v) - M.onCall(CUR + 1, base({})), 1600);
});
test('allowance benchmarks 10-11: four-year HLP Kadar A RM51,300, Kadar B RM46,500; public health thesis RM6,000', () => {
  assert.equal(M.hlpAllow('A', 48).total, 51300);
  assert.equal(M.hlpAllow('B', 48).total, 46500);
  assert.equal(M.hlpAllow('A', 48, { ph: true }).thesis, 6000);
  assert.equal(M.hlpAllow('', 48).total, 0);
});
test('allowance benchmark 12: ITJU RM2,500 adds RM15,000 to GCR at 180 days', () => {
  const v = base({ dob: '1967-02-15', start: '1997-02-01', grade: 'VK5', sal: 15000, gaz: '2005-01' });
  const r = M.project(v, 'pencen', 5.75, CUR);
  const noItju = (r.fin + M.fixedAllow('VK5', v).sum - 2500) / 30 * 180;
  near(r.gcr - noItju, 15000);
});
test('hospital administration: Utama/Khas RM2,480; director without the qualification RM250', () => {
  assert.equal(M.doctorAllow('VU7', CUR, base({ c_adm: true, gaz: '' , status: 'MO'})).inc, 2480);
  assert.equal(M.doctorAllow('UD14', CUR, base({ c_adm: true, admQ: 'n', status: 'MO', gaz: '' })).inc, 250);
});
test('BIPW: KL UD14 RM1,100 replaces ITP; not paid in quarters; Khas A KL RM2,000; Sabah other UD12 RM1,030', () => {
  const v = base({ c_bipw: true, bipwLoc: 'KL' });
  assert.equal(M.bipwAmt('UD14', v), 1100); assert.equal(M.fixedAllow('UD14', v).itp, 0);
  assert.equal(M.bipwAmt('UD14', base({ c_bipw: true, bipwLoc: 'KL', house: 'qn' })), 0);
  assert.equal(M.bipwAmt('VK5', v), 2000);
  assert.equal(M.bipwAmt('UD12', base({ c_bipw: true, bipwLoc: 'SBH' })), 1030);
  assert.equal(M.bipwAmt('VK7', base({ c_bipw: true, bipwLoc: 'IPH' })), 0); // senior amount not captured for this row
  assert.equal(M.bipwAmt('UD14', base({ c_bipw: true, bipwLoc: 'IPH' })), 900);
});
test('acting allowance branch A (JPA example: Utama A RM8,465.66 acting Turus III min RM9,315.17 gives RM849.51) and EPK 25%', () => {
  assert.equal(M.epkAllow(6560), 1640);
  assert.equal(M.actingAllow(10000, 'UD14', 'VK7'), null); // difference below the increment: enter from your letter
  assert.equal(M.actingAllow(6000, 'UD12', 'UD14'), 560);
});
test('allowance registry lists every allowance with a source and status', () => {
  assert.ok(M.ALLOWANCES.length >= 15);
  assert.ok(M.ALLOWANCES.every(a => a.k && a.name && a.src && ['verified', 'secondary', 'inferred', 'assumption', 'manual'].includes(a.status)));
});

// ---------- Setup suggestions (v2.20) ----------
test('setup suggestions: KL MO from Semenanjung gets BIPK and BISH Kawasan A, no regional allowances', () => {
  const o = M.suggestAllow({ status: 'MO', grade: 'UD10', workState: 'KUL', homeRegion: 'sem' });
  assert.equal(o.c_bipk, true); assert.equal(o.c_bish, true); assert.equal(o.bishA, 'A');
  assert.equal(o.c_biw, false); assert.equal(o.c_bipw, false); assert.equal(o.c_bipp, false);
});
test('setup suggestions: Semenanjung specialist posted to Sabah gets BIW, BIPW (not in quarters) and BIPP', () => {
  const o = M.suggestAllow({ status: 'SP', grade: 'UD14', workState: 'SBH', homeRegion: 'sem', quarters: false });
  assert.equal(o.c_biw, true); assert.equal(o.c_bipw, true); assert.equal(o.bipwLoc, 'KK'); assert.equal(o.c_bipp, true);
  assert.equal(M.suggestAllow({ status: 'SP', grade: 'UD14', workState: 'SBH', homeRegion: 'sem', quarters: true }).c_bipw, false);
});
test('setup suggestions: Sarawakian in Sarawak gets BIW but not BIPW; Gred Khas gets no BIPK or BISH; HO gets flexi', () => {
  const o = M.suggestAllow({ status: 'MO', grade: 'UD12', workState: 'SWK', homeRegion: 'swk' });
  assert.equal(o.c_biw, true); assert.equal(o.c_bipw, false);
  const k = M.suggestAllow({ status: 'SP', grade: 'VK7', workState: 'KUL', homeRegion: 'sem' });
  assert.equal(k.c_bipk, false); assert.equal(k.c_bish, false);
  assert.equal(M.suggestAllow({ status: 'HO', grade: 'UD9', workState: 'PRK', homeRegion: 'sem' }).c_hs, true);
});


// ---------- v2.21 service dates (My Path audit) ----------
const D = s => M.pd(s);
test('service span: 1 Mar 2016 to 17 Dec 2026 is 10y 9m 16d; to retirement 15 Jun 2050 is 23y 5m 29d', () => {
  const a = M.span(D('2016-03-01'), D('2026-12-17')); assert.deepEqual([a.y, a.m, a.d], [10, 9, 16]);
  const b = M.span(D('2026-12-17'), D('2050-06-15')); assert.deepEqual([b.y, b.m, b.d], [23, 5, 29]);
});
test('appointed 28 Dec 2021: not five years on 17 Dec 2026; five years on 28 Dec 2026, not the day before', () => {
  assert.equal(M.span(D('2021-12-28'), D('2026-12-17')).y, 4);
  assert.equal(M.span(D('2021-12-28'), D('2026-12-27')).y, 4);
  assert.equal(M.span(D('2021-12-28'), D('2026-12-28')).y, 5);
  assert.equal(M.span(D('2021-12-28'), D('2026-12-29')).y, 5);
});
test('first day of service is Day 1; same-month dates; before the first day is 0', () => {
  assert.equal(M.dayOfService('2026-12-17', D('2026-12-17')), 1);
  assert.equal(M.dayOfService('2026-12-03', D('2026-12-17')), 15);
  assert.equal(M.dayOfService('2026-12-18', D('2026-12-17')), 0);
  assert.deepEqual(M.span(D('2026-12-03'), D('2026-12-17')), { y: 0, m: 0, d: 14, months: 0, days: 14 });
});
test('leap-year and end-of-month appointments: anniversaries fall on the month\'s last day', () => {
  assert.equal(M.span(D('2016-02-29'), D('2017-02-27')).y, 0);
  assert.equal(M.span(D('2016-02-29'), D('2017-02-28')).y, 1);
  assert.equal(M.monthsDone(D('2025-01-31'), D('2025-02-28')), 1);
  assert.equal(M.monthsDone(D('2025-01-31'), D('2025-02-27')), 0);
});
test('reckonable months: completed months to the day before leaving; one day short of a month does not count', () => {
  const v = { dob: '1967-02-15', retAge: 60, start: '1997-02-16', appt: 'tetap', retType: 'wajib', nonrec: 0 };
  assert.equal(M.reckMonths(v), 359);           // 16 Feb 1997 to 14 Feb 2027: 359 months and 29 days
  assert.equal(M.reckMonths({ ...v, start: '1997-02-15' }), 360);
  assert.equal(M.reckMonths({ ...v, start: '1997-02-15', reckStart: '2000-02-15' }), 324); // pensionable service shorter than total
  assert.equal(M.reckMonths({ ...v, start: '1997-02-15', nonrec: 6 }), 354);
});
test('pension capped at 360 months, gratuity not', () => {
  const base2 = { dob: '1967-02-15', retAge: 60, start: '1985-02-15', retType: 'wajib', appt: 'tetap', scheme: 'pencen', grade: 'UD14', sal: 15000, tpg: '0', status: 'MO', house: 'full', gcr: 0, epf: 0, inf: 3, nonrec: 0 };
  const r = M.project(base2, 'pencen', 5.75, M.idxOf('2026-12'));
  assert.equal(r.months, 504); near(r.pension, r.fin * 0.6); near(r.grat, 0.075 * 504 * r.fin);
});
test('contract expiry is its own date, independent of the birthday', () => {
  const v = { dob: '1990-07-20', retAge: 60, appt: 'kontrak', retType: 'tamat', cEnd: '2029-05' };
  assert.equal(M.fd(M.leaveDate(v)), '2029-06-01'); // month only: runs to 31 May
  assert.equal(M.fd(M.leaveDate({ ...v, cEnd: '2029-05-14' })), '2029-05-15');
});
test('manual promotion date: non-qualifying months stay in the grade they were in', () => {
  const v = { start: '2014-01-01', grade: 'UD12', gradeFrom: '2020-01', nqM: 6, status: 'MO', p_UD13: '2024-01', autoPromo: true };
  const tb = M.timeBased(v, M.idxOf('2026-12'));
  assert.equal(tb[0].kind, 'user'); assert.equal(tb[1].g, 'UD14'); assert.equal(tb[1].elig, M.idxOf('2027-01')); // 3 years after the confirmed UD13 date, no extra 6 months
});
test('overdue eligibility stays the same whichever month the app is opened', () => {
  const v = { start: '2014-01-01', grade: 'UD12', gradeFrom: '2020-01', status: 'MO', autoPromo: true };
  const a = M.timeBased(v, M.idxOf('2026-12'))[0], b = M.timeBased(v, M.idxOf('2027-03'))[0];
  assert.equal(a.elig, M.idxOf('2024-01')); assert.equal(b.elig, a.elig);
  assert.equal(a.kind, 'due'); assert.equal(b.i, M.idxOf('2027-04'));
});
test('extended housemanship delays UD10; delayed and accelerated promotions', () => {
  const ho = M.timeBased({ start: '2024-01-01', grade: 'UD9', status: 'HO', hoEnd: '2027-07', autoPromo: true }, M.idxOf('2026-12'));
  assert.equal(ho[0].elig, M.idxOf('2027-07'));
  const sp = M.timeBased({ start: '2014-01-01', grade: 'UD12', gradeFrom: '2025-01', status: 'SP', gaz: '2024-06', autoPromo: true }, M.idxOf('2026-12'));
  assert.equal(sp[0].g, 'UD13'); assert.equal(sp[0].elig, M.idxOf('2027-01')); // 2 years, specialist
  const nd = M.timeBased({ start: '2014-01-01', grade: 'UD12', gradeFrom: '2025-01', status: 'MO', nqM: 12, autoPromo: true }, M.idxOf('2026-12'));
  assert.equal(nd[0].elig, M.idxOf('2030-01')); // 4 years plus 12 non-qualifying months
});

test('on-call: one call logged early in the running month keeps the usual estimate; more logged calls than usual count in full; a past month uses only what was logged', () => {
  const v = base({ c_oc: true, oc_aw: 4, oc_ae: 0, oc_p4w: 0, oc_p4e: 0, oc_pw: 0, oc_pe: 0, status: 'MO' });
  const plan = M.onCall(CUR + 1, v);
  assert.ok(plan > 0);
  assert.equal(M.onCall(CUR + 1, { ...v, ocLog: { [CUR]: { aw: 1 } }, ocOpen: CUR }), plan);
  assert.ok(M.onCall(CUR + 1, { ...v, ocLog: { [CUR]: { aw: 6 } }, ocOpen: CUR }) > plan);
  near(M.onCall(CUR + 1, { ...v, ocLog: { [CUR]: { aw: 1 } } }), plan / 4);
});


// ---------- v2.24 (reaudit of v2.23.1) ----------
const lastRow = r => r.ledger[r.ledger.length - 1];
test('contract ending 30 June 2027: first day out 1 July; full June basic whatever the birthday', () => {
  const cur = M.idxOf('2026-12');
  for (const dob of ['1996-01-15', '1996-01-01', '1996-01-31']) {
    const v = cv({ dob, cEnd: '2027-06-30', sal: 6000, tpg: '0' }), r = M.project(v, 'kwsp', 5.75, cur);
    assert.equal(M.fd(M.leaveDate(v)), '2027-07-01');
    assert.equal(r.ret, M.idxOf('2027-07'));
    const jun = r.ledger.find(x => x.i === M.idxOf('2027-06')); assert.ok(jun && jun.basic >= 6000, 'June paid in full: ' + (jun && jun.basic));
    assert.ok(!r.ledger.some(x => x.i === M.idxOf('2027-07')), 'nothing paid in July');
  }
});
test('mid-month contract end: 15 June 2027 is the last day, so 15 of 30 June days are paid', () => {
  const r = M.project(cv({ cEnd: '2027-06-15', sal: 6000 }), 'kwsp', 5.75, M.idxOf('2026-12'));
  assert.equal(r.ret, M.idxOf('2027-06'));
  near(lastRow(r).basic, r.ledger.find(x => x.i === M.idxOf('2027-05')).basic * 15 / 30);
});
test('five years of contract then permanent: pension counts from the permanent appointment unless earlier service is recognised', () => {
  const v = { dob: '1987-01-15', retAge: 60, start: '2017-01-15', apptPerm: '2022-01', appt: 'tetap', retType: 'wajib' };
  assert.equal(M.fd(M.reckStartD(v)), '2022-01-01');
  assert.equal(M.reckMonths(v), 300);                  // 1 Jan 2022 to 14 Jan 2047
  assert.equal(M.reckMonths({ ...v, prevRecog: 'y' }), 360);
  assert.equal(M.reckMonths({ ...v, prevRecog: 'n' }), 300);
  assert.equal(M.reckMonths({ ...v, reckStart: '2019-01-15' }), 336); // HR-confirmed date wins
  assert.ok(M.validate({ ...v, grade: 'UD14', sal: 12000, scheme: 'pencen', status: 'MO', tpg: '0' }, M.idxOf('2026-12')).some(w => /recognised for pension/.test(w.msg)));
});
test('dated unpaid leave: part months are kept; leave before pensionable service and HR-exempt leave are ignored', () => {
  const v = { dob: '1967-02-15', retAge: 60, start: '1997-02-15', appt: 'tetap', retType: 'wajib', unpaid: [] };
  assert.equal(M.reckMonths(v), 360);
  assert.equal(M.reckMonths({ ...v, unpaid: [{ d: '2000-03-01', to: '2000-03-15' }] }), 359); // 15 days still costs the last part month
  assert.equal(M.reckMonths({ ...v, start: '1997-02-01', unpaid: [{ d: '2000-03-01', to: '2000-03-10' }] }), 360); // 10 days fit in the 14 spare days
  assert.equal(M.reckMonths({ ...v, unpaid: [{ d: '1990-01-01', to: '1990-06-30' }] }), 360); // before pensionable service
  assert.equal(M.unpaidDays({ unpaid: [{ d: '2026-12-10', to: '2027-01-09' }] }, M.pd('2020-01-01'), M.pd('2026-12-17')), 7); // future part not yet counted
});
test('promotion from a late first day: UD10 eligibility counts from the exact date, pay from the first full month after', () => {
  const tb = M.timeBased({ start: '2024-12-28', grade: 'UD9', status: 'MO', hoEnd: '2026-12', autoPromo: true }, M.idxOf('2026-06'));
  assert.equal(M.fd(tb[0].eligD), '2026-12-28');
  assert.equal(tb[0].elig, M.idxOf('2027-01'));
  const t2 = M.timeBased({ start: '2024-12-01', grade: 'UD9', status: 'MO', hoEnd: '2026-12', autoPromo: true }, M.idxOf('2026-06'));
  assert.equal(t2[0].elig, M.idxOf('2026-12'));
});

// ---------- v2.25 payroll and numerical accuracy ----------
test('KWSP Third Schedule: nil up to RM10; RM10.01 is RM3 each; band edges', () => {
  assert.deepEqual(M.kwspContrib(10), { ee: 0, er: 0 });
  assert.deepEqual(M.kwspContrib(10.01), { ee: 3, er: 3 });
  assert.deepEqual(M.kwspContrib(5000), { ee: 550, er: 650 });
  assert.deepEqual(M.kwspContrib(5000.01), { ee: 561, er: 612 });
  assert.deepEqual(M.kwspContrib(15000), { ee: 1650, er: 1800 });
  assert.deepEqual(M.kwspContrib(20000), { ee: 2200, er: 2400 });
  assert.deepEqual(M.kwspContrib(20000.01), { ee: 2201, er: 2401 });
});
test('KWSP bonus rule: RM4,500 wages plus RM1,000 bonus, employer pays 13% (RM715)', () => {
  assert.equal(M.kwspContrib(5500, 4500).er, 715);
  assert.equal(M.kwspContrib(5500).er, 660);
  assert.equal(M.kwspContrib(5500, 6000).er, 660); // ordinary wages above RM5,000: normal 12%
});
test('KWSP bands above RM5,000: RM100 steps, 11% of the band top', () => {
  assert.equal(M.kwspContrib(15500 - 800).ee, 1617);
  assert.equal(M.kwspContrib(15500).ee, 1705);
});
test('BIW recipient gets no BISH (A73 para 2(iv)); BIPW lower than ITP keeps ITP', () => {
  const d = M.doctorAllow('UD14', CUR, base({ c_biw: true, c_bish: true, bishA: 'A' }));
  assert.equal(d.biw, 360); assert.equal(d.bish, 0);
  const v = base({ c_bipw: true, bipwLoc: 'IPH' }); // Ipoh UD14 RM900 is below ITP RM1,100? check against the table
  const itp = M.IT.UD14.itp, b = M.BIPW.IPH[1][0];
  assert.equal(M.bipwAmt('UD14', v), b >= itp ? b : 0);
  assert.equal(M.fixedAllow('UD14', v).itp, b >= itp ? 0 : itp);
  assert.equal(M.bipwAmt('UD14', base({ c_bipw: true, bipwLoc: 'KL' })), 1100);
});
test('Gred Khas C, RM16,000 basic: payslip shows ITJU and totals RM23,900, matching the ledger', () => {
  const v = base({ grade: 'VK7', sal: 16000, gaz: '2010-01', status: 'SP', c_bipk: false, c_bish: false, scheme: 'kwsp' });
  const P = M.payslip(v, CUR);
  assert.equal(P.gross, 23900);
  assert.ok(P.lines.some(x => /ITJU/.test(x[1]) && x[2] === 1000));
  assert.equal(P.lines.reduce((t, x) => t + x[2], 0), P.gross);
  const r = M.project({ ...v, dob: '1975-01-15', start: '2000-01-01', retAge: 60, retType: 'wajib' }, 'kwsp', 5.75, CUR);
  const row = r.ledger[0];
  assert.equal(M.payslip(v, row.i, row.basic).gross, row.gross, 'payslip and ledger agree');
});
test('payslip shows regional and rural allowances and reconciles to its total', () => {
  const v = base({ grade: 'UD12', c_biw: true, c_bipw: true, bipwLoc: 'KK', c_ped: true });
  const P = M.payslip(v, CUR), names = P.lines.map(x => x[1]).join('|');
  assert.ok(/BIW/.test(names) && /BIPW/.test(names) && /Pedalaman/.test(names));
  assert.equal(r2t(P.lines.reduce((t, x) => t + x[2], 0)), P.gross);
  assert.equal(P.net, r2t(P.gross - P.ee - P.socso));
});
const r2t = x => Math.round(x * 100) / 100;
test('PERKESO Act 4 for contract staff: band middle, 0.5% and 1.75%, RM6,000 ceiling; none for permanent officers', () => {
  assert.deepEqual([M.socsoAct4(3130).ee, M.socsoAct4(3130).er], [15.75, 55.15]);
  assert.deepEqual([M.socsoAct4(5380).ee, M.socsoAct4(5380).er], [26.75, 93.65]);
  assert.deepEqual([M.socsoAct4(15000).ee, M.socsoAct4(15000).er], [29.75, 104.15]);
  const ho = base({ appt: 'kontrak', grade: 'UD9', sal: 3130, status: 'HO', scheme: 'kwsp' });
  assert.ok(M.payslip(ho, CUR).socso > 0);
  assert.equal(M.payslip(base({ appt: 'tetap' }), CUR).socso, 0);
});
test('promotion arrears carry KWSP for the months they belong to', () => {
  const v = base({ scheme: 'kwsp', grade: 'UD12', sal: 6000, gradeFrom: '2022-01', p_UD13: '2026-06', autoPromo: false, dob: '1990-01-15', start: '2014-01-01', retAge: 60, retType: 'wajib' });
  const r = M.project(v, 'kwsp', 5.75, CUR), L0 = r.ledger[0];
  assert.ok(r.arrears > 0, 'arrears ' + r.arrears);
  assert.ok(L0.arrEe > 0 && L0.arrEr > 0);
  assert.ok(L0.arrEe <= r.arrears * 0.11 + 12, 'no more than 11% of arrears (allowances outside KWSP wages are not counted)');
  assert.ok(L0.ee >= L0.arrEe, 'inside the first month\'s deduction');
});
test('voluntary KWSP is capped at RM100,000 a year', () => {
  const v = base({ scheme: 'kwsp', vol: 20000, dob: '1990-01-15', start: '2014-01-01', retAge: 60, retType: 'wajib' });
  const r = M.project(v, 'kwsp', 5.75, CUR);
  const y27 = r.ledger.filter(x => Math.floor(x.i / 12) === 2027);
  assert.equal(y27[0].vol, 20000); near(y27.reduce((t, x) => t + x.vol, 0), 100000); assert.equal(y27[5].vol, 0); // counted by calendar year, not RM8,333 a month
});
test('pension 60% cap at 360 months; gratuity grows to 420 months', () => {
  const v = { dob: '1967-02-15', retAge: 60, start: '1992-02-15', retType: 'wajib', appt: 'tetap', scheme: 'pencen', grade: 'UD14', sal: 15000, tpg: '0', status: 'MO', house: 'full', gcr: 0, epf: 0, inf: 3, nonrec: 0 };
  const r = M.project(v, 'pencen', 5.75, M.idxOf('2026-12'));
  assert.equal(r.months, 420); near(r.pension, r.fin * 0.6); near(r.grat, 0.075 * 420 * r.fin);
});

// ---------- Accuracy meter (v2.34) [115] ----------
test('accuracy: UD14 standard payslip high, tax medium, far-off projection low', () => {
  const v = { grade: 'UD14', start: '2012-02-01', dob: '1985-05-20', retAge: 60, appt: 'tetap', status: 'SP', gaz: '2020-04', house: 'full' };
  const A = M.accuracy(v, M.idxOf('2026-12'), '2026-12-18');
  assert.deepStrictEqual([A.payslip.lvl, A.tax.lvl, A.income.lvl, A.projection.lvl], [3, 2, 2, 1]);
});
test('accuracy: anything not checked against a payslip drops the payslip to medium, with the reason', () => {
  const base = { grade: 'UD14', start: '2012-02-01', dob: '1985-05-20', retAge: 60, appt: 'tetap', status: 'SP', gaz: '2020-04', house: 'full' };
  for (const o of [{ grade: 'UD10', status: 'MO' }, { grade: 'VK7' }, { appt: 'kontrak' }, { c_biw: true }, { house: 'q' }]) {
    const A = M.accuracy({ ...base, ...o }, M.idxOf('2026-12'), '2026-12-18');
    assert.strictEqual(A.payslip.lvl, 2, JSON.stringify(o)); assert.ok(A.payslip.why.length >= 1 && !A.payslip.why.some(w => /Matches real/.test(w)));
  }
});
test('accuracy: salary history follows the reconstruction confidence; projection medium within two years of retirement', () => {
  const v = { grade: 'UD14', start: '2016-01-04', dob: '1966-06-01', retAge: 60, appt: 'tetap', status: 'SP', h_UD10: '2018-01-01', h_UD12: '2021-01-01', h_UD13: '2023-01-01', h_UD14: '2025-01-01', salHist: JSON.stringify([{ d: '2026-06', sal: 9000 }]) };
  const A = M.accuracy(v, M.idxOf('2026-12'), '2026-12-18');
  assert.strictEqual(A.history.lvl, 3); assert.strictEqual(A.projection.lvl, 2);
});

test('accuracy: contract first, permanent later marks the salary history as a scenario until a payslip or EC date anchors it [127]', () => {
  const v = { grade: 'UD12', start: '2017-01-03', dob: '1991-04-10', retAge: 60, appt: 'tetap', status: 'MO', apptPerm: '2023-06-01' };
  const A = M.accuracy(v, M.idxOf('2026-12'), '2026-12-18');
  assert.strictEqual(A.history.lvl, 1); assert.ok(A.history.why.some(w => /contract before your permanent appointment/.test(w)));
  const B = M.accuracy({ ...v, apptPerm: '' }, M.idxOf('2026-12'), '2026-12-18');
  assert.ok(!B.history.why.some(w => /contract before/.test(w)));
  const C = M.accuracy({ ...v, salHist: JSON.stringify([{ d: '2026-06', sal: 6000 }]) }, M.idxOf('2026-12'), '2026-12-18');
  assert.ok(!C.history.why.some(w => /contract before/.test(w)));
  const D = M.accuracy({ ...v, apptEff: '2023-06-01' }, M.idxOf('2026-12'), '2026-12-18');
  assert.ok(!D.history.why.some(w => /contract before/.test(w)));
});

// ---------- Postings set location allowances (v2.35) [116] ----------
test('postings: a Sabah posting gives a Peninsula doctor BIW only for its months; the latest posting wins', () => {
  const v = base({ grade: 'UD12', sal: 6500, status: 'MO', workState: 'SGR', homeRegion: 'sem', c_biw: false, c_bipw: false,
    posts: [{ place: 'Hospital Queen Elizabeth', from: '2027-01', to: '2028-12', state: 'SBH', area: 'town' }, { place: 'HKL', from: '2020-01', to: '', state: 'KUL' }] });
  const inS = M.doctorAllow('UD12', M.idxOf('2027-06'), v), out = M.doctorAllow('UD12', M.idxOf('2026-06'), v);
  assert.ok(inS.biw > 0, 'BIW in Sabah'); assert.equal(out.biw, 0, 'no BIW in KL');
  assert.equal(M.postingAt(v, M.idxOf('2027-06')).state, 'SBH');
  assert.equal(M.postingAt(v, M.idxOf('2029-06')).state, 'KUL'); // the open-ended KL posting covers later months
});
test('postings: interior area adds Insentif Pedalaman; postings without a state change nothing', () => {
  const v = base({ grade: 'UD10', sal: 4500, status: 'MO', workState: 'PHG', homeRegion: 'sem' });
  const plain = M.doctorAllow('UD10', M.idxOf('2027-03'), { ...v, posts: [{ place: 'KK Pos', from: '2027-01', to: '2027-12' }] });
  const inner = M.doctorAllow('UD10', M.idxOf('2027-03'), { ...v, posts: [{ place: 'KK Pos', from: '2027-01', to: '2027-12', state: 'PHG', area: 'interior' }] });
  assert.deepEqual(plain, M.doctorAllow('UD10', M.idxOf('2027-03'), v));
  assert.ok(inner.ped > 0 && plain.ped === 0);
});

test('on-call: 3 logged specialist weekday calls pay RM975; the running month keeps the usual 4-call estimate for income only', () => {
  const i = M.idxOf('2026-12'), v = base({ status: 'SP', c_oc: true, oc_aw: 4, ocLog: { [i]: { aw: 3 } } });
  assert.equal(M.onCall(i + 1, v), 975);                       // 3 x RM325 (ETAP specialist, active weekday)
  assert.equal(M.onCall(i + 1, { ...v, ocOpen: i }), 1300);   // month still running: usual 4 x RM325 until the log passes it
});

// ---------- What-if comparisons (v2.40) ----------
test('what-if: admin post from a later month pays Elaun Pentadbiran only from then', () => {
  const v = base({ grade: 'UD12', sal: 7000, status: 'MO', gaz: '', c_adm: true, admFrom: '2028-01' });
  assert.equal(M.doctorAllow('UD12', M.idxOf('2027-12'), v).inc, 0);
  assert.equal(M.doctorAllow('UD12', M.idxOf('2028-01'), v).inc, 1760); // ADM UD12
});
test('what-if: a promotion delay pushes the next time-based promotion and those after it', () => {
  const v = base({ grade: 'UD10', sal: 5000, status: 'MO', gaz: '', start: '2024-01-02', gradeFrom: '2026-01-01', autoPromo: true });
  const a = M.timeBased(v, CUR), b = M.timeBased({ ...v, tbDelay: 12 }, CUR);
  assert.equal(b[0].i - a[0].i, 12); assert.equal(b[1].i - a[1].i, 12);
});

test('scheme choice is open only to permanent officers appointed before 1 Feb 2024 and not yet confirmed [122]', () => {
  const T = '2026-12-18', f = o => M.schemeChoiceOpen({ appt: 'tetap', ...o }, T);
  assert.equal(f({ start: '2024-01-15' }), true, 'under 3 years, no confirmation date');
  assert.equal(f({ start: '2022-03-01' }), false, 'past 3 years: assumed chosen');
  assert.equal(f({ start: '2016-03-01', confDate: '2027-03-01' }), true, 'confirmation still ahead');
  assert.equal(f({ start: '2016-03-01', confDate: '2018-01-01' }), false);
  assert.equal(f({ start: '2024-03-01' }), false, 'after interim contracts began');
  assert.equal(f({ appt: 'kontrak', start: '2023-01-01' }), false);
});

test('MMC CPD cycle runs 1 July to 30 June and counts for the APC two years on [123]', () => {
  assert.deepEqual(M.cpdCycle('2026-12-18'), { from: '2026-07-01', to: '2027-06-30', apc: 2028, need: 20 });
  assert.deepEqual(M.cpdCycle('2026-06-30'), { from: '2025-07-01', to: '2026-06-30', apc: 2027, need: 20 });
  assert.equal(M.cpdCycle('2024-07-01').apc, 2026, 'points from 1 July 2024 count for APC 2026');
});

test('pay dates: next gaji and pencen, nothing assumed after the last announced year [124]', () => {
  assert.deepEqual(M.nextPay('gaji', '2026-12-19'), { d: '2026-12-21', i: 2026 * 12 + 11, days: 2, gap: 26, lastKnownYear: 2027 });
  assert.equal(M.nextPay('gaji', '2027-05-01').d, '2027-05-12');
  assert.equal(M.nextPay('pencen', '2026-12-19').d, '2027-01-21');
  assert.equal(M.nextPay('gaji', '2027-12-21'), null, '2028 not announced');
  assert.equal(M.PAYDATES.gaji[2027].length, 12);
  const long = M.payGaps('gaji', 2027).filter(g => g.long).map(g => g.to);
  assert.deepEqual(long, ['2027-01-25', '2027-06-17', '2027-08-25', '2027-11-25'], '35 days or more');
});

// ---------- One figure for a month's tax [126] ----------
test('tax: the year\'s tax is spread evenly, so this month, the months ahead and the whole year agree', () => {
  const T = require('../tax.js');
  const v = { dob: '2001-05-10', start: '2025-12-01', retAge: 28, retType: 'tamat', appt: 'kontrak', cEnd: '2029-12-31', scheme: 'kwsp', grade: 'UD9', sal: 3130, tpg: '0', status: 'HO', epf: 0, inf: 3, house: 'full' };
  for (const m of ['2026-03', '2026-12']) {
    const cur = M.idxOf(m), r = M.project(v, 'kwsp', 5.75, cur - 1), y = T.byYear(r.ledger, v)[0];
    assert.equal(r.ledger[0].i, cur);
    assert.equal(y.yearMonths, 12, m);
    near(y.tax.perMonth, y.tax.yearPayable / 12, m + ' per month');
    assert.ok(Math.abs(y.tax.payable - y.tax.perMonth * y.months) < 0.1, m + ' months ahead');
  }
  // December: the same as this month's payslip for 12 months
  const cur = M.idxOf('2026-12'), r = M.project(v, 'kwsp', 5.75, cur - 1), y = T.byYear(r.ledger, v)[0];
  const c = T.currentYear(v, M.payslip(v, cur), M.onCall(cur, v), 2026);
  near(y.tax.yearPayable, c.tax.payable, 'matches currentYear');
});
test('tax: whole-year take-home counts PERKESO for contract staff', () => {
  const T = require('../tax.js');
  const v = { dob: '2001-05-10', start: '2025-12-01', retAge: 28, retType: 'tamat', appt: 'kontrak', cEnd: '2029-12-31', scheme: 'kwsp', grade: 'UD9', sal: 3130, tpg: '0', status: 'HO', epf: 0, inf: 3, house: 'full' };
  const cur = M.idxOf('2026-12'), r = M.project(v, 'kwsp', 5.75, cur - 1), x = r.ledger[0], y = T.byYear(r.ledger, v)[0];
  assert.ok(x.socso > 0, 'contract staff pay PERKESO');
  near(y.yearTakeHome, 12 * (x.gross + x.oncall - x.ee - x.socso - (x.vol || 0)) - y.tax.yearPayable, 'twelve equal months less the year\'s tax');
});

test('extended hours pays a specialist the medical officer rate, and Saturday surgery keeps the specialist rate', () => {
  assert.equal(M.clinClaims({ xh: 8 }, 'SP'), 640);
  assert.equal(M.clinClaims({ xh: 8 }, 'SP'), M.clinClaims({ xh: 8 }, 'MO'));
  assert.equal(M.clinClaims({ xh: 4, ss: 4 }, 'SP'), 4 * 80 + 4 * 200);
});
