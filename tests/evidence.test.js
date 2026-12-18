// Payroll rule checks (v2.31 to v2.33). The rules were confirmed against one officer's real JANM payslips and Borang EC;
// those figures are withheld. Everything below is a synthetic officer with hand-worked values.
const test = require('node:test'), assert = require('node:assert');
const M = require('../engine.js');
const at = s => M.idxOf(s);
const P = o => Object.assign({
  dob: '1985-03-10', retAge: 60, retType: 'wajib', scheme: 'kwsp', appt: 'tetap', start: '2012-02-01', startOk: '1', nonrec: 0,
  grade: 'UD14', tpg: '0', kup: '', allow: 0, house: 'full', status: 'SP', swe: '', gaz: '2020-04-06', autoPromo: false,
  c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: false, c_bipp: false, area: 'u', c_adm: false, c_pkd: false,
  kw_inc: true, kw_bish: true, kw_bipk: true, gcr: 0, epf: 0, vol: 0, inf: 0, rev: 0, revN: 8, pg: 0, life: 80
}, o);
const slip = (o, m) => M.payslip(P(o), at(m));

test('UD14 payslip: ITK is not a KWSP wage; taxable pay is basic + BIPK', () => {
  const S = slip({ sal: 9500 }, '2026-12');
  assert.deepStrictEqual(S.lines.map(x => x[2]), [9500, 900, 800, 2800, 300, 750]); // basic, ITP, ITK, BI Pakar, BISH, BIPK
  assert.strictEqual(S.gross, 15050);
  assert.strictEqual(S.wage, 14250);    // gross less ITK 800
  assert.strictEqual(S.ee, 1573);       // band 14,200-14,300 at 11%
  assert.strictEqual(S.taxable, 10250); // 9,500 + 750
});
test('UD13 payslip before gazettement: same treatment', () => {
  const S = slip({ sal: 6500, grade: 'UD13', status: 'MO', gaz: '' }, '2022-09');
  assert.deepStrictEqual([S.gross, S.wage, S.ee, S.taxable], [8850, 8250, 913, 7250]); // 6,500+700+600+300+750; less ITK 600; band 8,300 x 11%
});
test('Arrears month: ITK arrears are not KWSP wages either', () => {
  assert.strictEqual(M.kwspContrib(30000 - 800 - 3000 - 1200).ee, 2750); // 25,000 at 11%
});
test('Effective appointment date drives increments; first duty date does not', () => {
  const a = M.reconstruct(P({ start: '2013-03-18' }), at('2013-03')), b = M.reconstruct(P({ start: '2013-03-18', apptEff: '2013-04-08' }), at('2013-04'));
  assert.strictEqual(a.tpg, 0); assert.strictEqual(b.tpg, 3);
});
test('Promotion in July to September: increments move to 1 July; PGT brought forward first', () => {
  // UD52 from Oct (TPG Oct), 6,500 confirmed Jun 2021, UD54 from 10 Aug 2021: 6,500 + 290 + 320 = 7,110; Jul 2022 +320 = 7,430.
  const v = P({ h_UD13: '2019-10-01', h_UD14: '2021-08-10', salHist: JSON.stringify([{ d: '2021-06', sal: 6500 }]) }), R = m => M.reconstruct(v, at(m));
  assert.strictEqual(R('2021-08').sal, 7110); assert.strictEqual(R('2021-08').tpg, 6);
  assert.strictEqual(R('2022-06').sal, 7110); assert.strictEqual(R('2022-07').sal, 7430);
});
test('Phase 2 on 1 Jan 2026, then the increment in its own month', () => {
  const v = P({ histTpg: '6', salHist: JSON.stringify([{ d: '2025-12', sal: 9000 }]) }), sal = m => M.reconstruct(v, at(m)).sal;
  assert.deepStrictEqual(['2026-01', '2026-06', '2026-07'].map(sal), [9630, 9630, 9950]);
});
