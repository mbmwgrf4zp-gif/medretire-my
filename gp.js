/* MedRetire MY: what full-time GP work must pay to match staying in government (v2.67).
 * Calls only engine.js and tax.js; no pay or tax rule lives here. Typical rates shown on the page are the owner's report, never used in the sums.
 * Both paths run from next month to the "plan to" age, after tax, in today's money, and stop work on the same date.
 * KWSP is counted when all of it can be withdrawn (60, or on leaving work if later) on both paths, so neither gains from timing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./tax.js'), require('./sim.js'));
  else root.MRGP = factory(root.MR, root.MRTax, root.MRSim);
})(typeof self !== 'undefined' ? self : this, function (MR, MRTax, MRSim) {
  'use strict';
  const pos = x => Math.max(0, Number.isFinite(+x) ? +x : 0), WK = 52;
  const ym = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;

  // The staying doctor. Locum typed elsewhere in the app is taken out and handled here (o.side), so it can't count twice.
  function base(v0) {
    const v = Object.assign({}, v0, { xcl: [], inc_loc: '', inc_fpp: '', incY: '', inc_carry: false, ex: (Array.isArray(v0.ex) ? v0.ex : []).filter(e => MR.exKind(e) !== 'loc') }), notes = [];
    if ((v.appt || 'tetap') !== 'tetap') { Object.assign(v, { appt: 'tetap', scheme: 'kwsp', retType: 'wajib', retAge: 60 }); notes.push('contract'); }
    else if (v.retType === 'letak' || v.retType === 'tamat') Object.assign(v, { retType: 'wajib', retAge: 60 });
    return { v, notes };
  }
  const isSP = (v, cur) => MR.statusAt(v, cur) === 'SP';
  // Specialist switch. On: keep the dates already in the profile, or build them from the training plan. Off: stay a medical officer.
  function withSpec(v, o, cur) {
    if (isSP(v, cur)) return v;
    const g = MR.idxOf(v.gaz);
    if (!o.spec) return Object.assign({}, v, { gaz: '', swe: '', status: v.status === 'HO' ? 'HO' : 'MO', p_UD15: '', p_VK7: '', p_VK6: '', p_VK5: '' });
    if (g !== null && g > cur) return v;
    const P = o.plan || {}, st = MR.idxOf(String(v.start).slice(0, 7)), a = Math.max(cur + 1, (st === null ? cur : st) + Math.round(12 * pos(P.trainAt))), b = a + Math.round(12 * pos(P.trainYears)), gz = b + Math.round(12 * pos(P.gazettingYears));
    return Object.assign({}, v, { swe: ym(b), gaz: ym(gz) });
  }

  function prepare(v0, o, cur) {
    const B = base(v0), vs = withSpec(B.v, o, cur), dob = MR.idxOf(String(vs.dob).slice(0, 7)), day = +String(vs.dob).slice(8, 10) || 1;
    const vg = Object.assign({}, vs, { retType: o.early ? 'pilihan' : 'letak', retAge: +o.leaveAge });
    const age = (cur - dob) / 12;
    if (!(+o.leaveAge > age) || !(+o.leaveAge < +vs.retAge)) return { errors: [`Choose a leaving age after your age now and before ${vs.retAge}.`] };
    const errs = [vs, vg].flatMap(x => MR.validate(x, cur).filter(w => w.lvl === 'error').map(w => w.msg));
    if (errs.length) return { errors: [...new Set(errs)] };
    const div = +vs.dMid || 0, S = MR.project(vs, vs.scheme, div, cur), G = MR.project(vg, vg.scheme, div, cur);
    const inf = pos(vs.inf) / 100, r = div / 100, i60 = dob + 720, T = Math.max(S.ret, i60), end = Math.max(T + 1, dob + pos(vs.life || 80) * 12);
    const pv = i => Math.pow(1 + inf, -(i - cur) / 12), frac = i => { const y = Math.floor(i / 12), n = new Date(Date.UTC(y, i % 12 + 1, 0)).getUTCDate(); return (Math.min(day, n) - 1) / n; };
    const bonds = (o.bonds || []).filter(b => MR.idxOf(b.start) !== null && +b.years > 0), bond = bonds.length ? MR.bondDamages(bonds, G.ret).total : 0;
    return { vs, vg, S, G, dob, cur, inf, r, i60, T, end, pv, frac, bond, notes: B.notes, o };
  }
  // Monthly after-tax cash in today's money, index 0 = next month
  function flows(C, ledger, v, P, kw, pension, extra) {
    const f = new Array(C.end - C.cur).fill(0), put = (i, a) => { const k = i - C.cur - 1; if (k >= 0 && k < f.length) f[k] += a * C.pv(i); };
    for (const y of MRTax.byYear(ledger, v)) { const per = (y.tax.payable + y.tax.zakat) / y.months; y.is.forEach(i => put(i, -per)); }
    for (const x of ledger) put(x.i, x.gross + x.oncall + (x.arrears || 0) + (x.lump || 0) + (x.lenc || 0) - x.ee - (x.socso || 0) - x.vol);
    put(P.ret, P.grat + P.gcr); put(C.T, kw); if (extra) put(P.ret, extra);
    if (pension) { let pm = P.pension; const p0 = C.dob + P.payFrom * 12; for (let i = p0; i < C.end; i++) { if (i > p0 && (i - p0) % 12 === 0) pm *= 1 + pos(v.pg) / 100; put(i, pm); } }
    return f;
  }
  const sum = f => f.reduce((t, x) => t + x, 0);
  // Part-time locum while in government, on both paths until each leaves. Same yearly rise as the GP pay, taxed with the rest.
  const side = (C, ledger, g) => { const a = pos(C.o.side); return ledger.map(x => { if (!a || x.after) return x; const m = a * Math.pow(1 + g, Math.floor((x.i - C.cur - 1) / 12)); return Object.assign({}, x, { oncall: x.oncall + m }); }); };
  const stay = (C, g) => flows(C, side(C, C.S.ledger, g), C.vs, C.S, C.S.at60, C.S.pensionOk);

  // GP path at a starting pay of m a month (averaged over the year for locum, after weeks off)
  function leave(C, m, g) {
    const o = C.o, res = o.kind === 'res', rows = {}, kwp = pos(o.kwsp) / 100; let kw = C.G.at60;
    side(C, C.G.ledger, g).forEach(x => rows[x.i] = x);
    let used = {}; const take = [];
    for (let i = C.G.ret; i <= C.S.ret; i++) {
      const fr = (i === C.S.ret ? C.frac(i) : 1) - (i === C.G.ret ? C.frac(i) : 0); if (fr <= 0) continue;
      const pay = m * Math.pow(1 + g, Math.floor((i - C.G.ret) / 12)) * fr, cost = pos(o.costs) / 12 * Math.pow(1 + C.inf, Math.floor((i - C.cur) / 12)) * fr;
      let ee = 0, er = 0, vol = 0, so = 0;
      if (res) { const c = MR.kwspContrib(pay); ee = c.ee; er = c.er; so = MR.socsoAct4(pay).ee; }
      else { const y = Math.floor(i / 12); vol = Math.min(pay * kwp, MR.VOL_CAP - (used[y] || 0)); used[y] = (used[y] || 0) + vol; }
      kw += (ee + er + vol) * Math.pow(1 + C.r, Math.max(0, C.T - i) / 12);
      const x = rows[i] || { i, gross: 0, taxable: 0, oncall: 0, ocEx: 0, ee: 0, socso: 0, vol: 0 }, t0 = x.taxable != null ? x.taxable : x.gross;
      // Locum: yearly practice costs come off taxable business income. Resident: costs are paid, but not deducted here.
      rows[i] = Object.assign({}, x, { gross: x.gross + pay - cost, taxable: t0 + Math.max(0, res ? pay : pay - cost), ee: x.ee + ee, socso: (x.socso || 0) + so, vol: x.vol + vol });
    }
    return flows(C, Object.values(rows).sort((a, b) => a.i - b.i), C.vg, C.G, kw, C.G.pensionOk, -C.bond);
  }
  // Starting pay a month that makes the two lifetimes equal
  function required(C, g) {
    const S = sum(stay(C, g)); let lo = 0, hi = 5000;
    if (sum(leave(C, 0, g)) >= S) return 0;
    while (sum(leave(C, hi, g)) < S) { hi *= 2; if (hi > 640000) return null; }
    for (let k = 0; k < 40 && hi - lo > 0.5; k++) { const q = (lo + hi) / 2; if (sum(leave(C, q, g)) < S) lo = q; else hi = q; }
    return hi;
  }
  const hoursYear = o => pos(o.hours) * Math.max(1, WK - pos(o.off));
  const perHour = (o, m) => m * 12 / hoursYear(o);

  function compare(v0, o, cur) {
    const C = prepare(v0, o, cur); if (C.errors) return C;
    const res = o.kind === 'res', g = Math.max(-0.05, (+o.growth || 0) / 100), need = required(C, g), unit = m => m === null ? null : res ? m : perHour(o, m);
    // What people usually do: today's gaji and on-call, over full weeks, with no weeks off, KWSP, pension or future rises.
    const x0 = C.S.ledger[0], today = x0.gross + x0.oncall, naive = res ? today : today * 12 / (pos(o.hours) * WK);
    const offer = pos(o.offer), m = offer ? (res ? offer : offer * hoursYear(o) / 12) : need;
    const out = { C, need, needUnit: unit(need), today, naive, growths: [...new Set([0, 2, 4])].map(p => ({ p, u: unit(p / 100 === g ? need : required(C, p / 100)) })), offer, res, notes: C.notes, bond: C.bond };
    // Hours a week needed at the offered hourly rate, with the same weeks off
    if (!res && offer && need !== null) out.hoursNeed = need * 12 / (offer * Math.max(1, WK - pos(o.off)));
    if (m === null) return out;
    const fs = stay(C, g), fg = leave(C, m, g), gap = []; let a = 0; fs.forEach((x, k) => { a += fg[k] - x; gap.push(a); });
    const k0 = C.G.ret - cur - 1, ahead = n => { const k = k0 + n * 12 - 1; return k < gap.length && C.G.ret + n * 12 <= C.S.ret ? gap[k] : null; };
    const net = (f, k) => { const s = f.slice(k, k + 12); return s.length ? sum(s) / s.length : 0; };
    let last = -1; gap.forEach((x, k) => { if (x > 500) last = k; });
    const real = gap.filter(x => x > 500).length >= 12; // under a year ahead is only the overlap in the leaving month
    Object.assign(out, { m, gap, total: gap[gap.length - 1], stayTotal: sum(fs), gpTotal: sum(fg), marks: [5, 10, 20].map(n => ({ n, gap: ahead(n) })).filter(x => x.gap !== null),
      first: { stay: net(fs, k0 + 1), gp: net(fg, k0 + 1) }, over: real && last < gap.length - 1 ? (cur + 2 + last - C.dob) / 12 : null, everAhead: real });
    return out;
  }
  // Three friends (v2.69): example juniors, never the user's own details. All start as house officers at 25 on the KWSP scheme.
  // At yr years of service one leaves for GP, one stays an MO, one specialises. Pay so far comes from the Career Explorer (sim.js).
  function junior(yr, cur) {
    const k = yr - 1, st = cur - 12 * k, sim = MRSim.simulate({ path: 'MO', oc: 4, scheme: 'kwsp' }, cur), L = MR.project(sim.v, 'kwsp', 5.75, cur - 1).ledger, at = i => L.find(r => r.i === cur + i), x = at(12 * k);
    const v = Object.assign({}, MRSim.profile({ path: 'MO', oc: 4, scheme: 'kwsp' }, st).v, { grade: x.grade, sal: x.basic, tpg: String(x.tpg), status: 'MO', hoEnd: '', epf: at(12 * k - 1).bal });
    const f = L.filter(r => r.i <= cur + 12 * k && r.grade === x.grade)[0]; v.gradeFrom = ym(st + f.i - cur);
    return v;
  }
  function friends(o, cur) {
    const yr = o.yr, v = junior(yr, cur), g = (+o.growth || 0) / 100, trainAt = Math.max(5, yr), plan = { trainAt, trainYears: 4, gazettingYears: 1 };
    const q = Object.assign({ hours: 45, off: 6, costs: 1500, kwsp: 11, side: 0 }, o, { leaveAge: 25 + yr, plan }), m = q.kind === 'res' ? q.offer : q.offer * hoursYear(q) / 12;
    const A = prepare(v, Object.assign({}, q, { spec: false }), cur), B = prepare(v, Object.assign({}, q, { spec: true }), cur); if (A.errors || B.errors) return { errors: A.errors || B.errors };
    const fl = { gp: leave(A, m, g), mo: stay(A, g), sp: stay(B, g) }, k0 = A.G.ret - cur - 1, n = Math.floor((A.S.ret - A.G.ret) / 12), years = [];
    for (let j = 0; j < n; j++) { const r = { age: 25 + yr + j }; for (const k in fl) r[k] = sum(fl[k].slice(k0 + 12 * j, k0 + 12 * j + 12)) / 12; years.push(r); }
    // From the leaving month on. The MO's money before then is taken off all three, so the leaving year's tax stays with whoever pays it.
    const life = {}, pre = sum(fl.mo.slice(0, k0)); for (const k in fl) life[k] = sum(fl[k]) - pre;
    // Age from which the friend who stayed has had more in total, for good; null if the GP was never really ahead (under a year).
    const over = k => { let a = 0, last = -1, c = 0; fl.gp.forEach((x, i) => { a += x - fl[k][i]; if (a > 500) { last = i; c++; } }); return c < 12 ? { never: true } : last === fl.gp.length - 1 ? { always: true } : { age: (cur + 2 + last - A.dob) / 12 }; };
    const unit = x => x === null ? null : q.kind === 'res' ? x : perHour(q, x);
    return { v, years, life, over: { mo: over('mo'), sp: over('sp') }, need: { mo: unit(required(A, g)), sp: unit(required(B, g)) }, leaveAge: 25 + yr, trainAge: 25 + trainAt, gazAge: 25 + trainAt + 5, monthly: m, A, B };
  }
  return { friends, junior, compare, prepare, stay, leave, required, sum, isSP };
});
