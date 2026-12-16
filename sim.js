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
  // Default timings in completed years of service. Assumptions, not entitlements: KKM states UD9 to UD14 can take 9 to 12 years [60].
  const PROMO = { UD10: 2, UD12: 5, UD13: 9, UD14: 12 };
  const ym = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
  const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;

  function profile(o, cur) {
    const start = cur, promo = Object.assign({}, PROMO, o.promo || {});
    const sp = o.path === 'SP', gaz = sp ? start + Math.round(12 * o.gazAfter) : null;
    const v = {
      dob: ym(start - 12 * (o.ageAtStart || 25)) + '-01', retAge: 60, retType: 'wajib', scheme: o.scheme || 'pencen', appt: 'tetap',
      start: ym(start) + '-01', nonrec: 0, grade: 'UD9', sal: 3130, tpg: String(MR.quarterStart(start % 12)), kup: '', lastInc: '', allow: 0,
      house: o.house || 'full', status: 'HO', hoEnd: ym(start + 24), swe: sp ? ym(gaz - 6) : '', gaz: sp ? ym(gaz) : '', consRoute: '', consDate: '',
      c_bipk: true, bipkAmt: 750, c_bish: true, bishA: o.bishA || 'A', c_oc: true, ocEnd: 60, oc_aw: Math.max(0, +o.oc || 0), oc_ae: 0, oc_p4w: 0, oc_p4e: 0, oc_pw: 0, oc_pe: 0,
      c_bipp: false, area: 'u', c_adm: false, c_pkd: false, gcr: 180, gcrEarly: 0, epf: 0, epfEmas: '', vol: 0, dLo: 5, dMid: 5.75, dHi: 6.3, inf: 3, rev: 0, revN: 8, pg: 0, life: 80,
      kw_inc: true, kw_bish: true, kw_bipk: false, kw_bipp: false, kw_pkd: false, kw_hs: false, ex: []
    };
    for (const g of ['UD10', 'UD12', 'UD13', 'UD14']) v['p_' + g] = promo[g] == null || promo[g] === '' ? '' : ym(start + Math.round(12 * promo[g]));
    v.p_UD15 = sp && o.ud15After ? ym(start + Math.round(12 * o.ud15After)) : '';
    return { v, start };
  }

  function simulate(o, cur) {
    const { v, start } = profile(o, cur);
    const errs = MR.validate(v, cur).filter(w => w.lvl === 'error');
    if (errs.length) return { errors: errs.map(w => w.msg) };
    const r = MR.project(v, v.scheme, 5.75, cur), years = [];
    let cum = 0;
    for (const x of r.ledger) {
      const k = Math.floor((x.i - start) / 12);
      if (k < 0) continue;
      const y = years[k] || (years[k] = { k, grade: x.grade, status: x.status, months: 0, basic: 0, fixed: 0, bip: 0, bipk: 0, bish: 0, other: 0, gross: 0, oncall: 0, ee: 0, er: 0, cal: Math.floor(x.i / 12) });
      y.months++; y.basic += x.basic; y.fixed += x.itp + x.itk + x.itka + x.otherFixed; y.bip += x.bip; y.bipk += x.bipk; y.bish += x.bish;
      y.other += x.bipp + x.pkdHs + x.extras; y.gross += x.gross; y.oncall += x.oncall; y.ee += x.ee; y.er += x.er; y.lastGrade = x.grade; y.lastStatus = x.status;
    }
    for (const y of years) {
      if (!y) continue;
      // Each service year is assessed as one year of assessment (2026 rules for 2026, published 2027 rules after).
      const t = MRTax.assess(v, Math.max(2026, y.cal), y.gross + y.oncall, y.ee, 0);
      y.tax = t.payable; y.takeHome = r2(y.gross + y.oncall - y.ee - t.payable);
      cum += y.takeHome; y.cum = r2(cum);
      for (const f of ['basic', 'fixed', 'bip', 'bipk', 'bish', 'other', 'gross', 'oncall', 'ee', 'er', 'tax', 'takeHome']) y['m_' + f] = r2(y[f] / y.months);
    }
    return { v, start, years: years.filter(Boolean), ret: { pension: r.pensionOk ? r.pension : 0, grat: r.grat, gcr: r.gcr, bal: r.bal, fin: r.fin, grade: r.grade } };
  }
  return { PROMO, profile, simulate };
});
