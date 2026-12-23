/* MedRetire MY: what full-time GP work must pay to match staying in government (v2.67).
 * Calls only engine.js and tax.js; no pay or tax rule lives here. Typical rates shown on the page are the owner's report, never used in the sums.
 * Both paths run from next month to the "plan to" age, after tax, and stop work on the same date.
 * Actual ringgit throughout (v2.72, owner's decision): no inflation adjustment, and yearly costs stay as entered.
 * KWSP is counted when all of it can be withdrawn (60, or on leaving work if later) on both paths, so neither gains from timing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./tax.js'), require('./sim.js'));
  else root.MRGP = factory(root.MR, root.MRTax, root.MRSim);
})(typeof self !== 'undefined' ? self : this, function (MR, MRTax, MRSim) {
  'use strict';
  const pos = x => Math.max(0, Number.isFinite(+x) ? +x : 0), WK = 52;
  const ym = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;

  // The staying doctor. FPP is left out everywhere (claims, yearly estimate and payslip lines). Locum typed elsewhere in the app is taken out and handled here (o.side), so it can't count twice.
  function base(v0) {
    const v = Object.assign({}, v0, { xcl: [], inc_loc: '', inc_fpp: '', incY: '', inc_carry: false, ex: (Array.isArray(v0.ex) ? v0.ex : []).filter(e => !MR.exKind(e)) }), notes = [];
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

  // Refuse impossible entries instead of quietly changing them
  const LIMITS = { hours: [1, 100, 'Hours a week must be from 1 to 100.'], off: [0, 51, 'Weeks not working must be from 0 to 51.'], costs: [0, 500000, 'Yearly costs must be from RM0 to RM500,000.'], kwsp: [0, 100, 'KWSP saving must be from 0% to 100%.'], growth: [-5, 10, 'GP pay rises must be from -5% to 10% a year.'], side: [0, 100000, 'Part-time locum must be from RM0 to RM100,000 a month.'] };
  function check(o) {
    const e = Object.keys(LIMITS).filter(k => { if (o.kind === 'res' && ['hours', 'off', 'kwsp'].includes(k)) return false; const x = o[k] == null || o[k] === '' ? (k === 'hours' ? NaN : 0) : +o[k]; return !(x >= LIMITS[k][0] && x <= LIMITS[k][1]); }).map(k => LIMITS[k][2]);
    const top = o.kind === 'res' ? 200000 : 1000, f = o.offer == null || o.offer === '' ? 0 : +o.offer; if (!(f >= 0 && f <= top)) e.push(`Your offer must be from RM0 to RM${top.toLocaleString('en-MY')} ${o.kind === 'res' ? 'a month' : 'an hour'}.`);
    return e;
  }
  function prepare(v0, o, cur) {
    const bad = check(o); if (bad.length) return { errors: bad };
    const B = base(v0), vs = withSpec(B.v, o, cur), dob = MR.idxOf(String(vs.dob).slice(0, 7)), day = +String(vs.dob).slice(8, 10) || 1;
    const vg = Object.assign({}, vs, { retType: o.early ? 'pilihan' : 'letak', retAge: +o.leaveAge });
    const age = (cur - dob) / 12;
    if (!(+o.leaveAge > age) || !(+o.leaveAge < +vs.retAge)) return { errors: [`Choose a leaving age after your age now and before ${vs.retAge}.`] };
    const errs = [vs, vg].flatMap(x => MR.validate(x, cur).filter(w => w.lvl === 'error').map(w => w.msg));
    if (errs.length) return { errors: [...new Set(errs)] };
    const div = +vs.dMid || 0, S = MR.project(vs, vs.scheme, div, cur), G = MR.project(vg, vg.scheme, div, cur);
    const inf = 0, r = div / 100, i60 = dob + 720, T = Math.max(S.ret, i60), end = Math.max(T + 1, dob + pos(vs.life || 80) * 12);
    const pv = i => Math.pow(1 + inf, -(i - cur) / 12), frac = i => { const y = Math.floor(i / 12), n = new Date(Date.UTC(y, i % 12 + 1, 0)).getUTCDate(); return (Math.min(day, n) - 1) / n; };
    const bonds = (o.bonds || []).filter(b => MR.idxOf(b.start) !== null && +b.years > 0), bond = bonds.length ? MR.bondDamages(bonds, G.ret).total : 0;
    return { vs, vg, S, G, dob, cur, inf, r, i60, T, end, pv, frac, bond, notes: B.notes, o };
  }
  // Monthly after-tax cash, index 0 = next month. f.work is pay from work only: no KWSP, gratuity, GCR, bond or pension.
  function flows(C, ledger, v, P, kw, pension, extra) {
    const f = new Array(C.end - C.cur).fill(0), w = f.slice(), put = (i, a, work) => { const k = i - C.cur - 1; if (k >= 0 && k < f.length) { f[k] += a * C.pv(i); if (work) w[k] += a * C.pv(i); } };
    for (const y of MRTax.byYear(ledger, v)) { const per = (y.tax.payable + y.tax.zakat) / y.months; y.is.forEach(i => put(i, -per, true)); }
    for (const x of ledger) { put(x.i, x.gross + x.oncall + (x.arrears || 0) - x.ee - (x.socso || 0) - x.vol, true); put(x.i, (x.lump || 0) + (x.lenc || 0)); }
    put(P.ret, P.grat + P.gcr); put(C.T, kw); if (extra) put(P.ret, extra);
    if (pension) { let pm = P.pension; const p0 = C.dob + P.payFrom * 12; for (let i = p0; i < C.end; i++) { if (i > p0 && (i - p0) % 12 === 0) pm *= 1 + pos(v.pg) / 100; put(i, pm); } }
    f.work = w; return f;
  }
  const sum = f => f.reduce((t, x) => t + x, 0);
  // Part-time locum while in government, on both paths until each leaves. Same yearly rise as the GP pay, taxed with the rest.
  const side = (C, ledger, g) => { const a = pos(C.o.side); return ledger.map(x => { if (!a || x.after) return x; const m = a * Math.pow(1 + g, Math.floor((x.i - C.cur - 1) / 12)); return Object.assign({}, x, { oncall: x.oncall + m }); }); };
  const stay = (C, g) => flows(C, side(C, C.S.ledger, g), C.vs, C.S, C.S.at60, C.S.pensionOk);

  // GP path at a starting pay of m a month (averaged over the year for locum, after weeks off)
  function leave(C, m, g, outRows, outBal) { // outRows, outBal: for tests
    const o = C.o, res = o.kind === 'res', rows = {}, kwp = pos(o.kwsp) / 100; let bal = C.G.bal, acc = 0;
    side(C, C.G.ledger, g).forEach(x => rows[x.i] = x);
    // The yearly voluntary limit counts what was already paid this year, before leaving too
    const used = {}; for (const x of C.G.ledger) { const y = Math.floor(x.i / 12); used[y] = (used[y] || 0) + (x.vol || 0); }
    { const y = Math.floor(C.cur / 12); used[y] = (used[y] || 0) + pos(C.vg.volYtd); }
    for (let i = C.G.ret; i <= C.S.ret; i++) {
      const fr = (i === C.S.ret ? C.frac(i) : 1) - (i === C.G.ret ? C.frac(i) : 0); if (fr <= 0) continue;
      const pay = m * Math.pow(1 + g, Math.floor((i - C.G.ret) / 12)) * fr, cost = pos(o.costs) / 12 * Math.pow(1 + C.inf, Math.floor((i - C.cur) / 12)) * fr;
      let ee = 0, er = 0, vol = 0, so = 0;
      if (res) { const c = MR.kwspContrib(pay); ee = c.ee; er = c.er; so = MR.socsoAct4(pay).ee + MR.eisAct800(pay).ee; }
      else { const y = Math.floor(i / 12); vol = Math.max(0, Math.min(pay * kwp, MR.VOL_CAP - (used[y] || 0))); used[y] = (used[y] || 0) + vol; }
      // Same dividend method as the government path (engine.js): accrues monthly, credited each December. The leaving month's dividend
      // on the old balance is already in it when some of that month was worked in government.
      const c = ee + er + vol, old = bal; bal += c; acc += (i === C.G.ret && C.frac(i) > 0 ? bal - old : bal) * C.r / 12;
      if (i % 12 === 11) { bal += acc; acc = 0; }
      const x = rows[i] || { i, gross: 0, taxable: 0, oncall: 0, ocEx: 0, ee: 0, socso: 0, vol: 0 }, t0 = x.taxable != null ? x.taxable : x.gross;
      // Locum: yearly practice costs come off taxable business income. Resident: costs are paid, but not deducted here.
      rows[i] = Object.assign({}, x, { gross: x.gross + pay - cost, taxable: t0 + Math.max(0, res ? pay : pay - cost), ee: x.ee + ee, er: (x.er || 0) + er, socso: (x.socso || 0) + so, vol: x.vol + vol });
    }
    if (outRows) outRows.push(...Object.values(rows)); if (outBal) outBal.push(bal + acc);
    return flows(C, Object.values(rows).sort((a, b) => a.i - b.i), C.vg, C.G, (bal + acc) * Math.pow(1 + C.r, Math.max(0, C.T - C.S.ret) / 12), C.G.pensionOk, -C.bond);
  }
  // Starting pay a month that makes the two lifetimes equal
  function required(C, g) {
    const S = sum(stay(C, g)); let lo = 0, hi = 5000;
    if (sum(leave(C, 0, g)) >= S) return 0;
    while (sum(leave(C, hi, g)) < S) { hi *= 2; if (hi > 640000) return null; }
    for (let k = 0; k < 40 && hi - lo > 0.5; k++) { const q = (lo + hi) / 2; if (sum(leave(C, q, g)) < S) lo = q; else hi = q; }
    return hi;
  }
  // How the running total goes. never: GP is never really ahead (under a year is only the leaving month's overlap).
  // age: staying has more in total from that age, for good. always: GP is ahead at the end; from = the age it took the lead, if it began behind.
  function track(gap, C) {
    const n = gap.filter(x => x > 500).length, k0 = C.G.ret - C.cur - 1, ageAt = k => (C.cur + 1 + k - C.dob) / 12; let hi = -1, lo = -1;
    gap.forEach((x, k) => { if (x > 500) hi = k; if (x < -500) lo = k; });
    const behind = (gap[Math.min(gap.length - 1, k0 + 12)] || 0) < -500, firstUp = gap.findIndex((x, k) => k > k0 + 12 && x > 500);
    if (n < 12) return { never: true, behind };
    // dip = GP led first, staying passed it mid-career (from age dip), and GP came back ahead at age from, often only when KWSP is counted
    const low = gap.findIndex((x, k) => k > k0 + 12 && x < -500), dipped = !behind && gap.filter((x, k) => k > k0 + 12 && x < -500).length >= 12;
    if (hi === gap.length - 1) return { always: true, behind, dip: dipped ? ageAt(low) : null, from: behind || dipped ? ageAt(lo + 1) : null };
    return { age: ageAt(hi + 1), behind, from: behind && firstUp >= 0 ? ageAt(firstUp) : null };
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
    const kEnd = C.S.ret - cur - 1, net = (f, k) => { const s = f.work.slice(Math.min(k, kEnd - 1), Math.min(k + 12, kEnd)); return s.length ? sum(s) / s.length : 0; }; // work months only
    const tr = track(gap, C);
    Object.assign(out, { m, gap, total: gap[gap.length - 1], stayTotal: sum(fs), gpTotal: sum(fg), marks: [5, 10, 20].map(n => ({ n, gap: ahead(n) })).filter(x => x.gap !== null),
      first: { stay: net(fs, k0 + 1), gp: net(fg, k0 + 1) }, over: tr.age || null, everAhead: !tr.never, track: tr });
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
    const yr = o.yr, v = Object.assign(junior(yr, cur), { rev: pos(o.rev), revN: 8 }), g = (+o.growth || 0) / 100, trainAt = Math.max(5, yr), plan = { trainAt, trainYears: 4, gazettingYears: 1 };
    const q = Object.assign({ hours: 45, off: 6, costs: 1500, kwsp: 11, side: 0 }, o, { leaveAge: 25 + yr, plan }), m = q.kind === 'res' ? q.offer : q.offer * hoursYear(q) / 12;
    const A = prepare(v, Object.assign({}, q, { spec: false }), cur), ud15Age = 25 + trainAt + 5 + 7, // example: UD15 seven years after gazettement, needs a specialist post
      B = prepare(o.ud15 ? Object.assign({}, v, { p_UD15: ym(MR.idxOf(String(v.dob).slice(0, 7)) + 12 * ud15Age) }) : v, Object.assign({}, q, { spec: true }), cur); if (A.errors || B.errors) return { errors: A.errors || B.errors };
    const fl = { gp: leave(A, m, g), mo: stay(A, g), sp: stay(B, g) }, k0 = A.G.ret - cur - 1, n = Math.floor((A.S.ret - A.G.ret) / 12), years = [];
    for (let j = 0; j < n; j++) { const r = { age: 25 + yr + j }; for (const k in fl) r[k] = sum(fl[k].work.slice(k0 + 12 * j, k0 + 12 * j + 12)) / 12; years.push(r); }
    // The last government on-call payment arrives after leaving: in the totals, but not shown as GP pay.
    if (years[0]) years[0].gp -= A.G.ledger.filter(x => x.i >= A.G.ret).reduce((t, x) => t + x.oncall, 0) / 12;
    // From the leaving month on. The MO's money before then is taken off all three, so the leaving year's tax stays with whoever pays it.
    // From pay to pocket, monthly average over the first year after leaving. Tax is what is left once the known deductions are taken off.
    const split = (rows, net, pay, cost) => { const R = rows.filter(x => x.i >= A.G.ret && x.i < A.G.ret + 12), t = f => R.reduce((q, x) => q + f(x), 0) / 12, tail = pay == null ? 0 : t(x => x.oncall);
      const o = { gaji: pay == null ? t(x => x.gross) : pay, oncall: pay == null ? t(x => x.oncall) : 0, kwsp: t(x => x.ee + x.vol), er: t(x => x.er || 0), perkeso: t(x => x.socso || 0), costs: cost, net, taxable: t(x => x.taxable != null ? x.taxable : x.gross), free: { itp: t(x => x.itp || 0), itk: t(x => (x.itk || 0) + (x.itka || 0) + (x.itju || 0)), bish: t(x => x.bish || 0), oncall: pay == null ? t(x => x.ocEx || 0) : 0 } }; o.pay = o.gaji + o.oncall; o.tax = o.pay - o.kwsp - o.perkeso - o.costs - net; return o; };
    const gr = []; leave(A, m, g, gr);
    const first = { gp: split(gr, years[0].gp, m, pos(q.costs) / 12), mo: split(A.S.ledger, years[0].mo, null, 0) };
    // The elaun counted, three years after gazettement (a month in the middle of that year)
    const eAge = 25 + trainAt + 8, el = C => { const x = C.S.ledger.find(z => z.i === C.dob + 12 * eAge + 6); return { grade: x.grade, itp: x.itp, itk: x.itk, itka: x.itka, bip: x.bip, bipk: x.bipk, bish: x.bish, oncall: x.oncall }; };
    const life = {}, pre = sum(fl.mo.slice(0, k0)); for (const k in fl) life[k] = sum(fl[k]) - pre;
    const over = k => { let a = 0; return track(fl.gp.map((x, i) => a += x - fl[k][i]), A); };
    const unit = x => x === null ? null : q.kind === 'res' ? x : perHour(q, x);
    return { v, years, first, ud15Age, elaun: { age: eAge, mo: el(A), sp: el(B) }, life, over: { mo: over('mo'), sp: over('sp') }, level: { mo: Math.abs(life.gp - life.mo) < 0.01 * life.mo, sp: Math.abs(life.gp - life.sp) < 0.01 * life.sp }, // within 1% of a lifetime is a tie
      need: { mo: unit(required(A, g)), sp: unit(required(B, g)) }, leaveAge: 25 + yr, trainAge: 25 + trainAt, gazAge: 25 + trainAt + 5, monthly: m, A, B };
  }
  return { base, friends, junior, track, compare, prepare, check, stay, leave, required, sum, isSP };
});
