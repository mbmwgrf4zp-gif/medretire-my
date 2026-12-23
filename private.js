/* MedRetire MY: Go Private (v2.75). Stay in government, go private now, or go private later, for a gazetted specialist.
 * Runs scenarios only. Every pay, pension, KWSP, PERKESO and tax rule comes from engine.js and tax.js.
 * Actual ringgit, no inflation adjustment (owner's decision). All KWSP is counted on one common date for all paths.
 * Hospital fees are the doctor's own business income, also through a Sdn Bhd [134]. No market pay is built in.
 * Not modelled: patient volumes, mixed salary and fees, repayable guarantees, business losses set against other income,
 * capital allowances, company tax, survivor pension.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./tax.js'), require('./sim.js'), require('./gp.js'));
  else root.MRPV = factory(root.MR, root.MRTax, root.MRSim, root.MRGP);
})(typeof self !== 'undefined' ? self : this, function (MR, MRTax, MRSim, MRGP) {
  'use strict';
  const num = x => (Number.isFinite(+x) ? +x : 0), pos = x => Math.max(0, num(x)), blank = x => x === '' || x == null;
  const sum = f => f.reduce((t, x) => t + x, 0), ym = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
  const MAXPAY = 1000000;
  const DEF = { kind: 'emp', later: 5, early: false, pay: '', costs: 0, stopAge: 60, slow: 0, slowPct: 50, late: 0, unpaid: 0, floor: 0, floorM: 0, growth: 0, cap: '', setup: 0, vol: 0, fpp: 0, side: 0, hP: '', hG: '', bonds: [] };
  // Impossible entries are refused with a reason, never changed quietly
  const LIM = {
    pay: [0, MAXPAY, 'Monthly pay must be from RM0 to RM1,000,000.'], costs: [0, 5000000, 'Yearly costs must be from RM0 to RM5,000,000.'], stopAge: [60, 70, 'The age you stop work must be from 60 to 70.'],
    later: [1, 25, 'Years to wait must be from 1 to 25.'], slow: [0, 24, 'Slow start must be from 0 to 24 months.'], slowPct: [0, 100, 'Slow start pay must be from 0% to 100%.'], late: [0, 12, 'Payment delay must be from 0 to 12 months.'],
    unpaid: [0, 100, 'Fees never paid must be from 0% to 100%.'], floor: [0, MAXPAY, 'Minimum guaranteed pay must be from RM0 to RM1,000,000.'], floorM: [0, 120, 'Guarantee must last from 0 to 120 months.'],
    growth: [-5, 10, 'Yearly rises must be from -5% to 10%.'], cap: [0, MAXPAY, 'The pay limit must be from RM0 to RM1,000,000.'], setup: [0, 5000000, 'Set-up cost must be from RM0 to RM5,000,000.'], vol: [0, 100000, 'Own KWSP saving must be from RM0 to RM100,000 a month.'],
    fpp: [0, 200000, 'FPP must be from RM0 to RM200,000 a month.'], side: [0, 200000, 'Side locum must be from RM0 to RM200,000 a month.'], hP: [1, 100, 'Private hours a week must be from 1 to 100.'], hG: [1, 100, 'Government hours a week must be from 1 to 100.'] };
  const WHOLE = ['stopAge', 'later', 'slow', 'late', 'floorM'];
  function check(o) {
    const e = Object.keys(LIM).filter(k => { if (blank(o[k])) return false; const x = +o[k]; return !(x >= LIM[k][0] && x <= LIM[k][1]) || (WHOLE.includes(k) && !Number.isInteger(x)); }).map(k => LIM[k][2]);
    if (!['emp', 'own'].includes(o.kind)) e.unshift('Choose salary or own fees. Your contract says which.');
    if (!blank(o.cap) && !blank(o.pay) && +o.cap < +o.pay) e.push('The pay limit must not be below the starting pay.');
    return e;
  }

  function prepare(v0, o0, cur) {
    const o = Object.assign({}, DEF, o0); for (const k in DEF) if (k !== 'kind' && blank(o[k])) o[k] = ['pay', 'cap', 'hP', 'hG'].includes(k) ? null : DEF[k];
    const bad = check(o); if (bad.length) return { errors: bad };
    // Screen values arrive as text: make every amount a number once, here
    for (const k in DEF) if (typeof o[k] === 'string' && k !== 'kind') o[k] = +o[k];
    const B = MRGP.base(v0), vs = B.v, dob = MR.idxOf(String(vs.dob).slice(0, 7)), day = +String(vs.dob).slice(8, 10) || 1, A = +o.leaveAge, ra = +vs.retAge;
    if (dob === null) return { errors: ['Enter your date of birth in your details.'] };
    if (!(A > (cur - dob) / 12) || !(A < ra) || !Number.isInteger(A)) return { errors: [`Choose a leaving age after your age now and before ${ra}.`] };
    const pen = vs.scheme === 'pencen';
    if (o.early && !pen) return { errors: ['Optional retirement with a pension is only for the pension scheme.'] };
    if (o.early && A < 40) return { errors: ['Optional retirement needs age 40 or over.'] };
    const errOf = v => MR.validate(v, cur).filter(w => w.lvl === 'error').map(w => w.msg), div = num(vs.dMid);
    const e0 = errOf(vs); if (e0.length) return { errors: e0 };
    const S = MR.project(vs, vs.scheme, div, cur);
    const go = (age, early) => { const v = Object.assign({}, vs, { retType: early ? 'pilihan' : 'letak', retAge: age }), e = errOf(v); if (e.length) return { errors: e };
      const P = MR.project(v, vs.scheme, div, cur); if (early && !P.pensionOk) return { errors: ['Optional retirement needs at least 10 years of pensionable service by then.'] };
      if (!P.ledger.some(x => !x.after)) return { errors: ['That is less than a month away. Choose a later leaving age.'] };
      const bs = (o.bonds || []).filter(b => MR.idxOf(b.start) !== null && +b.years > 0); return { v, P, ret: P.ret, age, early, bond: bs.length ? MR.bondDamages(bs, P.ret).total : 0 }; };
    const now = go(A, o.early); if (now.errors) return now;
    const cAge = A + o.later, lt = cAge < ra ? go(cAge, o.early) : null, stop = dob + 12 * o.stopAge, i60 = dob + 720;
    // The other way of leaving, for pension-scheme doctors
    const alt = pen && A >= 40 ? go(A, !o.early) : null;
    const T = Math.max(S.ret, i60, stop), end = Math.max(T + 1, dob + 12 * (num(vs.life) || 80), stop + o.late + 2);
    const frac = i => { const n = new Date(Date.UTC(Math.floor(i / 12), i % 12 + 1, 0)).getUTCDate(); return (Math.min(day, n) - 1) / n; };
    return { o, vs, S, dob, cur, r: div / 100, i60, stop, T, end, frac, pen, now, later: lt && !lt.errors ? lt : null, alt: alt && !alt.errors ? alt : null, notes: B.notes, isSP: MRGP.isSP(v0, cur) };
  }

  const blankPath = C => { const n = C.end - C.cur - 1, z = () => new Array(n).fill(0); return { work: z(), lump: z(), pension: z(), kwsp: z() }; };
  const put = (C, a, i, x) => { const k = i - C.cur - 1; if (k >= 0 && k < a.length) a[k] += x; };
  const total = p => p.work.map((x, k) => x + p.lump[k] + p.pension[k] + p.kwsp[k]);
  // FPP and side locum while in government: taxed, in every path until each one leaves
  const extras = (C, rows) => { const a = pos(C.o.fpp) + pos(C.o.side); return a ? rows.map(x => (x.after ? x : Object.assign({}, x, { oncall: x.oncall + a }))) : rows; };
  const taxOf = y => y.tax.payable + y.tax.zakat;
  function government(C, p, P, rows) { // pay from work before tax, and what is paid on or after leaving
    for (const x of rows) { put(C, p.work, x.i, x.gross + x.oncall + (x.arrears || 0) - x.ee - (x.socso || 0) - x.vol); put(C, p.lump, x.i, (x.lump || 0) + (x.lenc || 0)); }
    put(C, p.lump, P.ret, P.grat + P.gcr);
    if (P.pensionOk) { let pm = P.pension; const p0 = C.dob + 12 * P.payFrom; for (let i = p0; i < C.end; i++) { if (i > p0 && (i - p0) % 12 === 0) pm *= 1 + pos(C.vs.pg) / 100; put(C, p.pension, i, pm); } }
  }
  function stay(C) {
    if (C.stay) return C.stay;
    const p = blankPath(C), rows = extras(C, C.S.ledger), tax = {};
    government(C, p, C.S, rows);
    for (const y of MRTax.byYear(rows, C.vs)) y.is.forEach(i => { tax[i] = taxOf(y) / y.months; put(C, p.work, i, -tax[i]); });
    put(C, p.kwsp, C.T, C.S.bal * Math.pow(1 + C.r, (C.T - C.S.ret) / 12));
    return C.stay = Object.assign(p, { tax, rows });
  }
  // What the hospital pays for month n of private work (n = 0 is the first): earned = what the month is worth (taxed), paid now, paid late.
  function month(o, m, n, fr) {
    let p = m * Math.pow(1 + o.growth / 100, Math.floor(n / 12)); if (o.cap !== null && o.growth > 0) p = Math.max(m, Math.min(p, +o.cap));
    if (n < o.slow) p *= o.slowPct / 100;
    if (o.kind === 'emp') return { earned: p * fr, now: p * fr, late: 0, unpaid: 0 };
    const fee = p * (1 - o.unpaid / 100), fl = n < o.floorM ? pos(o.floor) : 0, up = Math.min(fee, fl) + Math.max(0, fl - fee); // a guarantee is a minimum, never added to the fees
    return { earned: Math.max(fee, fl) * fr, now: (o.late ? up : Math.max(fee, fl)) * fr, late: (o.late ? Math.max(0, fee - fl) : 0) * fr, unpaid: (p - fee) * fr };
  }
  function leave(C, W, m, over) {
    const o = Object.assign({}, C.o, over), stop = C.dob + 12 * o.stopAge, p = blankPath(C), gov = extras(C, W.P.ledger), rows = {}, st = stay(C), own = o.kind === 'own', biz = {}, use = {}, vol = {};
    government(C, p, W.P, gov); gov.forEach(x => { rows[x.i] = Object.assign({}, x); const y = Math.floor(x.i / 12); vol[y] = (vol[y] || 0) + (x.vol || 0); });
    { const y = Math.floor(C.cur / 12); vol[y] = (vol[y] || 0) + pos(C.vs.volYtd); }
    put(C, p.lump, W.ret, -W.bond); put(C, p.work, W.ret, -pos(o.setup));
    let bal = W.P.bal, acc = 0; const priv = [];
    for (let i = W.ret, n = 0; i <= stop; i++, n++) {
      const fr = (i === stop ? C.frac(i) : 1) - (i === W.ret ? C.frac(i) : 0); if (fr <= 0) { n--; continue; }
      const y = Math.floor(i / 12), q = month(o, m, n, fr), cost = pos(o.costs) / 12 * fr; let ee = 0, er = 0, so = 0;
      if (!own) { const c = i >= C.i60 ? MR.kwspContrib60(q.now) : MR.kwspContrib(q.now); ee = c.ee; er = c.er; if (i < C.i60) so = MR.socsoAct4(q.now).ee + MR.eisAct800(q.now).ee; }
      const vo = Math.max(0, Math.min(pos(o.vol) * fr, MR.VOL_CAP - (vol[y] || 0))); vol[y] = (vol[y] || 0) + vo;
      put(C, p.work, i, q.now - ee - so - vo - cost); if (q.late) put(C, p.work, i + o.late, q.late);
      const x = rows[i] = rows[i] || { i, gross: 0, taxable: 0, oncall: 0, ocEx: 0, ee: 0, socso: 0, vol: 0 }; if (x.taxable == null) x.taxable = x.gross;
      x.ee += ee; x.socso = (x.socso || 0) + so; x.vol += vo; if (own) { biz[y] = (biz[y] || 0) + q.earned - cost; (use[y] = use[y] || []).push(i); } else { x.taxable += q.now; x.gross += q.now; }
      priv.push({ i, n, fr, pay: q.earned, now: q.now, late: q.late, unpaid: q.unpaid, ee, er, so, vol: vo, cost });
      const c = ee + er + vo; bal += c; acc += (i === W.ret && C.frac(i) > 0 ? c : bal) * C.r / 12; if (i % 12 === 11) { bal += acc; acc = 0; }
    }
    // Own fees: one profit figure a year. A loss is not set against other income (not modelled), so it counts as no profit.
    let loss = false; for (const y in biz) { if (biz[y] < 0) loss = true; const a = Math.max(0, biz[y]) / use[y].length; use[y].forEach(i => { rows[i].taxable += a; rows[i].gross += a; }); }
    // One assessment a year for all income. In the leaving year, months before leaving keep the tax they would have had by staying.
    const list = Object.values(rows).sort((a, b) => a.i - b.i), tax = {}, works = new Set(priv.map(x => x.i));
    for (const y of MRTax.byYear(list, W.v)) { const pre = y.is.filter(i => i < W.ret), post = y.is.filter(i => i >= W.ret && works.has(i)); let t = taxOf(y);
      if (post.length) { pre.forEach(i => { tax[i] = st.tax[i] || 0; t -= tax[i]; }); post.forEach(i => tax[i] = t / post.length); } else y.is.forEach(i => tax[i] = t / y.is.length); }
    for (const i in tax) put(C, p.work, +i, -tax[i]);
    put(C, p.kwsp, C.T, (bal + acc) * Math.pow(1 + C.r, Math.max(0, C.T - stop) / 12));
    return Object.assign(p, { tax, rows: list, priv, loss });
  }
  // One settled year of private work: no slow start, no delay. Also gives the pay-to-pocket lines.
  function steady(C, m, year) {
    const o = C.o, own = o.kind === 'own', pay = own ? m * (1 - o.unpaid / 100) : m, c = own ? { ee: 0, er: 0 } : MR.kwspContrib(m), so = own ? 0 : MR.socsoAct4(m).ee + MR.eisAct800(m).ee, vol = Math.min(12 * pos(o.vol), MR.VOL_CAP), cost = pos(o.costs) / 12;
    const t = MRTax.assess(C.vs, year, own ? Math.max(0, 12 * (pay - cost)) : 12 * pay, 12 * c.ee, vol, 12 * so), tax = (t.payable + t.zakat) / 12;
    return { pay, billed: m, kwsp: c.ee + vol / 12, er: c.er, perkeso: so, costs: cost, tax, net: pay - c.ee - vol / 12 - so - cost - tax };
  }
  function solve(f, target) { // smallest amount that reaches the target; f never falls as pay rises, apart from small KWSP steps
    if (f(0) >= target) return 0; let lo = 0, hi = 20000; while (f(hi) < target) { lo = hi; hi *= 2; if (hi > MAXPAY) { if (lo >= MAXPAY || f(MAXPAY) < target) return null; hi = MAXPAY; break; } }
    for (let k = 0; k < 40 && hi - lo > 5; k++) { const q = (lo + hi) / 2; if (f(q) < target) lo = q; else hi = q; }
    let x = Math.ceil(hi / 100) * 100; for (let k = 0; k < 20 && f(x) < target; k++) x += 100; return x; // the rounded figure shown is itself checked
  }
  const needLife = (C, W, over) => { const S = sum(total(stay(C))); return solve(m => sum(total(leave(C, W, m, over))), S); };

  function compare(v0, o0, cur) {
    const C = prepare(v0, o0, cur); if (C.errors) return C;
    const o = C.o, st = stay(C), k0 = C.now.ret - cur, year = Math.max(2026, Math.floor(C.now.ret / 12) + 1), kS = C.S.ret - cur - 1;
    const avg = (a, k, n, lim) => { const s = a.slice(k, Math.min(k + n, lim == null ? a.length : lim)); return s.length ? sum(s) / s.length : 0; };
    const stayNet = avg(st.work, k0, 12, kS), need = needLife(C, C.now), keep = solve(m => steady(C, m, year).net, stayNet), given = o.pay !== null, m = given ? +o.pay : need;
    const out = { C, need, keep, given, m, stayNet, year, notes: C.notes, needAlt: C.alt ? needLife(C, C.alt) : null, needLater: C.later ? needLife(C, C.later) : null };
    const parts = p => { const w = sum(p.work), l = sum(p.lump), n = sum(p.pension), k = sum(p.kwsp); return { work: w, lump: l, pension: n, kwsp: k, total: w + l + n + k }; };
    // Government pay to pocket, monthly average over the first year after the leaving date
    { const R = st.rows.filter(x => !x.after && x.i > C.now.ret && x.i <= C.now.ret + 12 && x.i < C.S.ret), t = f => sum(R.map(f)) / R.length;
      out.gov = { gaji: t(x => x.gross), oncall: t(x => x.ocEx || 0), extra: t(x => x.oncall - (x.ocEx || 0)), kwsp: t(x => x.ee + x.vol), er: t(x => x.er), perkeso: t(x => x.socso || 0), tax: t(x => st.tax[x.i] || 0), taxable: t(x => (x.taxable != null ? x.taxable : x.gross) + x.oncall - (x.ocEx || 0)) };
      out.gov.pay = out.gov.gaji + out.gov.oncall + out.gov.extra; out.gov.net = out.gov.pay - out.gov.kwsp - out.gov.perkeso - out.gov.tax; }
    out.paths = { stay: parts(st) };
    if (m === null) return out;
    const now = leave(C, C.now, m), lat = C.later ? leave(C, C.later, m) : null, run = p => { const a = total(p), b = total(st); let t = 0; return a.map((x, k) => t += x - b[k]); };
    out.priv = steady(C, m, year); out.paths.now = parts(now); if (lat) out.paths.later = parts(lat);
    const kW = C.stop - cur - 1, first = now.work.slice(k0, k0 + 12), w24 = now.work.slice(k0, Math.min(k0 + 24, kW));
    out.first = { y1: avg(now.work, k0, 12, kW), y3: k0 + 36 <= kW ? avg(now.work, k0 + 24, 12, kW) : null, y5: k0 + 60 <= kW ? avg(now.work, k0 + 48, 12, kW) : null, worst: Math.min(...w24), noCash: first.filter(x => x <= 0).length, below: first.filter((x, j) => x < st.work[k0 + j] - 1).length };
    out.gap = run(now); out.track = MRGP.track(out.gap, { G: { ret: C.now.ret }, cur, dob: C.dob }); if (lat) { out.gapLater = run(lat); out.trackLater = MRGP.track(out.gapLater, { G: { ret: C.later.ret }, cur, dob: C.dob }); }
    out.level = Math.abs(out.paths.now.total - out.paths.stay.total) < 0.01 * out.paths.stay.total; // within 1% of a lifetime is a tie
    // Take-home from work by age, and the running totals
    const age0 = C.now.age, ageK = a => C.dob + 12 * a - cur - 1, lim = Math.max(kS, kW); out.years = [];
    for (let a = age0; ageK(a) + 12 <= lim + 1; a++) { const k = ageK(a), g = (p, e) => (k + 12 <= e + 1 ? avg(p.work, Math.max(0, k), 12, e) : null); out.years.push({ age: a, stay: g(st, kS), now: g(now, kW), later: lat ? g(lat, kW) : null }); }
    out.at = [1, 5, 10].map(n => ({ n, gap: k0 - 1 + 12 * n < kW ? out.gap[k0 - 1 + 12 * n] : null })).filter(x => x.gap !== null);
    out.loss = now.loss || (lat && lat.loss); out.unpaidLate = sum(now.priv.map(x => x.unpaid)); out.waiting = o.late && o.kind === 'own' ? sum(now.priv.slice(0, o.late).map(x => x.late)) : 0;
    if (o.hP !== null) out.perHour = { priv: out.priv.net * 12 / 52 / o.hP, gov: o.hG !== null ? out.gov.net * 12 / 52 / o.hG : null };
    // What could go wrong: the same plan with one thing changed. Lifetime result against staying.
    const S = out.paths.stay.total, d = (over, mm) => sum(total(leave(C, C.now, mm == null ? m : mm, over))) - S;
    out.what = [['base', d({})], ['less', d({}, m * 0.8)], ['slow', d({ slow: 12, slowPct: 50 })]].concat(o.kind === 'own' ? [['unpaid', d({ unpaid: Math.min(100, o.unpaid + 10) })]] : []).concat([['rise', d({ growth: 2 })]]);
    if (o.stopAge > 60) out.what.push(['sixty', d({ stopAge: 60 })]);
    return out;
  }

  // Example specialist, never the user's own details: 45, UD14, gazetted 8 years ago, 4 active weekday calls a month
  function example(o, cur) {
    const pen = o.scheme === 'pencen', st = cur - 12 * 19 + 1, v = Object.assign({}, MRSim.profile({ path: 'MO', oc: 4, scheme: o.scheme || 'pencen' }, st).v, { dob: ym(cur - 540 - 0) + '-01', start: ym(st) + '-01', scheme: o.scheme || 'pencen', grade: 'UD14', gradeFrom: ym(cur - 60), sal: 10500, tpg: '0', status: 'SP', swe: '', gaz: ym(cur - 96), hoEnd: '', epf: pen ? 120000 : 450000, ocEnd: 55, retType: 'wajib', retAge: 60, appt: 'tetap' });
    if (o.ud15) v.p_UD15 = ym(cur + 36);
    return v;
  }
  return { compare, prepare, check, stay, leave, month, steady, solve, needLife, total, example, isSP: MRGP.isSP, DEF };
});
