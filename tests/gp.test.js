// Go GP: pay needed to match staying (v2.67)
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../engine.js'), T = require('../tax.js'), G = require('../gp.js');
const CUR = 2026 * 12 + 11;
const doc = o => Object.assign({ dob: '1994-05-20', retAge: 60, retType: 'wajib', scheme: 'kwsp', appt: 'tetap', start: '2020-02-01', nonrec: 0, grade: 'UD12', sal: 6340, tpg: '0', kup: '', allow: 0, house: 'full', status: 'MO', autoPromo: true, gradeFrom: '2025-02', swe: '', gaz: '', c_bipk: true, bipkAmt: 750, c_bish: true, bishA: 'A', c_oc: true, ocEnd: 55, oc_aw: 4, gcr: 180, gcrEarly: 0, epf: 60000, vol: 0, inf: 3, rev: 0, revN: 8, pg: 0, life: 80, dMid: 5.75, kw_inc: true, kw_bish: true }, o);
const plan = o => Object.assign({ kind: 'loc', leaveAge: 33, hours: 45, off: 6, costs: 5000, kwsp: 11, growth: 0, side: 0, spec: false, plan: { trainAt: 7, trainYears: 4, gazettingYears: 1 } }, o);
const need = (v, o) => G.compare(doc(v), plan(o), CUR).needUnit;
const old = doc.bind(null, { scheme: 'pencen', dob: '1981-05-20', start: '2007-02-01', grade: 'UD14', sal: 10000, gradeFrom: '2019-02' });
test('staying is worth the same as in Stay or leave, both schemes', () => {
  for (const scheme of ['kwsp', 'pencen']) { const v = doc({ scheme }), P = M.project(v, scheme, 5.75, CUR), gv = P.earnPV - T.taxPV(T.byYear(P.ledger, v), CUR, 0.03) + P.lumpPV + P.paidPV; assert.ok(Math.abs(G.sum(G.stay(G.prepare(v, plan(), CUR), 0)) - gv) < 1, scheme); }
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
