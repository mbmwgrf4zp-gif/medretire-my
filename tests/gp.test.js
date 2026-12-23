// Go GP: pay needed to match staying (v2.67)
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../engine.js'), T = require('../tax.js'), G = require('../gp.js');
const CUR = 2026 * 12 + 11;
const doc = o => Object.assign({ dob: '1994-05-20', retAge: 60, retType: 'wajib', scheme: 'kwsp', appt: 'tetap', start: '2020-02-01', nonrec: 0, grade: 'UD12', sal: 6340, tpg: '0', kup: '', allow: 0, house: 'full', status: 'MO', autoPromo: true, gradeFrom: '2025-02', swe: '', gaz: '', c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: true, ocEnd: 55, oc_aw: 4, gcr: 180, gcrEarly: 0, epf: 60000, vol: 0, inf: 3, rev: 0, revN: 8, pg: 0, life: 80, dMid: 5.75, kw_inc: true, kw_bish: true }, o);
const plan = o => Object.assign({ kind: 'loc', leaveAge: 33, hours: 45, off: 6, costs: 5000, kwsp: 11, growth: 0, side: 0, spec: false, plan: { trainAt: 7, trainYears: 4, gazettingYears: 1 } }, o);
const need = (v, o) => G.compare(doc(v), plan(o), CUR).needUnit;
const old = doc.bind(null, { scheme: 'pencen', dob: '1981-05-20', start: '2007-02-01', grade: 'UD14', sal: 10000, gradeFrom: '2019-02' });
test('staying is worth the same as in Stay or leave, both schemes', () => {
  for (const scheme of ['kwsp', 'pencen']) { const v = doc({ scheme, inf: 0 }), P = M.project(v, scheme, 5.75, CUR), gv = P.earnPV - T.taxPV(T.byYear(P.ledger, v), CUR, 0) + P.lumpPV + P.paidPV; assert.ok(Math.abs(G.sum(G.stay(G.prepare(v, plan(), CUR), 0)) - gv) < 1, scheme); }
});
test('the pay needed makes both lifetimes equal, for locum and resident', () => {
  for (const kind of ['loc', 'res']) { const r = G.compare(doc(), plan({ kind }), CUR); assert.ok(r.need > 0); assert.ok(Math.abs(r.total) < 500, kind + r.total); }
});
test('an offer above the pay needed wins, one below loses', () => {
  const n = need(); assert.ok(G.compare(doc(), plan({ offer: n * 1.1 }), CUR).total > 0); assert.ok(G.compare(doc(), plan({ offer: n * 0.9 }), CUR).total < 0);
});
test('faster GP pay growth lowers the starting pay needed', () => { const g = G.compare(doc(), plan(), CUR).growths.map(x => x.u); assert.ok(g[0] > g[1] && g[1] > g[2]); });
test('weeks off, costs, side locum and specialising each raise the pay needed', () => {
  const n = need(); assert.ok(need({}, { off: 10 }) > n); assert.ok(need({}, { costs: 20000 }) > n); assert.ok(need({}, { side: 2000 }) > n); assert.ok(need({}, { spec: true }) > n);
});
test('a break-even pay is higher than matching today\'s payslip', () => { const r = G.compare(doc(), plan(), CUR); assert.ok(r.needUnit > r.naive); });
test('optional retirement keeps the pension, so it needs less than resigning', () => {
  const a = G.compare(old(), plan({ leaveAge: 47 }), CUR), b = G.compare(old(), plan({ leaveAge: 47, early: true }), CUR); assert.ok(!a.errors && !b.errors, JSON.stringify([a.errors, b.errors])); assert.ok(b.needUnit < a.needUnit);
});
test('a bond raises the pay needed; locum typed elsewhere is not counted twice', () => {
  const n = need(); assert.ok(need({}, { bonds: [{ start: '2026-01', years: 7, damages: 350000 }] }) > n);
  assert.equal(need({ incY: 2026, inc_loc: 50000, inc_carry: true, xcl: [{ k: 'loc', m: '2026-11', amt: 9000, pay: [] }], ex: [{ name: 'Private locum', amt: 3000, sep: true, kind: 'loc' }] }), n);
});
test('contract officers are assumed permanent and told so; a past leaving age is refused', () => {
  const r = G.compare(doc({ appt: 'kontrak', retType: 'tamat', cStart: '2024-01-01', cEnd: '2027-12-31' }), plan({ leaveAge: 34 }), CUR); assert.ok(!r.errors, String(r.errors)); assert.deepEqual(r.notes, ['contract']);
  assert.ok(G.compare(doc(), plan({ leaveAge: 30 }), CUR).errors);
});
test('hours needed at an offered rate match staying', () => {
  const h = G.compare(doc(), plan({ offer: 50 }), CUR).hoursNeed; assert.ok(h > 45); assert.ok(Math.abs(G.compare(doc(), plan({ offer: 50, hours: h }), CUR).total) < 500);
});
test('a low offer is never described as ahead because of the overlap in the leaving month', () => {
  const r = G.compare(doc(), plan({ offer: 30, costs: 0 }), CUR); assert.equal(r.everAhead, false); assert.equal(r.over, null); assert.equal(G.compare(doc(), plan({ offer: 80 }), CUR).everAhead, true);
});
// Three friends (v2.69)
test('three friends: same pay until training, careers follow the usual promotion times', () => {
  const r = G.friends({ yr: 3, kind: 'res', offer: 9000, growth: 0 }, CUR), g = {}; r.B.S.ledger.forEach(x => { const a = (x.i - r.B.dob) / 12; if (!(x.grade in g)) g[x.grade] = a; });
  assert.equal(r.years[0].age, 28); assert.equal(r.years.length, 32); assert.ok(Math.abs(r.years[0].mo - r.years[0].sp) < 1);
  assert.equal(g.UD12, 30); assert.equal(g.UD13, 34); assert.equal(r.gazAge, 35);
});
test('three friends: the example pays the same as the Career Explorer at that year', () => {
  const S = require('../sim.js'), L = M.project(S.simulate({ path: 'MO', oc: 4, scheme: 'kwsp' }, CUR).v, 'kwsp', 5.75, CUR - 1).ledger;
  for (const yr of [3, 5, 8]) { const x = L.find(q => q.i === CUR + 12 * (yr - 1)), v = G.junior(yr, CUR); assert.equal(v.sal, x.basic); assert.equal(v.grade, x.grade); }
});
test('three friends: matching pay ends level, and a specialist needs more to match than an MO', () => {
  for (const yr of [3, 5, 8]) { const a = G.friends({ yr, kind: 'res', offer: 9000, growth: 0 }, CUR); assert.ok(a.need.sp > a.need.mo); const b = G.friends({ yr, kind: 'res', offer: a.need.mo, growth: 0 }, CUR); assert.ok(Math.abs(b.life.gp - b.life.mo) < 0.002 * b.life.mo); } // KWSP moves in RM100 wage steps, so level is within 0.2%
});
test('three friends: a high enough GP pay is shown as ahead for good, a low one as never ahead', () => {
  assert.ok(G.friends({ yr: 3, kind: 'res', offer: 40000, growth: 4 }, CUR).over.sp.always); assert.ok(G.friends({ yr: 8, kind: 'loc', offer: 30, growth: 0 }, CUR).over.sp.never);
});
// Accuracy audit fixes (v2.70)
const res = o => plan({ kind: 'res', leaveAge: 28, costs: 1500, offer: 9000, ...o });
test('audit 1: monthly take-home near retirement is pay from work, without lump sums', () => {
  const r = G.compare(G.junior(8, CUR), res({ leaveAge: 59 }), CUR); assert.ok(r.first.stay < 20000 && r.first.stay > 3000, String(r.first.stay)); assert.ok(r.first.gp < 9000 && r.first.gp > 2000, String(r.first.gp));
});
test('audit 2: voluntary KWSP before and after leaving stays inside RM100,000 a year', () => {
  const v = doc({ vol: 8000 }), o = plan({ kwsp: 100, hours: 100 }), C = G.prepare(v, o, CUR), L = []; G.leave(C, 60000, 0, L); const y = {}; L.forEach(x => { const k = Math.floor(x.i / 12); y[k] = (y[k] || 0) + x.vol; });
  assert.ok(Math.max(...Object.values(y)) <= 100000.01, JSON.stringify(y)); assert.ok(Object.values(y).some(a => a > 99999));
});
test('audit 3: an FPP payslip line does not change the pay needed', () => {
  const j = G.junior(3, CUR); assert.equal(G.compare({ ...j, ex: [{ name: 'FPP', amt: 3000, sep: true, kind: 'fpp' }] }, res(), CUR).need, G.compare(j, res(), CUR).need);
});
test('audit 4: starting behind, passing the MO but never the specialist are told apart', () => {
  const r = G.friends({ yr: 5, kind: 'res', offer: 9000, growth: 4 }, CUR); assert.ok(r.over.mo.always && r.over.mo.behind && r.over.mo.from > 31); assert.ok(r.over.sp.never); assert.ok(r.life.sp > r.life.gp && r.life.gp > r.life.mo);
  const s = G.friends({ yr: 3, kind: 'res', offer: 12000, growth: 4 }, CUR); assert.ok(s.over.mo.always && s.over.mo.from === null);
});
test('audit 5: EIS follows the Act 800 schedule', () => { assert.equal(M.eisAct800(9000).ee, 11.9); assert.equal(M.eisAct800(5950).ee, 11.9); assert.equal(M.eisAct800(5050).ee, 10.1); assert.equal(M.eisAct800(0).ee, 0); });
test('audit 6: impossible entries are refused, ordinary ones pass', () => {
  for (const o of [{ hours: 1000 }, { hours: 0 }, { off: 60 }, { costs: -1 }, { kwsp: 120 }, { growth: 30 }, { side: -5 }, { offer: 5000 }]) assert.ok(G.compare(doc(), plan(o), CUR).errors, JSON.stringify(o));
  assert.ok(!G.compare(doc(), plan({ hours: 80, off: 0, kwsp: 0, growth: -2 }), CUR).errors);
});
test('KWSP grows by one method: the same contributions give the same balance on both paths', () => {
  const v = doc({ vol: 0 }), C = G.prepare(v, plan({ kwsp: 0 }), CUR), end = []; G.leave(C, 1000, 0, null, end); let bal = C.G.bal, acc = 0;
  for (let i = C.G.ret; i < C.S.ret; i++) { acc += (i === C.G.ret ? 0 : bal) * C.r / 12; if (i % 12 === 11) { bal += acc; acc = 0; } } acc += bal * C.r / 12;
  assert.ok(Math.abs(end[0] - (bal + acc)) < 1, `${end[0]} ${bal + acc}`);
  const P = M.project(doc({ sal: 6340, epf: 60000 }), 'kwsp', 5.75, CUR); assert.ok(Math.abs(P.bal - P.ledger[P.ledger.length - 1].bal) < 1 || P.ledger[P.ledger.length - 1].after);
});
test('all 36 friend combinations: the story agrees with the lifetime totals', () => {
  for (const yr of [3, 5, 8]) for (const g of [0, 2, 4]) for (const [kind, offer] of [['res', 9000], ['res', 12000], ['loc', 50], ['loc', 80]]) { const r = G.friends({ yr, kind, offer, growth: g }, CUR); for (const k of ['mo', 'sp']) { const d = r.life.gp - r.life[k], t = r.over[k]; assert.equal(!!t.always, d > 500, `${yr} ${g} ${kind}${offer} ${k} ${d} ${JSON.stringify(t)}`); } }
});
test('a lifetime gap under 1% is a tie, not a win', () => { const q = { yr: 3, kind: 'res', growth: 4 }, m = G.friends({ ...q, offer: 9000 }, CUR).need.sp, r = G.friends({ ...q, offer: m }, CUR); assert.equal(r.level.sp, true); assert.equal(r.level.mo, false); });
test('three friends: a basic pay revision helps both who stay, starts 8 years on, and never changes GP pay', () => {
  const q = { yr: 3, kind: 'res', offer: 9000, growth: 4 }, a = G.friends(q, CUR), b = G.friends({ ...q, rev: 5 }, CUR), c = G.friends({ ...q, rev: 10 }, CUR);
  assert.deepEqual(G.friends({ ...q, rev: 0 }, CUR).life, a.life); assert.ok(b.life.mo > a.life.mo && c.life.mo > b.life.mo && c.life.sp > b.life.sp); assert.ok(Math.abs(b.life.gp - a.life.gp) < 1);
  assert.ok(Math.abs(b.years[0].mo - a.years[0].mo) < 0.01); assert.ok(c.need.sp > b.need.sp && b.need.sp > a.need.sp);
});
test('staying that leads mid-career is reported, even when GP ends ahead', () => {
  let seen = 0; for (const rev of [0, 5, 10]) for (const yr of [3, 5, 8]) for (const g of [0, 2, 4]) for (const [kind, offer] of [['res', 9000], ['res', 12000], ['loc', 50], ['loc', 80]]) {
    const r = G.friends({ yr, kind, offer, growth: g, rev }, CUR); for (const k of ['mo', 'sp']) { let a = 0, low = 0; r.years.forEach((y, j) => { a += 12 * (y.gp - y[k]); if (j > 1 && a < -20000) low++; }); const t = r.over[k];
      if (t.always && low > 1) { seen++; assert.ok(t.dip || t.behind, `${rev} ${yr} ${g} ${kind}${offer} ${k}`); assert.ok(t.from > (t.dip || 0)); } if (t.always && !t.from) assert.ok(low === 0, `never led ${rev} ${yr} ${g} ${kind}${offer} ${k}`); } }
  assert.ok(seen > 0);
});
test('actual ringgit: flat GP pay gives level take-home, and the inflation setting changes nothing', () => {
  const y = G.friends({ yr: 3, kind: 'res', offer: 9000, growth: 0 }, CUR).years.map(x => x.gp).slice(0, -1); assert.ok(Math.max(...y) - Math.min(...y) < 60, `${Math.min(...y)} ${Math.max(...y)}`);
  assert.equal(need({ inf: 3 }), need({ inf: 0 }));
});
test('from pay to pocket: every line adds up and the tax agrees with the tax engine', () => {
  for (const [kind, offer] of [['res', 9000], ['res', 12000], ['loc', 50]]) { const r = G.friends({ yr: 3, kind, offer, growth: 0 }, CUR); for (const k of ['gp', 'mo']) { const a = r.first[k]; assert.ok(Math.abs(a.pay - a.kwsp - a.tax - a.perkeso - a.costs - a.net) < 0.01); assert.ok(Math.abs(a.net - r.years[0][k]) < 0.01); assert.ok(a.tax >= 0); } }
  const g = G.friends({ yr: 3, kind: 'res', offer: 9000, growth: 0 }, CUR); assert.equal(g.first.gp.kwsp, 990); assert.equal(g.first.gp.er, 1080);
  const full = T.assess(g.v, 2029, 108000, 990 * 12, 0, 12 * g.first.gp.perkeso).payable / 12, later = 9000 - 990 - g.first.gp.perkeso - 125 - g.years[5].gp; assert.ok(Math.abs(full - later) < 1, `${full} ${later}`);
});
test('tax-free elaun shown for the MO add up to pay less taxed pay; GP pay is all taxed', () => {
  for (const yr of [3, 5, 8]) { const { gp, mo } = G.friends({ yr, kind: 'res', offer: 9000, growth: 0 }, CUR).first, f = mo.free; assert.ok(Math.abs(f.itp + f.itk + f.bish + f.oncall - (mo.pay - mo.taxable)) < 0.02); assert.ok(Math.abs(gp.taxable - 9000) < 0.02); }
});
test('UD15 choice: only the specialist changes, from the UD15 age on', () => {
  for (const yr of [3, 5, 8]) { const q = { yr, kind: 'res', offer: 9000, growth: 4 }, a = G.friends(q, CUR), b = G.friends({ ...q, ud15: true }, CUR);
    assert.ok(!b.errors); assert.equal(b.life.mo, a.life.mo); assert.equal(b.life.gp, a.life.gp); assert.ok(b.life.sp > a.life.sp + 300000);
    const first = b.B.S.ledger.find(x => x.grade === 'UD15'); assert.ok(Math.abs((first.i - b.B.dob) / 12 - b.ud15Age) < 0.01); assert.ok(b.ud15Age > b.gazAge); assert.ok(!a.B.S.ledger.some(x => x.grade === 'UD15')); assert.ok(!b.A.S.ledger.some(x => x.grade === 'UD15')); }
});
test('elaun list: every elaun in the example is shown, none is missed', () => {
  for (const yr of [3, 5, 8]) for (const ud15 of [false, true]) { const r = G.friends({ yr, kind: 'res', offer: 9000, growth: 0, ud15 }, CUR); for (const [k, C] of [['mo', r.A], ['sp', r.B]]) { const x = C.S.ledger.find(z => z.i === C.dob + 12 * r.elaun.age + 6), e = r.elaun[k]; assert.ok(Math.abs(x.gross + x.oncall - x.basic - (e.itp + e.itk + e.itka + e.bip + e.bipk + e.bish + e.oncall)) < 0.02); assert.equal(e.bip > 0, k === 'sp'); } }
});
test('BIPK counts for KWSP in the example, as in the main calculator', () => {
  const v = G.junior(4, CUR); assert.equal(v.kw_bipk, true); const r = G.friends({ yr: 4, kind: 'loc', offer: 40, growth: 0 }, CUR); assert.equal(r.years[0].age, 29);
  const x = r.A.S.ledger.find(z => z.i === r.A.G.ret + 1); assert.ok(Math.abs(x.wage - (x.basic + x.itp + x.bish + x.bipk)) < 0.01); assert.equal(x.ee, M.kwspContrib(x.wage).ee);
});
