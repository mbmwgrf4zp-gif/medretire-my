// v2.31: de-identified real payroll evidence from one UD14 specialist (JANM payslips and Borang EC / Penyata Tahunan).
// Only figures and dates are kept: no names, identity, tax, KWSP or bank numbers, and the documents are not in the repository.
// Career: first duty 16 Sep 2011; effective appointment on Borang EC 11 Oct 2011; gazetted 21 Mar 2023.
const test = require('node:test'), assert = require('node:assert');
const M = require('../engine.js');
const at = s => M.idxOf(s);
const P = o => Object.assign({
  dob: '1986-05-15', retAge: 60, retType: 'wajib', scheme: 'kwsp', appt: 'tetap', start: '2011-09-16', apptEff: '2011-10-11', startOk: '1', nonrec: 0,
  grade: 'UD14', tpg: '0', kup: '', allow: 0, house: 'full', status: 'SP', swe: '', gaz: '2023-03-21', autoPromo: false,
  c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: false, c_bipp: false, area: 'u', c_adm: false, c_pkd: false,
  kw_inc: true, kw_bish: true, kw_bipk: true, gcr: 0, epf: 0, vol: 0, inf: 0, rev: 0, revN: 8, pg: 0, life: 80
}, o);
const slip = (o, m) => M.payslip(P(o), at(m));

test('Payslip Dec 2025: every line, gross, KWSP wage, employee KWSP and taxable pay', () => {
  const S = slip({ sal: 9231.08 }, '2025-12');
  assert.deepStrictEqual(S.lines.map(x => x[2]), [9231.08, 900, 800, 2800, 300, 750]); // basic, ITP, ITK, BI Pakar, BISH, BIPK
  assert.strictEqual(S.gross, 14781.08);   // Jumlah Pendapatan
  assert.strictEqual(S.wage, 13981.08);    // Pendapatan carum KWSP = gross less ITK
  assert.strictEqual(S.ee, 1540);          // EPF EE Contr.
  assert.strictEqual(S.taxable, 9981.08);  // Pendapatan Bercukai = basic + BIPK
});
test('Payslips Nov and Dec 2026', () => {
  const S = slip({ sal: 10197.26 }, '2026-12');
  assert.deepStrictEqual([S.gross, S.wage, S.ee, S.taxable], [15747.26, 14947.26, 1650, 10947.26]);
});
test('Payslip Mar 2023 (UD52, gazetted 21 March, promotion not yet paid)', () => {
  const S = slip({ sal: 7261, grade: 'UD13' }, '2023-03');
  assert.deepStrictEqual([S.gross, S.wage, S.ee, S.taxable], [12111, 11511, 1276, 8011]);
});
test('Payslip Sep 2022 (UD52 MO): with RM677.42 arrears in the KWSP wage, not in monthly taxable pay', () => {
  const S = slip({ sal: 6871, grade: 'UD13', status: 'MO', gaz: '' }, '2022-09');
  assert.strictEqual(S.gross + 677.42, 9898.42);
  assert.strictEqual(M.kwspContrib(S.wage + 677.42).ee, 1023); // Pendapatan carum KWSP 9,298.42
  assert.strictEqual(S.taxable, 7621);
});
test('Salary history from the effective appointment date reproduces the confirmed basics', () => {
  const v = P({}), sal = m => M.reconstruct(v, at(m)).sal;
  assert.strictEqual(sal('2022-09'), 6871);
  assert.strictEqual(sal('2023-02'), 7261); // Oct 2022 KGT 290, Jan 2023 RM100
});
test('Annual basic salary matches Borang EC and Penyata Tahunan', () => {
  const v = P({}), yr = y => { let s = 0; for (let m = 1; m <= 12; m++) s += M.reconstruct(v, at(`${y}-${String(m).padStart(2, '0')}`)).sal; return Math.round(s * 100) / 100; };
  assert.strictEqual(yr(2017), 63342);          // Penyata Tahunan 2017, Gaji (A)
  assert.strictEqual(yr(2021) + 12 * 750, 88842); // EC 2021 B1(a) = basic + BIPK
  // EC 2022 B1(a) 94,322 is RM2,000 above basic + BIPK (83,322 + 9,000): a taxable payment not modelled here, recorded as a known gap.
  assert.strictEqual(yr(2022) + 12 * 750, 92322);
});
test('With the first-duty date instead, September 2022 is RM290 too high: increments follow the EC date', () => {
  const v = P({ apptEff: '' });
  assert.strictEqual(M.reconstruct(v, at('2022-09')).sal, 7161);
});
test('Known gap: Nov 2024 payslip confirms RM8,251; the rebuilt estimate is RM8,191 (RM60 between Mar 2023 and Nov 2024, unexplained)', () => {
  assert.strictEqual(M.reconstruct(P({}), at('2024-11')).sal, 8191);
  assert.strictEqual(M.reconstruct(P({ salHist: JSON.stringify([{ d: '2025-12', sal: 9231.08 }]) }), at('2026-12')).sal, 10197.26);
});

