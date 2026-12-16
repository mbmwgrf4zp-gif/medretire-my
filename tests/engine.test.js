// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../engine.js');

const I = (y, m) => y * 12 + m - 1;           // month index, m = 1..12
const CUR = I(2026, 12);                       // fixed "today" so tests don't drift
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg || ''} expected ${b}, got ${a}`);
const base = o => Object.assign({
  dob: '1986-05-16', retAge: 60, retType: 'wajib', scheme: 'pencen', start: '2011-09-01', nonrec: 0,
  grade: 'UD14', sal: 10197.26, tpg: '0', kup: '', allow: 0, house: 'full', status: 'SP', swe: '', gaz: '2021-06',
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
const v0 = { tpg: '0' };
test('promotion on TPG date: increment first, then new KGT, TPG kept (Lampiran D3-7 regression)', () => {
  const s = { sal: 6935.74, grade: 'UD10', kup: 0, incYear: 2025 }, ev = [];
  M.stepMonth(s, I(2026, 1), v0, [{ g: 'UD12', i: I(2026, 1) }], ev);
  near(s.sal, 7455.74); assert.equal(s.grade, 'UD12'); assert.equal(s.incYear, 2026);
  assert.equal(ev.filter(e => e.k === 'adv' || e.k === 'kgt').length, 1, 'only one increment that year');
});
test('promotion before TPG: old-grade increment brought forward (audit example RM8,560)', () => {
  const v = { tpg: '6' }, s = { sal: 8000, grade: 'UD12', kup: 0, incYear: 2025 };
  M.stepMonth(s, I(2026, 3), v, [{ g: 'UD13', i: I(2026, 3) }], []);
  near(s.sal, 8560);
  M.stepMonth(s, I(2026, 7), v, [], []); near(s.sal, 8560, 'no second increment in July');
  M.stepMonth(s, I(2027, 7), v, [], []); near(s.sal, 8850, 'next increment at UD13 KGT');
});
test('promotion after TPG: no increment brought forward', () => {
  const s = { sal: 8000, grade: 'UD12', kup: 0, incYear: 2026 };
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
test('payslip Dec 2026, UD14 specialist Kawasan A: gross gaji RM15,747.26', () => {
  const v = base();
  const gross = v.sal + M.fixedAllow('UD14', v).sum + M.doctorAllow('UD14', CUR, v).sum;
  near(gross, 15747.26);
});

// ---------- Backdated promotion ----------
test('backdated UD15 from Jun 2026, TPG January: arrears 7 × RM2,100', () => {
  const r = M.project(base({ p_UD15: '2026-06' }), 'kwsp', 5.75, CUR);
  near(r.arrears, 14700); near(r.startSal, 10597.26);
});
test('backdated promotion spanning an annual increment (TPG October)', () => {
  // Jun–Sep: +320 advanced +400 = +720 basic; Oct–Dec: +400; allowances +1,700 all 7 months
  const r = M.project(base({ p_UD15: '2026-06', tpg: '9' }), 'kwsp', 5.75, CUR);
  near(r.arrears, 4 * 720 + 3 * 400 + 7 * 1700); near(r.startSal, 10597.26);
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
  assert.match(msgs({ grade: 'UD12', p_UD13: '2030-01', p_UD14: '2029-01' }), /before the promotion/);
  assert.match(msgs({ c_oc: true, oc_aw: 20, oc_pw: 15 }), /impossible/);
  assert.match(msgs({ gcrEarly: 100 }), /limited to 90/);
  assert.match(msgs({ grade: 'UD14', status: 'MO', gaz: '', p_UD15: '2028-01' }), /UD15 requires/);
  assert.match(msgs({ grade: 'UD12', p_UD13: '2050-01' }), /after retirement/);
});
