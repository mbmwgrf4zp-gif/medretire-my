// Ten golden fixtures (v2.26, stress test of v2.25). Expected values are worked out by hand from the published
// rates in SOURCES.md, not by calling the same production function, and every module is reconciled to the same ledger.
const test = require('node:test'), assert = require('node:assert');
const M = require('../engine.js'), T = require('../tax.js');
const CUR = M.idxOf('2026-12');
const near = (a, b, t = 0.01, m = '') => assert.ok(Math.abs(a - b) <= t, `${m} expected ${b}, got ${a}`);
const P = o => Object.assign({
  dob: '1990-01-15', retAge: 60, retType: 'wajib', scheme: 'kwsp', appt: 'tetap', start: '2014-01-02', startOk: '1', nonrec: 0,
  grade: 'UD12', sal: 6500, tpg: '0', kup: '', allow: 0, house: 'full', status: 'MO', swe: '', gaz: '', autoPromo: false,
  c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: false, ocEnd: 60, oc_aw: 0, oc_ae: 0, oc_p4w: 0, oc_p4e: 0, oc_pw: 0, oc_pe: 0,
  c_bipp: false, area: 'u', c_adm: false, c_pkd: false, kw_inc: true, kw_bish: true, gcr: 0, gcrEarly: 0, epf: 0, vol: 0, inf: 0, rev: 0, revN: 8, pg: 0, life: 80
}, o);
// Every ledger row: KWSP balance at zero dividend = opening balance + every employee and employer contribution so far
const reconcileKwsp = (r, open = 0) => { let s = open; for (const x of r.ledger) { s += x.ee + x.er + (x.vol || 0); near(x.bal, s, 0.02, 'balance ' + x.i); } return s; };