test('Payslips Nov 2024 and Jan 2026: every total', () => {
  const a = slip({ sal: 8251 }, '2024-11'), b = slip({ sal: 9877.26 }, '2026-01');
  assert.deepStrictEqual([a.gross, a.taxable, a.wage, a.ee], [13801, 9001, 13001, 1441]);
  assert.deepStrictEqual([b.gross, b.taxable, b.wage, b.ee], [15427.26, 10627.26, 14627.26, 1617]);
});
test('SSPA from the confirmed Nov 2024 basic: phase 1, 2025 KGT, phase 2 on 1 Jan 2026 with no January increment', () => {
  // Payslips: Nov 2024 8,251; Oct and Dec 2025 9,231.08 (= 8,251 x 1.08 + 320); Jan, May and Jun 2026 9,877.26 (= 9,231.08 x 1.07); Nov and Dec 2026 10,197.26.
  // So the increment month since the UD54 promotion is July or October, not the January the quarter rule gives for a March promotion.
  // Jul, Aug, Sep 2025 payslips: already 9,231.08, so the 2025 increment came by July; the 2026 one came after June: 1 July.
  {
    const v = P({ histTpg: '6', salHist: JSON.stringify([{ d: '2024-11', sal: 8251 }]) }), sal = m => M.reconstruct(v, at(m)).sal;
    assert.deepStrictEqual(['2025-06', '2025-07', '2025-08', '2025-09'].map(sal), [8911.08, 9231.08, 9231.08, 9231.08]);
    const oct = P({ histTpg: '9', salHist: JSON.stringify([{ d: '2024-11', sal: 8251 }]) });
    assert.strictEqual(M.reconstruct(oct, at('2025-07')).sal, 8911.08, 'October would leave July 2025 RM320 short of the payslip');
    assert.deepStrictEqual(['2025-10', '2025-12', '2026-01', '2026-05', '2026-06', '2026-11', '2026-12'].map(sal), [9231.08, 9231.08, 9877.26, 9877.26, 9877.26, 10197.26, 10197.26]);
  }
  const std = P({ salHist: JSON.stringify([{ d: '2024-11', sal: 8251 }]) });
  assert.strictEqual(M.reconstruct(std, at('2026-01')).sal, 10197.26, 'the quarter rule (January) puts the increment six months too early for this officer');
});

test('Payslips May 2023, Nov 2023, Apr 2024, Sep 2024: every total', () => {
  const a = slip({ sal: 7261, grade: 'UD13' }, '2023-05'), b = slip({ sal: 7931 }, '2023-11'), c = slip({ sal: 8251 }, '2024-09');
  assert.deepStrictEqual([a.gross, a.taxable, a.wage, a.ee], [12111, 8011, 11511, 1276]);
  assert.deepStrictEqual([b.gross, b.taxable, b.wage, b.ee], [13481, 8681, 12681, 1397]); // Nov 2023 and Apr 2024 are identical
  assert.deepStrictEqual([c.gross, c.taxable, c.wage, c.ee], [13801, 9001, 13001, 1441]);
});
test('The RM60 gap sits in the UD54 promotion itself (between May and Nov 2023)', () => {
  // May 2023 still UD52 (7,261, ITP 700, ITK 600); Nov 2023 UD54 (7,931, ITP 900, ITK 800); Apr 2024 7,931; Sep 2024 8,251 (+320 by July).
  // The rules (PGT brought forward 290 + higher of UD54 KGT 320 or last increment 290) give 7,871: the payslip has RM60 more. Cause unknown.
  const base = { h_UD14: '2023-07-01', histTpg: '6' };
  const est = M.reconstruct(P(base), at('2023-11'));
  assert.strictEqual(est.sal, 7871);
  const v = P({ ...base, salHist: JSON.stringify([{ d: '2023-11', sal: 7931 }]) }), sal = m => M.reconstruct(v, at(m)).sal;
  assert.deepStrictEqual(['2024-04', '2024-06', '2024-07', '2024-09', '2024-11', '2025-07', '2026-01', '2026-07', '2026-12'].map(sal),
    [7931, 7931, 8251, 8251, 8251, 9231.08, 9877.26, 10197.26, 10197.26]); // every later payslip, from one confirmed figure
});
