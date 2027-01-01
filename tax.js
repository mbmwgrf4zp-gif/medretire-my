/* MedRetire MY tax engine, v0.8. Resident individual, annual assessment.
 * Based on the reviewed starter module (16 Dec 2026). Rules versioned by year of assessment.
 * Sources: SOURCES.md rows 44–52. Not a PCB payroll calculation and not e-Filing.
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.MRTax = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const BANDS_2026 = [[5000, 0], [20000, 1], [35000, 3], [50000, 6], [70000, 11], [100000, 19], [400000, 25], [600000, 26], [2000000, 28], [Infinity, 30]]; // [44]
  const BANDS_2027 = [[5000, 0], [20000, 1], [35000, 3], [50000, 6], [70000, 11], [100000, 18], [150000, 24], [400000, 25], [600000, 26], [1000000, 28], [Infinity, 30]]; // [45]
  // Relief caps [46][48]. YA 2027 keeps the YA 2026 caps apart from self relief (Budget 2027 changes not otherwise modelled).
  const CAPS = { epf: 4000, lifeVol: 3000, medEduIns: 4000, spouse: 4000, child: 2000, childTertiary: 8000, lifestyle: 2500, sports: 1000, prs: 3000, sspn: 8000, socso: 350, edu: 7000,
    med: 10000, parents: 8000, childcare: 3000, oku: 7000, okuSpouse: 6000, okuChild: 8000, okuChildTert: 16000, okuEquip: 6000, breast: 1000, ev: 2500, tour: 1000, homeLo: 7000, homeHi: 5000 }; // [120]
  // Reliefs that only run for some years of assessment [120]: SSPN YA 2025-2027, PRS YA 2026-2030 (Budget 2025);
  // EV charging, composter, grinder and CCTV to YA 2027; tourism entry fees YA 2026 (extended to YA 2027 by Budget 2027).
  const UNTIL = { sspn: 2027, prs: 2030, ev: 2027, tour: 2027 };
  const live = (k, year) => !UNTIL[k] || year <= UNTIL[k];
  const RULES = {
    2026: { self: 9000, bands: BANDS_2026, status: 'current' },
    2027: { self: 12000, bands: BANDS_2027, status: 'LHDN PCB 2027 specification' } // checked 17 Dec 2026 against the spec published 14 Dec 2026 [45][102]
  };
  const LATEST = 2027;
  const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
  const pos = x => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : 0; };

  function rulesFor(year) {
    if (RULES[year]) return Object.assign({ year, assumed: false }, RULES[year]);
    if (year > LATEST) return Object.assign({ year, assumed: true, basedOn: LATEST }, RULES[LATEST]); // projection: latest published rules, labelled
    throw new RangeError('No tax rules before YA 2026 in this app');
  }
  function taxOnChargeable(income, year) {
    const { bands } = rulesFor(year), x = pos(income);
    let lower = 0, tax = 0, marginal = 0;
    for (const [upper, rate] of bands) {
      const part = Math.max(0, Math.min(x, upper) - lower);
      if (part > 0) { tax += part * rate / 100; marginal = rate; }
      lower = upper; if (x <= upper) break;
    }
    return { tax: r2(tax), marginal };
  }
  // Reliefs from the profile, each capped. Only what the user enters is claimed: no automatic maximums except self.
  function reliefs(v, year, employeeEpf, voluntaryEpf, socsoPaid) {
    const R = rulesFor(year);
    const mand = Math.min(CAPS.epf, pos(employeeEpf));
    const volToEpf = Math.min(CAPS.epf - mand, pos(voluntaryEpf));                         // voluntary EPF fills the RM4,000 first
    const lifeVol = Math.min(CAPS.lifeVol, pos(v.tx_life) + pos(voluntaryEpf) - volToEpf); // then life insurance / remaining voluntary, RM3,000
    const out = {
      self: R.self,
      epf: mand + volToEpf,
      lifeVol,
      medEduIns: Math.min(CAPS.medEduIns, pos(v.tx_medins)),
      spouse: v.tx_spouse ? CAPS.spouse : 0,
      children: Math.floor(pos(v.tx_kids)) * CAPS.child + Math.floor(pos(v.tx_kidsTert)) * CAPS.childTertiary,
      lifestyle: Math.min(CAPS.lifestyle, pos(v.tx_lifestyle)),
      sports: Math.min(CAPS.sports, pos(v.tx_sports)),
      prs: live('prs', year) ? Math.min(CAPS.prs, pos(v.tx_prs)) : 0,
      sspn: live('sspn', year) ? Math.min(CAPS.sspn, pos(v.tx_sspn)) : 0,
      socso: Math.min(CAPS.socso, pos(v.tx_socso) || pos(socsoPaid)), // PERKESO deducted for contract staff, unless you enter your own
      edu: Math.min(CAPS.edu, pos(v.tx_edu)),           // own education fees: Master's or doctorate, any field [63]
      // From YA 2027 breastfeeding equipment moves inside the RM10,000 health and well-being relief [120]
      med: Math.min(CAPS.med, pos(v.tx_med) + (year >= 2027 ? Math.min(CAPS.breast, pos(v.tx_breast)) : 0)),
      breast: year >= 2027 ? 0 : Math.min(CAPS.breast, pos(v.tx_breast)),
      parents: Math.min(CAPS.parents, pos(v.tx_parents)),
      childcare: Math.min(CAPS.childcare, pos(v.tx_childcare)),
      oku: (v.tx_oku ? CAPS.oku : 0) + (v.tx_oku_sp && v.tx_spouse ? CAPS.okuSpouse : 0)
        + Math.floor(pos(v.tx_kidsOku)) * CAPS.okuChild + Math.floor(pos(v.tx_kidsOkuTert)) * CAPS.okuChildTert,
      okuEquip: Math.min(CAPS.okuEquip, pos(v.tx_okuEquip)),
      ev: live('ev', year) ? Math.min(CAPS.ev, pos(v.tx_ev)) : 0,
      tour: live('tour', year) && year >= 2026 ? Math.min(CAPS.tour, pos(v.tx_tour)) : 0,
      home: homeInterest(v, year),
      other: pos(v.tx_other)
    };
    out.total = Object.values(out).reduce((t, x) => t + x, 0);
    return out;
  }
  // First-home loan interest [120]: SPA signed 2025-2027, three consecutive years from the first year interest is paid.
  function homeInterest(v, year) {
    const y0 = Math.floor(Number(v.tx_homeY)); if (!pos(v.tx_home) || !Number.isFinite(y0) || year < y0 || year > y0 + 2) return 0;
    return Math.min(v.tx_homeHi ? CAPS.homeHi : CAPS.homeLo, pos(v.tx_home));
  }
  // Claims log entries, old (one payment) or new (payments list) [125]
  function claimPays(x) {
    if (Array.isArray(x.pay)) return x.pay.filter(p => p && pos(p.rcv) > 0 && p.d);
    return x.rcvD && pos(x.rcv) > 0 ? [{ rcv: x.rcv, d: x.rcvD }] : [];
  }
  function claimStatus(x) {
    const got = r2(claimPays(x).reduce((t, p) => t + pos(p.rcv), 0)), amt = pos(x.amt);
    return { got, amt, out: x.done ? 0 : r2(Math.max(0, amt - got)), adj: x.done ? r2(Math.max(0, amt - got)) : 0 };
  }
  // Locum and FPP for a year [125], each kind on its own.
  // FPP is employment income, taxed in the year received (s. 25(1)). Locum: as employment income (year received), or as
  // business income (s. 4(a)), taxed in the year it is earned, i.e. the month worked: the amount claimed, or what was finally
  // received once the claim is settled. A kind with log entries for the year uses the log; otherwise the yearly total entered
  // for that year (incY), and later years only if carried forward.
  function otherIncome(v, year) {
    const L = v && Array.isArray(v.xcl) ? v.xcl : [], biz = (v && v.locBasis) !== 'emp';
    const fromLog = k => {
      const C = L.filter(x => x && x.k === k);
      if (k === 'loc' && biz) {
        const Y = C.filter(x => x.m && +String(x.m).slice(0, 4) === year && (x.done || (x.amt !== '' && x.amt != null) || claimPays(x).length)); // no amount yet: not counted
        return Y.length ? r2(Y.reduce((t, x) => { const s = claimStatus(x); return t + (x.done ? s.got : Math.max(s.amt, s.got)); }, 0)) : null;
      }
      const P = [].concat(...C.map(claimPays)).filter(p => +String(p.d).slice(0, 4) === year);
      return P.length ? r2(P.reduce((t, p) => t + pos(p.rcv), 0)) : null;
    };
    const y0 = Math.floor(Number(v && v.incY)), manOn = !!y0 && (year === y0 || (!!(v && v.inc_carry) && year > y0));
    const est = k => manOn ? pos(v[k === 'loc' ? 'inc_loc' : 'inc_fpp']) : 0; // the yearly estimate typed in Your details
    const one = k => { const g = fromLog(k); return g !== null ? { amt: g, src: 'log' } : { amt: est(k), src: manOn ? 'manual' : '' }; };
    const a = one('loc'), b = one('fpp');
    // Claims are the one source once a kind has entries for the year; the estimate is kept (est) but not used, so the page can say so.
    return { loc: a.amt, fpp: b.amt, sum: r2(a.amt + b.amt), src: { loc: a.src, fpp: b.src }, est: { loc: est('loc'), fpp: est('fpp') }, locBasis: biz ? 'business' : 'employment' };
  }
  // This calendar year when the projection has already moved on (December): this month's payslip for the whole year,
  // or year-to-date figures plus this month; plus locum and FPP. Moved here from the page (v2.58).
  function currentYear(v, P, oc, year) {
    const ok = x => x !== '' && x != null && !isNaN(+x), hasY = ok(v.ytdInc), oi = otherIncome(v, year);
    const dupM = (oi.src.loc ? P.sepLoc || 0 : 0) + (oi.src.fpp ? P.sepFpp || 0 : 0);
    const sep = (hasY ? 1 : 12) * (P.sep - dupM), inc = (hasY ? +v.ytdInc + P.taxable : 12 * P.taxable) + sep;
    const exA = 12 * (P.gross - P.taxable) + (hasY ? oc : 12 * oc), ee = ok(v.ytdEe) ? +v.ytdEe + P.ee : 12 * P.ee;
    const t = assess(v, year, inc + oi.sum, ee, 0, 12 * P.socso), tNo = oi.sum ? assess(v, year, inc, ee, 0, 12 * P.socso) : t;
    return { year, months: 12, gaji: inc - sep, separate: sep, arrears: 0, exempt: 0, ee, vol: 0, socso: 12 * P.socso, otherInc: oi, otherTax: r2(t.payable - tNo.payable), dupSkipped: r2((hasY ? 1 : 12) * dupM),
      tax: Object.assign({}, t, { priorEstimate: 0, yearPayable: t.payable }), allowEx: exA, takeHome: r2(inc + oi.sum + exA - ee - 12 * P.socso - t.payable), current: true, priorActual: hasY };
  }
  // v2.100 Reliefs belong to one year of assessment. On 1 January last year's are put away under their year and the new year starts empty;
  // family facts that don't change with the calendar stay. Profiles saved before this had no year: this app's first year of assessment is 2026.
  const STAY = ['tx_spouse', 'tx_kids', 'tx_kidsTert', 'tx_oku', 'tx_oku_sp', 'tx_kidsOku', 'tx_kidsOkuTert', 'tx_homeY', 'tx_homeHi'], YEARLY = ['pcbYtd', 'pcbMo', 'volYtd'];
  const pastReliefs = v => { try { const o = JSON.parse((v && v.txY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  function rollReliefs(s, year) {
    const o = Object.assign({}, s), K = Object.keys(o).filter(k => k.startsWith('tx_')).concat(YEARLY), set = k => o[k] === true || (o[k] !== false && o[k] !== '' && o[k] != null);
    const from = +o.txYr || (K.some(set) ? Math.min(2026, year) : year);
    if (from < year) {
      const P = pastReliefs(o), rec = {}; K.forEach(k => { if (set(k)) rec[k] = o[k]; });
      P[from] = Object.assign(rec, P[from] || {}); o.txY = JSON.stringify(P);
      K.forEach(k => { if (!STAY.includes(k) && k in o) o[k] = ''; });
    }
    o.txYr = String(Math.max(from, year)); return o;
  }
  // A finished year, for filing. EC form figures when typed; otherwise 12 months (or the months served) at this payslip.
  function pastYear(v, P, year) {
    const rec = pastReliefs(v)[year] || {}, base = {}, ok = x => x !== '' && x != null && Number.isFinite(+x) && +x >= 0;
    Object.keys(v).forEach(k => { if (!k.startsWith('tx_')) base[k] = v[k]; });
    const vv = Object.assign(base, rec), oi = otherIncome(v, year), sI = v.start ? +String(v.start).slice(0, 4) * 12 + +String(v.start).slice(5, 7) - 1 : NaN;
    const months = isNaN(sI) ? 12 : Math.max(0, Math.min(12, year * 12 + 12 - sI));
    const dup = (oi.src.loc ? P.sepLoc || 0 : 0) + (oi.src.fpp ? P.sepFpp || 0 : 0), fromEA = ok(rec.eaInc);
    const inc = fromEA ? +rec.eaInc : r2(months * (P.taxable + P.sep - dup)), ee = ok(rec.eaEe) ? +rec.eaEe : fromEA ? 0 : r2(months * P.ee);
    const tax = assess(vv, year, inc + oi.sum, ee, 12 * pos(v.vol), months * (P.socso || 0)), paid = ok(rec.eaPcb) ? +rec.eaPcb : null;
    const diff = paid === null ? 0 : r2(paid - tax.payable), formB = oi.locBasis === 'business' && oi.loc > 0;
    return { year, months, past: true, fromEA, gaji: inc, otherInc: oi, tax, paid, refund: diff > 0 ? diff : 0, owe: diff < 0 ? -diff : 0,
      form: formB ? 'B' : 'BE', due: formB ? `${year + 1}-07-15` : `${year + 1}-05-15`, paper: formB ? `${year + 1}-06-30` : `${year + 1}-04-30` };
  }
  // PCB reconciliation for one year: PCB already deducted plus this month's PCB for the months left, against the year's tax.
  function pcbBalance(yearTax, v, monthsLeft) {
    const ytd = Number(v.pcbYtd), mo = Number(v.pcbMo);
    if (!(v.pcbYtd !== '' && v.pcbYtd != null && Number.isFinite(ytd) && ytd >= 0)) return null;
    const paid = r2(ytd + (Number.isFinite(mo) && mo > 0 ? mo * Math.max(0, monthsLeft) : 0));
    const diff = r2(paid - pos(yearTax));
    return { paid, refund: diff > 0 ? diff : 0, owe: diff < 0 ? -diff : 0 };
  }
  // One year's assessment. income = all employment and other taxable income for the year, aggregated once.
  function assess(v, year, income, employeeEpf, voluntaryEpf, socsoPaid) {
    const R = rulesFor(year), rel = reliefs(v, year, employeeEpf, voluntaryEpf, socsoPaid);
    const chargeable = Math.max(0, pos(income) - rel.total);
    const { tax, marginal } = taxOnChargeable(chargeable, year);
    const selfRebate = chargeable <= 35000 ? 400 : 0, spouseRebate = chargeable <= 35000 && v.tx_spouse ? 400 : 0; // [49]
    const ordinary = Math.min(tax, selfRebate + spouseRebate);
    const zakat = pos(v.tx_zakat), zakatRebate = Math.min(zakat, tax - ordinary); // [50]
    const payable = r2(Math.max(0, tax - ordinary - zakatRebate));
    return { year, assumed: R.assumed, status: R.status, income: r2(pos(income)), reliefs: rel, chargeable: r2(chargeable), taxBeforeRebates: tax, rebates: r2(ordinary + zakatRebate), zakat, payable, monthly: r2(payable / 12), marginal, effective: income > 0 ? payable / income : 0 };
  }
  // Group the engine's monthly ledger by calendar year and assess each full or partial year.
  // Pension, gratuity, GCR and KWSP withdrawals after retirement are treated as exempt [51].
  // Tax is assessed per calendar year on all income. If the first projected year is partial (projection starts mid-year),
  // income already earned this year is estimated at the first projected month's rate, so the year is assessed in full;
  // only the projected months' share of that tax is charged to the projection. Promotion arrears are taxed in the year paid.
  function byYear(ledger, v) {
    const ys = {};
    for (const x of ledger) {
      const y = Math.floor(x.i / 12);
      const a = ys[y] || (ys[y] = { year: y, months: 0, is: [], gaji: 0, separate: 0, arrears: 0, exempt: 0, ee: 0, vol: 0, socso: 0 });
      a.months++; a.is.push(x.i); a.gaji += x.taxable != null ? x.taxable : x.gross; a.allowEx = (a.allowEx || 0) + (x.taxable != null ? x.gross - x.taxable : 0); a.separate += x.oncall - (x.ocEx || 0); a.sepLoc = (a.sepLoc || 0) + (x.sepLoc || 0); a.sepFpp = (a.sepFpp || 0) + (x.sepFpp || 0); a.allowEx += x.ocEx || 0; /* ETAP is exempt [118]; other separate lines stay taxable */ a.arrears += (x.arrears || 0) + (x.lenc || 0); a.exempt += x.lump || 0; a.ee += x.ee; a.vol += x.vol; a.socso += x.socso || 0; // contract gratuity: exempt cash, not taxed
    }
    const list = Object.values(ys).sort((p, q) => p.year - q.year), first = list[0], last = list[list.length - 1];
    return list.map(a => {
      const oi0 = otherIncome(v, a.year), dup = (oi0.src.loc ? a.sepLoc || 0 : 0) + (oi0.src.fpp ? a.sepFpp || 0 : 0); // payslip lines that the log or totals already cover [125]
      a.separate = r2(a.separate - dup); a.dupSkipped = r2(dup);
      const proj = a.gaji + a.separate + a.arrears;
      let prior = 0, priorEe = 0, before = 0, priorNet = 0;
      if (a === first && a.months < 12) { // also when the projection starts and ends in the same year
        // Months already worked this calendar year: from January, or from the start of service if that came later.
        const x0 = ledger[0], sI = v && v.start ? (+String(v.start).slice(0, 4)) * 12 + (+String(v.start).slice(5, 7)) - 1 : NaN;
        before = Math.max(0, Math.min(x0.i % 12, isNaN(sI) ? 12 : x0.i - sI));
        priorNet = before * (x0.gross + x0.oncall - x0.ee - (x0.socso || 0) - (x0.vol || 0)); // cash before tax in those months, at the first month's rate
        // On-call money the doctor says was received from January to the month before entry m; later months stay estimated. Exempt [118], so only cash moves [148].
        const og = v && v.ocGot; if (og && +og.y === a.year && og.amt !== '' && og.amt != null && +og.amt >= 0) { const cov = Math.max(0, Math.min(before, before - (x0.i - +og.m))); if (cov > 0) { priorNet += +og.amt - cov * (x0.ocEx != null ? x0.ocEx : x0.oncall); a.priorOc = true; } }
        prior = before * (x0.taxable != null ? x0.taxable : x0.gross) + before * (x0.oncall - (x0.ocEx || 0)); /* ETAP so far this year is exempt [118] */
        priorEe = before * x0.ee;
        // Actual year-to-date figures from payslips, when entered, replace the estimate.
        if (v.ytdInc !== '' && v.ytdInc != null && !isNaN(+v.ytdInc) && +v.ytdInc >= 0) { prior = +v.ytdInc; a.priorActual = true; }
        if (v.ytdEe !== '' && v.ytdEe != null && !isNaN(+v.ytdEe) && +v.ytdEe >= 0) priorEe = +v.ytdEe;
      }
      const oi = oi0, oiHere = oi.sum * a.months / 12; a.otherInc = oi;
      const tAll = assess(v, Math.max(2026, a.year), proj + prior + oi.sum, a.ee + priorEe, a.vol, a.socso * (a.months ? (a.months + (prior > 0 ? Math.min(12 - a.months, 12) : 0)) / a.months : 1));
      // The year's tax is spread evenly over the months worked in it, so every screen shows the same figure for a month.
      const yearMonths = a.months + before, share = before > 0 ? a.months / yearMonths : 1;
      const tNo = oi.sum ? assess(v, Math.max(2026, a.year), proj + prior, a.ee + priorEe, a.vol, a.socso * (a.months ? (a.months + (prior > 0 ? Math.min(12 - a.months, 12) : 0)) / a.months : 1)) : tAll;
      a.otherTax = r2(tAll.payable - tNo.payable); // tax that locum and FPP add to the year
      const t = Object.assign({}, tAll, { payable: r2(tAll.payable * share), zakat: r2(tAll.zakat * share), yearPayable: tAll.payable, priorEstimate: r2(prior), perMonth: r2(tAll.payable / Math.max(1, yearMonths)) });
      const takeHome = r2(proj + oiHere + (a.allowEx || 0) + a.exempt - a.ee - a.socso - a.vol - t.payable - t.zakat);
      // The whole calendar year, earlier months included, for "this year" figures.
      const oiBefore = oi.sum * before / 12, yearTakeHome = r2(takeHome + priorNet + oiBefore - (tAll.payable - t.payable) - (tAll.zakat - t.zakat));
      return Object.assign(a, { tax: t, takeHome, yearMonths, yearTakeHome });
    });
  }
  // Present value of tax paid, spread evenly over each year's months
  function taxPV(years, cur, inf) {
    return years.reduce((t, y) => {
      const per = (y.tax.payable + y.tax.zakat) / y.months;
      return t + y.is.reduce((s, i) => s + per * Math.pow(1 + inf, -(i - cur) / 12), 0);
    }, 0);
  }
  return { RULES, CAPS, UNTIL, LATEST, homeInterest, pcbBalance, otherIncome, claimPays, claimStatus, currentYear, rollReliefs, pastReliefs, pastYear, STAY, rulesFor, taxOnChargeable, reliefs, assess, byYear, taxPV };
});