test('1. contract HO to the end of housemanship: payslip, KWSP, PERKESO, full June, leave-cash KWSP credited', () => {
  const v = P({ appt: 'kontrak', retType: 'tamat', status: 'HO', grade: 'UD9', sal: 3130, start: '2025-07-01', cStart: '2025-07-01', cEnd: '2027-06-30', hoEnd: '2027-07', cLeaveEnt: 25, cLeaveUn: 6, cReason: 'complete' });
  const S = M.payslip(v, CUR);
  assert.equal(S.gross, 3130 + 300 + 300 + 750 + 300 + 600);        // basic, ITKA, ITP, BIPK, BISH, houseman = 5,380
  assert.deepEqual([S.ee, S.er], [445, 526]);                           // KWSP wage 4,030 (BIPK and houseman not ticked): band 4,020-4,040 at 11% / 13%
  assert.equal(S.socso, 26.75);                                         // band 5,300-5,400: 0.5% of 5,350
  near(S.net, 5380 - 445 - 26.75);
  const r = M.project(v, 'kwsp', 0, CUR), jun = r.ledger.find(x => x.i === M.idxOf('2027-06'));
  const may = r.ledger.find(x => x.i === M.idxOf('2027-05'));
  assert.equal(jun.basic, may.basic, 'June paid in full (after the January increment)'); assert.equal(r.ledger[r.ledger.length - 1].i, M.idxOf('2027-06'));
  near(r.bal, reconcileKwsp(r), 0.02, 'final KWSP equals every contribution');
  assert.ok(jun.lencEe > 0 && jun.lencEr > 0, 'leave cash carries KWSP');
});
test('2. UD12 rural MO: BIW without BISH, BIMLTK P3, BIPW below ITP keeps ITP (also when typed in)', () => {
  const v = P({ c_biw: true, c_bipw: true, bipwLoc: 'PRK', bimltk: 'P3', c_ped: true });
  const auto = M.payslip(v, CUR), typed = M.payslip({ ...v, bipwAmt: 300 }, CUR);
  const want = 6500 + 550 + 700 + 750 + 360 + 1500;                     // basic, ITK, ITP, BIPK, BIW, BIMLTK; no BISH, no Pedalaman = 10,360
  assert.equal(auto.gross, want); assert.equal(typed.gross, want);
});
test('3. UD12 gazetting specialist: BIPPW, four active weekday calls', () => {
  const v = P({ sal: 7000, status: 'MO', swe: '2026-01', c_oc: true, oc_aw: 4 });
  const S = M.payslip(v, CUR);
  assert.equal(S.gross, 7000 + 550 + 700 + 2200 + 750 + 300);           // BIPPW RM2,200 = 11,500
  assert.equal(S.ee, 1122);                                             // wage 10,200 (BIPK not ticked, ITK 550 not a KWSP wage [111]): band 10,100-10,200 at 11%
});
test('4. UD14 payslip benchmark: gross RM15,747.26, employee KWSP RM1,650', () => {
  // v2.31: the owner's actual JANM payslips (Nov and Dec 2026) show Pendapatan carum KWSP 14,947.26 = gross less ITK 800 (BIPK included)
  // and Pendapatan Bercukai 10,947.26 = basic + BIPK. The earlier note (BIPK out) reached the same band for the wrong reason.
  const v = P({ grade: 'UD14', sal: 10197.26, status: 'SP', gaz: '2021-06', kw_bipk: true });
  const S = M.payslip(v, CUR);
  assert.equal(S.gross, 15747.26); assert.equal(S.wage, 14947.26); assert.equal(S.ee, 1650); assert.equal(S.er, 1800); assert.equal(S.taxable, 10947.26);
});
test('5. Gred Khas C in Sabah: ITJU, rural BIPP, BIW', () => {
  const v = P({ grade: 'VK7', sal: 16000, status: 'SP', gaz: '2010-01', c_bipk: false, c_bish: false, c_bipp: true, area: 'r', c_biw: true });
  const S = M.payslip(v, CUR);
  assert.equal(S.gross, 16000 + 2500 + 1300 + 1000 + 3100 + 1900 + 960); // 26,760
  assert.deepEqual([S.ee, S.er], [2354, 2568]);                         // KWSP wage 21,400 (BIPP and BIW not ticked, ITK 2,500 out [111]): above RM20,000, 11% and 12% rounded up
});
test('6. contract years then permanent: 300 reckonable months; pension, gratuity and GCR from the same final salary', () => {
  const v = P({ scheme: 'pencen', dob: '1987-01-15', start: '2017-01-15', apptPerm: '2022-01-01', grade: 'UD14', sal: 12000, status: 'MO', gcr: 180 });
  const r = M.project(v, 'pencen', 0, CUR);
  assert.equal(r.months, 300);
  near(r.pension, r.fin * 300 / 600); near(r.grat, 0.075 * 300 * r.fin); near(r.gcr, 180 / 30 * (r.fin + 800 + 900));
});
test('7. optional retirement at 47 with 204 months: pension from 55', () => {
  const v = P({ scheme: 'pencen', retType: 'pilihan', retAge: 47, dob: '1980-01-15', start: '2010-01-15', grade: 'UD14', sal: 15000, status: 'MO', gcr: 180 });
  const r = M.project(v, 'pencen', 0, CUR);
  assert.equal(r.months, 204);                                          // 15 Jan 2010 to 14 Jan 2027
  near(r.pension, r.fin * 204 / 600); near(r.grat, 0.075 * 204 * r.fin); assert.equal(r.payFrom, 55);
});
test('8. resigning at 45 with Akaun Fleksibel: accessible now, rest at 55, and present value treats them apart', () => {
  const v = P({ retType: 'letak', retAge: 45, dob: '1982-01-15', grade: 'UD14', sal: 12000, status: 'MO', epf: 300000, epfFlex: 30000 });
  const r = M.project(v, 'kwsp', 0, CUR), contrib = r.ledger.reduce((t, x) => t + x.ee + x.er, 0);
  near(r.bal, 300000 + contrib, 0.05);
  near(r.accessNow, 30000 + 0.1 * contrib, 1, 'Akaun Fleksibel');
  near(r.earnPV, r.ledger.reduce((t, x) => t + x.gross + x.oncall - x.ee - (x.socso || 0) - x.vol, 0), 0.05, 'take-home at zero inflation');
});
test('9. backdated UD13 from July 2026 paid in February 2027: arrears and their KWSP land in that month', () => {
  const v = P({ grade: 'UD12', sal: 6500, p_UD13: '2026-07', arrPay: '2027-02' });
  const r = M.project(v, 'kwsp', 0, CUR), feb = r.ledger.find(x => x.i === M.idxOf('2027-02'));
  assert.ok(r.arrears > 0 && feb.arrears === r.arrears && feb.arrEe > 0, 'arrears in February');
  assert.ok(!r.ledger[0].arrears || r.ledger[0].i === feb.i);
  const paid = M.project({ ...v, arrPay: '2026-11' }, 'kwsp', 0, CUR);
  assert.equal(paid.arrears, 0, 'already paid: not projected again');
});
test('10. partial last month: PERKESO on wages actually paid; age-55 split; PERKESO in take-home and tax relief', () => {
  assert.equal(M.socsoAct4(2690).ee, 13.25);                            // band 2,600-2,700: 0.5% of 2,650
  assert.deepEqual([M.socsoAct4(25).er, M.socsoAct4(25).ee], [0.40, 0.10]);
  assert.deepEqual([M.socsoAct4(950).er, M.socsoAct4(950).ee], [16.65, 4.75]);
  const v = P({ appt: 'kontrak', retType: 'tamat', dob: '1972-03-15', start: '2020-01-02', cStart: '2025-01-01', cEnd: '2027-06-15', grade: 'UD12', sal: 6500, vol: 500 });
  const r = M.project(v, 'kwsp', 0, CUR), last = r.ledger[r.ledger.length - 1];
  assert.equal(last.i, M.idxOf('2027-06'));
  assert.equal(last.socso, M.socsoAct4(last.gross + last.oncall).ee, 'on actual wages, not a prorated full month');
  const ys = T.byYear(r.ledger, v), y = ys.find(z => z.year === 2027);
  near(y.takeHome, y.gaji + y.separate + y.arrears + y.allowEx + y.exempt - y.ee - y.socso - y.vol - y.tax.payable - y.tax.zakat, 0.05, 'take-home');
  assert.ok(y.tax.reliefs.socso > 0, 'PERKESO as SOCSO relief');
  near(r.bal, reconcileKwsp(r), 0.05);
});

