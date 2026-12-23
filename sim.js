/* MedRetire MY career earnings explorer, v1.2.
 * No profile needed. Builds a hypothetical doctor appointed next month at UD9 (RM3,130, Lampiran B11-163)
 * and runs the same salary, allowance, on-call, KWSP and tax engines as the rest of the app.
 * Today's pay rules throughout: no future pay revision. Promotion and gazettement timings are editable assumptions.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./tax.js'));
  else root.MRSim = factory(root.MR, root.MRTax);
})(typeof self !== 'undefined' ? self : this, function (MR, MRTax) {
  'use strict';
  // Standard non-specialist timings in years (KKM time-based pathway, 2+3+4+3) [69]. Used only as display defaults; the engine schedules them.
  const PROMO = { UD10: 2, UD12: 5, UD13: 9, UD14: 12 };
  const ym = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
  const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;

  function profile(o, cur) {
    const start = cur, promo = Object.assign({}, o.promo || {}, o.path === 'SP' ? (o.promoSP || {}) : {}); // blank = KKM time-based default [69]
    const sp = o.path === 'SP';
    // Specialist pathway: training from trainAt for trainYears, then gazetting for gazettingYears, then gazetted.
    // Without trainAt, gazettement is at gazAfter with gazetting 6 months before (v1.2 behaviour).
    const tr = sp && o.trainAt != null && o.trainAt !== '' ? { a: start + Math.round(12 * o.trainAt), b: start + Math.round(12 * (+o.trainAt + +(o.trainYears || 4))) } : null;
    const gaz = sp ? (tr ? tr.b + Math.round(12 * (o.gazettingYears == null ? 1 : +o.gazettingYears)) : start + Math.round(12 * o.gazAfter)) : null;
    const swe = sp ? (tr ? tr.b : gaz - 6) : null;
    const v = {
      dob: ym(start - 12 * (o.ageAtStart || 25)) + '-01', retAge: 60, retType: 'wajib', scheme: o.scheme || 'kwsp', appt: 'tetap',
      start: ym(start) + '-01', nonrec: 0, grade: 'UD9', sal: 3130, tpg: String(MR.quarterStart(start % 12)), kup: '', lastInc: '', allow: 0,
      house: o.house || 'full', status: 'HO', autoPromo: true, gradeFrom: ym(start), hoEnd: ym(start + Math.round(12 * (+o.hoYears || 2))), swe: sp ? ym(swe) : '', gaz: sp ? ym(gaz) : '', consRoute: '', consDate: '',
      c_bipk: true, bipkAmt: 750, c_bish: true, bishA: o.bishA || 'A', c_oc: true, ocEnd: 60, oc_aw: Math.max(0, +o.oc || 0), oc_ae: 0, oc_p4w: 0, oc_p4e: 0, oc_pw: 0, oc_pe: 0,
      c_bipp: false, area: 'u', c_adm: false, c_pkd: false, gcr: 180, gcrEarly: 0, epf: 0, epfEmas: '', vol: 0, dLo: 5, dMid: 5.75, dHi: 6.3, inf: 3, rev: 0, revN: 8, pg: 0, life: 80,
      kw_inc: true, kw_bish: true, kw_bipk: true, /* BIPK is a KWSP wage on JANM payslips [111] */ kw_bipp: false, kw_pkd: false, kw_hs: false, ex: []
    };
    // On-call by stage: MO years use oc; training years use ocTrain; from gazetting on use ocSP (each defaults to oc).
    const ocM = Math.max(0, +o.oc || 0), ocT = o.ocTrain == null || o.ocTrain === '' ? ocM : Math.max(0, +o.ocTrain), ocS = o.ocSP == null || o.ocSP === '' ? ocM : Math.max(0, +o.ocSP);
    if (sp) { v.ocSched = [{ from: start, aw: ocM }]; if (tr) v.ocSched.push({ from: tr.a, aw: ocT }); v.ocSched.push({ from: swe, aw: ocS }); }
    for (const g of ['UD10', 'UD12', 'UD13', 'UD14']) v['p_' + g] = promo[g] == null || promo[g] === '' ? '' : ym(start + Math.round(12 * promo[g]));
    v.p_UD15 = sp && o.ud15After ? ym(start + Math.round(12 * o.ud15After)) : '';
    v.p_VK7 = sp && o.khasC ? ym(start + Math.round(12 * o.khasC)) : '';
    v.p_VK6 = sp && o.khasB ? ym(start + Math.round(12 * o.khasB)) : '';
    v.p_VK5 = '';
    return { v, start, tr };
  }

  function simulate(o, cur) {
    const { v, start, tr } = profile(o, cur);
    const errs = MR.validate(v, cur).filter(w => w.lvl === 'error');
    if (errs.length) return { errors: errs.map(w => w.msg) };
    // Project from the month before appointment so the first month of service is in the ledger.
    const r = MR.project(v, v.scheme, 5.75, start - 1), years = [];
    // Income tax by calendar year (each year assessed once on all its income), then shared to months by income.
    const cal = {};
    for (const x of r.ledger) { const c = Math.floor(x.i / 12), a = cal[c] || (cal[c] = { inc: 0, ee: 0 }); a.inc += (x.taxable != null ? x.taxable : x.gross) + x.oncall - (x.ocEx || 0); a.ee += x.ee; /* taxable income only, as in the main calculator [118] */ }
    // Optional: training fees as LHDN education relief (self), capped each year, only if the user says the course qualifies [63].
    const feeCal = {};
    if (tr && +o.fees > 0 && o.feesRelief) { const per = +o.fees / Math.max(1, tr.b - tr.a); for (let i = tr.a; i < tr.b; i++) { const c = Math.floor(i / 12); feeCal[c] = (feeCal[c] || 0) + per; } }
    for (const c in cal) { const vv = feeCal[c] ? Object.assign({}, v, { tx_edu: r2(feeCal[c]) }) : v; const t = MRTax.assess(vv, Math.max(2026, +c), cal[c].inc, cal[c].ee, 0); cal[c].tax = t.payable; }
    let cum = 0;
    for (const x of r.ledger) {
      const k = Math.floor((x.i - start) / 12);
      if (k < 0) continue;
      const y = years[k] || (years[k] = { k, grade: x.grade, status: x.status, months: 0, basic: 0, fixed: 0, bip: 0, bipk: 0, bish: 0, other: 0, gross: 0, oncall: 0, ee: 0, er: 0, cal: Math.floor(x.i / 12) });
      y.months++; y.basic += x.basic; y.fixed += x.itp + x.itk + x.itka + (x.itju || 0) + x.otherFixed; y.bip += x.bip; y.bipk += x.bipk; y.bish += x.bish;
      y.other += x.bipp + (x.reg || 0) + x.pkdHs + x.extras; y.gross += x.gross; y.oncall += x.oncall; y.ee += x.ee; y.er += x.er; y.lastGrade = x.grade; y.lastStatus = x.status; y.lastDesig = MR.designation(v, x.i, x.grade);
      const c = cal[Math.floor(x.i / 12)]; y.tax = (y.tax || 0) + (c.inc > 0 ? c.tax * ((x.taxable != null ? x.taxable : x.gross) + x.oncall - (x.ocEx || 0)) / c.inc : 0);
    }
    for (const y of years) {
      if (!y) continue;
      y.tax = r2(y.tax); y.takeHome = r2(y.gross + y.oncall - y.ee - y.tax);
      y.cost = 0; y.study = 0;
      // HLP study allowances [87] on KKM study leave: Elaun Sara Hidup each month, books and equipment each study year, thesis once.
      // Not taxed or counted for KWSP here (assumption: paid as study allowances, outside gaji).
      if (tr && (o.hlp === 'A' || o.hlp === 'B')) { // month by month: the training months that fall in this service year
        const a0 = start + y.k * 12, inYr = Math.max(0, Math.min(tr.b, a0 + 12) - Math.max(tr.a, a0));
        if (inYr > 0) { const h = MR.hlpAllow(o.hlp, inYr, { thesis: false }); y.study = r2(h.total + (tr.b > a0 && tr.b <= a0 + 12 && o.thesis !== false ? MR.HLP.thesis : 0)); }
      }
      if (tr && +o.fees > 0) { const yrs = Math.max(1, Math.round((tr.b - tr.a) / 12)), k0 = Math.floor((tr.a - start) / 12); if (y.k >= k0 && y.k < k0 + yrs) y.cost = r2(+o.fees / yrs); }
      y.net = r2(y.takeHome - y.cost + y.study);
      cum += y.net; y.cum = r2(cum);
      for (const f of ['basic', 'fixed', 'bip', 'bipk', 'bish', 'other', 'gross', 'oncall', 'ee', 'er', 'tax', 'takeHome', 'cost', 'study', 'net']) y['m_' + f] = r2(y[f] / y.months);
    }
    return { v, start, years: years.filter(Boolean), ret: { pension: r.pensionOk ? r.pension : 0, grat: r.grat, gcr: r.gcr, bal: r.bal, fin: r.fin, grade: r.grade } };
  }
  // Should I specialise? Same doctor on both paths; MO years use the same on-call input on both.
  function specialise(o, cur) {
    const mo = simulate(Object.assign({}, o, { path: 'MO' }), cur), sp = simulate(Object.assign({}, o, { path: 'SP' }), cur);
    if (mo.errors || sp.errors) return { errors: mo.errors || sp.errors };
    const n = Math.min(mo.years.length, sp.years.length), rows = [];
    let be = null, minGap = 0;
    for (let k = 0; k < n; k++) {
      const gap = r2(sp.years[k].cum - mo.years[k].cum);
      rows.push({ k, mo: mo.years[k], sp: sp.years[k], gap });
      if (gap < minGap) minGap = gap;
    }
    // Break-even = the year after the specialist's running total was last behind, so a later dip (for example fees) is not missed.
    let lastNeg = -1; rows.forEach((x, k) => { if (x.gap < 0) lastNeg = k; });
    if (minGap < 0 && lastNeg < rows.length - 1) be = lastNeg + 1;
    return { mo, sp, rows, breakEven: be, worstGap: minGap, endGap: rows.length ? rows[rows.length - 1].gap : 0 };
  }
  return { PROMO, profile, simulate, specialise };
});