// ---------- Fixtures 11 to 25 (25-scenario stress test of v2.26) ----------
test('11. mid-month contract completion: 15 June 2027 last day, 15/30 of June basic', () => {
  const v = P({ appt: 'kontrak', retType: 'tamat', cStart: '2025-06-16', cEnd: '2027-06-15', tpg: '6' });
  const r = M.project(v, 'kwsp', 0, CUR), jun = r.ledger.find(x => x.i === M.idxOf('2027-06') && !x.after), may = r.ledger.find(x => x.i === M.idxOf('2027-05'));
  near(jun.basic, may.basic * 15 / 30, 0.01);
});
test('12. contract ends 15 Jan 2027: December calls paid in full in January, January calls paid in February after leaving', () => {
  const v = P({ appt: 'kontrak', retType: 'tamat', cStart: '2025-01-16', cEnd: '2027-01-15', c_oc: false, ocLog: { [M.idxOf('2026-12')]: { aw: 4 }, [M.idxOf('2027-01')]: { aw: 2 } }, ocOpen: CUR });
  const r = M.project(v, 'kwsp', 0, CUR), jan = r.ledger.find(x => x.i === M.idxOf('2027-01')), feb = r.ledger.find(x => x.i === M.idxOf('2027-02'));
  assert.equal(jan.oncall, 4 * 280);  // RM280 an active weekday call, MO [ETAP]
  assert.ok(feb && feb.after, 'a February row after leaving'); assert.equal(feb.oncall, 2 * 280); assert.equal(feb.gross, 0);
  near(r.ocSum, 1680);
});
test('13. contract gratuity: employer rate from the full KWSP wage (RM4,800 with ITK out [111]: 13%), 24 months', () => {
  const v = P({ appt: 'kontrak', retType: 'tamat', grade: 'UD10', sal: 4100, tpg: '6', cStart: '2025-02-01', cEnd: '2027-01-31', cF: 0, cReason: 'complete' });
  const r = M.project(v, 'kwsp', 0, CUR);
  assert.equal(r.cg.M, 24); assert.equal(r.cg.E, 0.13);   // 4,100 + ITP 400 + BISH 300 = 4,800, below RM5,000
  near(r.cg.amount, (0.175 - 0.13) * 4100 * 24);  // RM4,428
});
test('14. 420 reckonable months: pension capped at 60%, gratuity on all 420', () => {
  const v = P({ scheme: 'pencen', dob: '1967-02-15', start: '1992-02-15', grade: 'UD14', sal: 15000 });
  const r = M.project(v, 'pencen', 0, CUR);
  assert.equal(r.months, 420); near(r.pension, r.fin * 0.6); near(r.grat, 0.075 * 420 * r.fin);
});
test('15. overlapping unpaid leave counts 45 unique days, not 62', () => {
  const u = [{ d: '2020-01-01', to: '2020-01-31' }, { d: '2020-01-15', to: '2020-02-14' }, { d: '2020-01-10', to: '2020-01-12' }];
  assert.equal(M.unpaidDays({ unpaid: u }, M.pd('2019-01-01'), M.pd('2021-01-01')), 45);
});
test('16. confirmed RM5,400 gratuity from an earlier contract adds RM5,400 to lifetime value at zero inflation, once', () => {
  const a = P({ start: '2021-01-04' }), b = { ...a, ch: [{ from: '2021-01', to: '2024-01', sal: 5000, reason: 'complete', status: 'conf', amt: 5400, payOn: '2027-03' }] };
  const ra = M.project(a, 'kwsp', 0, CUR), rb = M.project(b, 'kwsp', 0, CUR);
  near(rb.lumpPV - ra.lumpPV, 5400); near(rb.lumpNom - ra.lumpNom, 5400); near(rb.earnPV - ra.earnPV, 0);
});
test('17. leaving before the HLP bond ends: full damages before half the bond, prorated after', () => {
  const b = [{ start: '2024-01', years: 4, damages: 200000, prorate: true }];
  assert.equal(M.bondDamages(b, M.idxOf('2025-01')).total, 200000);          // 12 of 48 months: under half, full damages
  assert.equal(M.bondDamages(b, M.idxOf('2027-01')).total, 200000 * 12 / 48); // 36 served, 12 owed
  assert.equal(M.bondDamages(b, M.idxOf('2028-01')).total, 0);
});
test('18. UD12 MO in government quarters (within 25 km): ITP a quarter, BISH halved', () => {
  const S = M.payslip(P({ house: 'qn' }), CUR);
  assert.equal(S.gross, 6500 + 550 + 700 * 0.25 + 750 + 300 * 0.5); // 8,125
});
test('19. temporary allowance ends on its date', () => {
  const v = P({ allow: 500, allowTo: '2027-03' }), r = M.project(v, 'kwsp', 0, CUR);
  assert.equal(r.ledger.find(x => x.i === M.idxOf('2027-03')).otherFixed, 500);
  assert.equal(r.ledger.find(x => x.i === M.idxOf('2027-04')).otherFixed, 0);
});
test('20. gazetted UD12 from 28 July 2025: eligible for UD13 on 28 July 2027, paid from August 2027', () => {
  const tb = M.timeBased({ start: '2014-01-02', grade: 'UD12', gradeFrom: '2025-07-28', status: 'SP', gaz: '2024-01', autoPromo: true }, CUR);
  assert.equal(M.fd(tb[0].eligD), '2027-07-28'); assert.equal(tb[0].i, M.idxOf('2027-08'));
});
test('21. extended housemanship to July 2027 delays UD10', () => {
  const tb = M.timeBased({ start: '2024-01-02', grade: 'UD9', status: 'HO', hoEnd: '2027-07', autoPromo: true }, CUR);
  assert.ok(tb[0].i >= M.idxOf('2027-07'));
});
test('22. several reliefs, each at its own cap', () => {
  const T = require('../tax.js'), rl = T.reliefs({ tx_life: 5000, tx_medins: 6000, tx_lifestyle: 4000, tx_sports: 2000, tx_spouse: true, tx_kids: 2 }, 2027, 9000, 0);
  assert.deepEqual([rl.self, rl.epf, rl.lifeVol, rl.medEduIns, rl.lifestyle, rl.sports, rl.spouse, rl.children], [12000, 4000, 3000, 4000, 2500, 1000, 4000, 4000]);
});
test('23. arrears paid in August 2027 after the contract ends in June: cash and KWSP both in August', () => {
  const v = P({ appt: 'kontrak', retType: 'tamat', cStart: '2025-07-01', cEnd: '2027-06-30', p_UD13: '2026-07', arrPay: '2027-08' });
  const r = M.project(v, 'kwsp', 0, CUR), aug = r.ledger.find(x => x.i === M.idxOf('2027-08'));
  assert.ok(aug && aug.after && aug.arrears === r.arrears && r.arrears > 0);
  assert.ok(aug.arrEe > 0 && aug.ee === aug.arrEe && aug.er === aug.arrEr, 'KWSP adjustment collected in August');
  near(r.bal, reconcileKwsp(r), 0.05, 'and credited');
  assert.ok(!r.ledger.some(x => x.i < aug.i && x.arrears), 'not moved to January');
});
test('24. explorer, new HO first year: take-home reconciles', () => {
  const S = require('../sim.js'), y = S.simulate({ path: 'MO' }, CUR).years[0];
  near(y.takeHome, y.gross + y.oncall - y.ee - y.tax, 1);
});
test('25. HLP 42 months, Kadar A, thesis required: RM45,075; proportionate books and equipment', () => {
  const h = M.hlpAllow('A', 42);
  assert.deepEqual([h.esh, h.book, h.equip, h.thesis, h.total], [37800, 2625, 3150, 1500, 45075]);
  assert.equal(M.hlpAllow('A', 42, { thesis: false }).total, 43575);
});
