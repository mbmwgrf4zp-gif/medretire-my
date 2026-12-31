/* MedRetire MY calculation engine, v0.7.
 * Pure functions, no DOM. Loaded by index.html (window.MR) and by the tests (require).
 * Every rule cites its row in SOURCES.md as [n]. Month indexes are year*12 + (month-1).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.MR = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Reference data ----------
  const G = { // [1] Lampiran D1
    UD9: { min: 2250, max: 11110, kgt: 225, kgm: 262.68 },
    UD10: { min: 3840, max: 12150, kgt: 250, kgm: 286.80 },
    UD12: { min: 5530, max: 13540, kgt: 270, kgm: 320.25 },
    UD13: { min: 6210, max: 14370, kgt: 290, kgm: 339.96 },
    UD14: { min: 6560, max: 15360, kgt: 320, kgm: 362.13 },
    UD15: { min: 7030, max: 16350, kgt: 400, kgm: 374.25 },
    // Gred Khas, Kumpulan Pengurusan Tertinggi [54][61]: annual increment 9% of current salary; promotion adds 9% of the new grade minimum.
    VK7: { min: 7990, max: 22040, kgt: 0, pct: 0.09, kgm: 437.63, kpt: true },
    VK6: { min: 8650, max: 24030, kgt: 0, pct: 0.09, kgm: 477.01, kpt: true },
    VK5: { min: 9400, max: 26200, kgt: 0, pct: 0.09, kgm: 519.94, kpt: true },
    // Gred Utama (management pathway): same pay table, separate posts [54].
    VU7: { min: 7990, max: 22040, kgt: 0, pct: 0.09, kgm: 437.63, kpt: true, utama: true },
    VU6: { min: 8650, max: 24030, kgt: 0, pct: 0.09, kgm: 477.01, kpt: true, utama: true },
    VU5: { min: 9400, max: 26200, kgt: 0, pct: 0.09, kgm: 519.94, kpt: true, utama: true }
  };
  const kgtOf = (grade, sal) => { const g = G[grade]; return g.pct ? r2(sal * g.pct) : g.kgt; };
  const ORDER = Object.keys(G);
  const IT = { // [12]
    UD9: { itka: 300, itk: 0, itp: 300 }, UD10: { itka: 0, itk: 400, itp: 400 },
    UD12: { itka: 0, itk: 550, itp: 700 }, UD13: { itka: 0, itk: 600, itp: 700 },
    UD14: { itka: 0, itk: 800, itp: 900 }, UD15: { itka: 0, itk: 2100, itp: 1100 },
    VK7: { itka: 0, itk: 2500, itp: 1300, itju: 1000 }, VK6: { itka: 0, itk: 3050, itp: 1600, itju: 1500 }, VK5: { itka: 0, itk: 4000, itp: 2000, itju: 2500 }, // [56][79]
    VU7: { itka: 0, itk: 2500, itp: 1300, itju: 1000 }, VU6: { itka: 0, itk: 3050, itp: 1600, itju: 1500 }, VU5: { itka: 0, itk: 4000, itp: 2000, itju: 2500 }
  };
  const BIP = { UD9: 1600, UD10: 1900, UD12: 2200, UD13: 2500, UD14: 2800, UD15: 3000, VK7: 3100, VK6: 3100, VK5: 3100, VU7: 3100, VU6: 3100, VU5: 3100 }; // [13][56]
  const BIPPW_GRADES = ['UD10', 'UD12', 'UD13', 'UD14']; // [14]
  // A34: Utama/Khas and above RM2,480; a hospital director without the postgraduate qualification RM250 [16][81].
  const ADM = { UD9: 1280, UD10: 1520, UD12: 1760, UD13: 2000, UD14: 2240, UD15: 2240, VK7: 2480, VK6: 2480, VK5: 2480, VU7: 2480, VU6: 2480, VU5: 2480 };
  const ADM_NOQUAL = 250;
  // BIPP [bandar, luar bandar]; Gred Khas rows only (the schedule names Khas, not Utama) [17][80].
  const BIPP = { UD12: [500, 1000], UD13: [800, 1300], UD14: [1100, 1600], UD15: [1100, 1600], VK7: [1400, 1900], VK6: [1700, 2200], VK5: [2000, 2500] };
  // ---------- Regional and rural (JPA SR.8.1.2) ----------
  // BIW A?? (p.110): new or newly eligible from 1 Dec 2024: Utama/Khas RM960, Gred 9-15 RM360. Existing recipients keep their protected rate [82].
  const BIW_NEW = { kpt: 960, ud: 360 };
  // Insentif Pedalaman A40: new rate Gred 9-15 RM210 [84]. BIMLTK by tahap; BIMLTK recipients cannot also get Insentif Pedalaman [85].
  const PED_NEW = 210;
  const BIMLTK = { P1: 500, P2: 1000, P3: 1500 };
  // BIPW A67/A67-1 by locality. Column order inferred from the rows (no headers on the page) [83]:
  // [Turus, Khas/Utama A, B, C, Gred 14-15, 11-13, 9-10, 5-8, 1-4]. Rows that list only five amounts cover Gred 14-15 down; senior amounts not captured.
  const BIPW = {
    KL: ['Kuala Lumpur, Putrajaya, Petaling Jaya, Subang Jaya, Shah Alam', [2500, 2000, 1600, 1300, 1100, 700, 600, 550, 500]],
    PNG: ['Pulau Pinang (island)', [2500, 2000, 1600, 1300, 1100, 700, 600, 550, 500]],
    SEL: ['Selangor, other areas', [900, 700, 500, 450, 400]], SPR: ['Seberang Perai', [900, 700, 500, 450, 400]],
    JB: ['Johor Bahru, Kulaijaya', [900, 700, 500, 450, 400]], JHR: ['Johor, other areas', [900, 700, 300, 280, 230]],
    IPH: ['Ipoh', [900, 700, 300, 250, 200]], PRK: ['Perak, other areas', [900, 700, 250, 220, 180]],
    SRB: ['Seremban', [900, 700, 400, 350, 300]], NS: ['Negeri Sembilan, other areas', [900, 700, 300, 280, 250]],
    MLK: ['Melaka, bandar', [900, 700, 400, 350, 300]], MLO: ['Melaka, other areas', [900, 700, 300, 250, 230]],
    LGK: ['Langkawi', [900, 700, 500, 450, 400]], AST: ['Alor Setar, Sungai Petani', [900, 700, 450, 400, 350]], KDH: ['Kedah, other areas', [900, 700, 300, 270, 230]],
    KGR: ['Kangar', [900, 700, 280, 250, 220]], PLS: ['Perlis, other areas', [900, 700, 260, 230, 200]],
    KTN: ['Kuantan', [900, 700, 350, 300, 250]], PHG: ['Pahang, other areas', [900, 700, 280, 250, 220]],
    KT: ['Kuala Terengganu, Dungun', [900, 700, 350, 300, 250]], TRG: ['Terengganu, other areas', [900, 700, 270, 230, 180]],
    KB: ['Kota Bharu', [900, 700, 300, 250, 200]], KTN2: ['Kelantan, other areas', [900, 700, 250, 200, 170]],
    KK: ['Kota Kinabalu, Labuan', [2500, 2000, 1600, 1500, 1300, 1130, 930, 830, 730]],
    SDK: ['Sandakan', [2500, 2000, 1600, 1500, 1250, 1080, 880, 780, 680]], SBH: ['Sabah, other areas', [2500, 2000, 1600, 1500, 1200, 1030, 830, 730, 630]],
    KCH: ['Kuching, Miri, Bintulu', [2500, 2000, 1600, 1300, 900, 700, 600, 550, 500]], SWK: ['Sarawak, other areas', [900, 700, 500, 450, 400]]
  };
  const BIPW_COL = { VK5: 1, VU5: 1, VK6: 2, VU6: 2, VK7: 3, VU7: 3, UD14: 4, UD15: 4, UD12: 5, UD13: 5, UD9: 6, UD10: 6 };
  // ---------- Clinical claims logged in Your service ----------
  // A68 extended hours RM80/h, the same rate for a specialist (the circular names medical officers only; specialists as reported by the owner); A80 Saturday elective surgery MO RM80/h, specialist RM200/h; A33 air health RM100 per flight leg [86].
  const CLIN = { xh: 80, ssMO: 80, ssSP: 200, air: 100 };
  // HLP Master's study allowances, KKM guideline 2025 Lampiran A [87].
  const HLP = { eshA: 900, eshB: 800, book: 750, equip: 900, thesis: 1500, thesisPH: 6000 };
  const BISH = { A: 300, B: 250, L: 150 }; // [19]
  const ETAP_CHANGE = 2025 * 12 + 9; // [20][21]
  const ETAP = {
    old: { SP: { aw: 230, ae: 250, p4w: 150, p4e: 160, pw: 100, pe: 105 }, MO: { aw: 200, ae: 220, p4w: 130, p4e: 140, pw: 80, pe: 85 } },
    now: { SP: { aw: 325, ae: 350, p4w: 200, p4e: 220, pw: 135, pe: 150 }, MO: { aw: 280, ae: 300, p4w: 180, p4e: 190, pw: 110, pe: 120 } }
  };
  const OCK = ['aw', 'ae', 'p4w', 'p4e', 'pw', 'pe'];
  const GCR_MAX = 180, GCR_EARLY_MAX = 90; // [28][29]
  const MIN_PENSION = [{ from: 0, amt: 1000 }, { from: 2027 * 12, amt: 1350 }]; // [39]
  const MIN_PENSION_MONTHS = 300; // [39]
  const WAJIB_AGES = [55, 56, 58, 60];
  const KW_KEYS = ['inc', 'bipk', 'bish', 'bipp', 'pkd', 'hs', 'biw', 'bipw', 'ped', 'bimltk']; // [35] user classifies each

  // ---------- Helpers ----------
  const idxOf = s => { if (!s) return null; const [y, m] = String(s).split('-').map(Number); return (y && m >= 1 && m <= 12) ? y * 12 + m - 1 : null; };
  const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const yearOf = i => Math.floor(i / 12);
  const monOf = i => ((i % 12) + 12) % 12;
  const num = (x, d = 0) => { const v = parseFloat(x); return isFinite(v) ? v : d; };
  const pos = x => Math.max(0, num(x));
  const r2 = x => Math.round(x * 100) / 100;
  const daysIn = i => new Date(yearOf(i), monOf(i) + 1, 0).getDate();
  const quarterStart = m => Math.floor(m / 3) * 3; // [40]
  const inQuarters = h => h === 'qn' || h === 'qf' || h === 'q';

  // ---------- Salary rules ----------
  function increment(grade, sal, kgtOverride) { // [3] para 54; Gred Khas uses 9% of salary in the same rule [61]
    const g = G[grade], kgt = kgtOverride > 0 ? kgtOverride : kgtOf(grade, sal);
    if (sal >= g.max) return { add: g.kgm, kind: 'kgm' };
    const gap = r2(g.max - sal);
    if (gap >= kgt) return { add: kgt, kind: kgtOverride > 0 ? 'kup' : 'kgt' };
    if (gap < g.kgm) return { add: g.kgm, kind: 'kgm' };
    return { add: gap, kind: 'gap' };
  }
  // [7] P.U. (A) 163/2017 reg. 4(2): final salary + higher of new-grade KGT or last annual increment received
  function promotionSalary(sal, fromGrade, toGrade, lastInc) {
    const nf = G[toGrade], of = G[fromGrade];
    const add = Math.max(nf.pct ? r2(nf.min * nf.pct) : nf.kgt, pos(lastInc)); // Gred Khas: 9% of the new grade minimum [61]
    const s = Math.max(nf.min, r2(sal + add));
    const flags = [];
    if (sal > of.max) flags.push('Final salary in the previous grade is above its maximum. JPA (Bahagian Perkhidmatan) sets the promotion salary.');
    if (s > nf.max) flags.push('Promotion salary is above the new grade maximum. JPA (Bahagian Saraan) decides a KUP salary.');
    return { sal: s, add, flags };
  }

  // ---------- Career status and allowances ----------
  function statusAt(v, i) {
    const gz = idxOf(v.gaz), sw = idxOf(v.swe);
    if (gz !== null && i >= gz) return 'SP';
    if (sw !== null && i >= sw) return 'SWE';
    if ((v.status === 'SP' || v.status === 'CON') && gz !== null) return 'TR';
    if (v.status === 'SWE' && sw !== null) return 'TR';
    if (v.status === 'HO') { const he = idxOf(v.hoEnd); return he !== null && i >= he ? 'MO' : 'HO'; }
    return v.status === 'CON' ? 'SP' : v.status || 'MO';
  }
  // ---------- Service bonds (HLP and other study-leave agreements) [62] ----------
  // Each bond: { start: 'YYYY-MM', years, damages, prorate, settle }. Damages apply if you leave before the bond ends.
  // prorate: only when the user confirms their agreement reduces damages after half the bond is served; reduction by the share
  // of the bond still owed (assumption: the exact formula is in the agreement). settle: an agreed settlement amount, used as is.
  function bondDamages(bonds, leaveI) {
    let total = 0; const rows = [];
    for (const b of (Array.isArray(bonds) ? bonds : [])) {
      const s = idxOf(b.start), n = Math.round(12 * num(b.years, 0)), d = pos(b.damages);
      if (s === null || n <= 0) continue;
      const end = s + n, served = Math.max(0, Math.min(n, leaveI - s));
      let owe = 0, how = 'none';
      if (leaveI < end) {
        if (b.settle !== '' && b.settle != null && !isNaN(+b.settle) && +b.settle >= 0) { owe = pos(b.settle); how = 'settlement'; } // an agreed RM0 counts too
        else if (b.prorate && served >= n / 2) { owe = r2(d * (n - served) / n); how = 'prorated'; }
        else { owe = d; how = 'full'; }
      }
      total += owe; rows.push({ end, served, owe, how });
    }
    return { total: r2(total), rows };
  }

  // ---------- Senior grades (MOF Lampiran A, Buku Senarai Perjawatan 2026) [54] ----------
  // Reference only: annual increment is 9% under PP 2/2024, method not yet verified, so no projections.
  const SENIOR = [
    ['VK7', 'Gred Khas C', 7990, 22040, 437.63], ['VK6', 'Gred Khas B', 8650, 24030, 477.01], ['VK5', 'Gred Khas A', 9400, 26200, 519.94],
    ['VK4', 'Gred Khas Turus III', 10350, 28560, 566.74], ['VK3', 'Gred Khas Turus II', 11380, 31140, 612.08], ['VK2', 'Gred Khas Turus I', 12240, 33950, 661.04],
    ['VU7', 'Gred Utama C', 7990, 22040, 437.63], ['VU6', 'Gred Utama B', 8650, 24030, 477.01], ['VU5', 'Gred Utama A', 9400, 26200, 519.94],
    ['VU4', 'Gred Utama Turus III', 10350, 28560, 566.74], ['VU3', 'Gred Utama Turus II', 11380, 31140, 612.08], ['VU2', 'Gred Utama Turus I', 12410, 34360, 661.04]
  ].map(([code, name, min, max, kgm]) => ({ code, name, min, max, kgt: '9%', kgm }));
  // JPA PPSM Elaun Dalam Perkhidmatan, SR.8.1.2: ITK (A1-1, from 1 Jan 2026), ITP (A14-1), BIP (A8) [56].
  // BIPK (A52) and BISH (A73) name only Kumpulan Pengurusan dan Profesional and Pelaksana, so none here. ITJU [79].
  const SENIOR_ALLOW = { C: { itk: 2500, itp: 1300 }, B: { itk: 3050, itp: 1600 }, A: { itk: 4000, itp: 2000 }, 'Turus III': { itk: 5000, itp: 2500 }, 'Turus II': { itk: 5100, itp: 2500 }, 'Turus I': { itk: 5200, itp: 2500 } };
  const SENIOR_BIP = 3100;
  const SENIOR_ITJU = { C: 1000, B: 1500, A: 2500 }; // Turus rates not confirmed: left at 0 [79]
  SENIOR.forEach(x => { const lvl = x.name.replace(/^Gred (Khas|Utama) /, ''); const a = SENIOR_ALLOW[lvl]; x.itk = a.itk; x.itp = a.itp; x.bip = SENIOR_BIP; x.itju = SENIOR_ITJU[lvl] || 0; x.grossFrom = x.min + a.itk + a.itp + SENIOR_BIP + x.itju; });
  // ---------- Consultant recognition (Surat Pekeliling KPK Bil. 24/2022) [55] ----------
  // Title only: no change to basic salary or allowances.
  const SENIOR_RANK = { VK7: 1, VU7: 1, VK6: 2, VU6: 2, VK5: 3, VU5: 3, VK4: 4, VU4: 4, VK3: 5, VU3: 5, VK2: 6, VU2: 6 };
  function consEligibleFrom(v) { const gz = idxOf(v.gaz); return gz === null ? null : gz + 120; } // more than 10 years gazetted (para 6, 8)
  function designation(v, i, grade) {
    const st = statusAt(v, i), g = grade || v.grade, r = SENIOR_RANK[g] || 0;
    if (st !== 'SP') return st;
    if (r >= 2) return 'SCON';                       // Gred Khas or Utama B and above (para 7)
    if (r >= 1) return 'CON';                        // Gred Khas or Utama C (para 6)
    if (v.consRoute) { const cd = idxOf(v.consDate); if (cd === null || i >= cd) return 'CON'; } // MDAC after >10 years, or DG appointment
    return 'SP';
  }
  function fixedAllow(grade, v, i) { // imbuhan tetap, counts for GCR [12]
    v = postingView(v, i);
    const t = IT[grade], itp = bipwAmt(grade, v) > 0 ? 0 : t.itp * (inQuarters(v.house) ? 0.25 : 1); // BIPW instead of ITP, only when BIPW is higher [83][99]
    const to = idxOf(v.allowTo), other = (i === undefined || to === null || i <= to) ? pos(v.allow) : 0;
    const itju = t.itju || 0; // ITJU: fixed remuneration of Utama/Khas posts, counts for GCR [79]
    return { itka: t.itka, itk: t.itk, itp, itju, other, sum: t.itka + t.itk + itp + itju + other };
  }
  // KWSP and tax treatment of fixed pay (v2.31) [111][112]:
  // ITK is not a KWSP wage (JANM EC note E.2); ITP, ITKA and BISH are (E.1). Tax: imbuhan tetap, BISH, BI Pakar and the regional
  // payments are reported as exempt on Borang EC; basic, BIPK and other incentives are taxable. Checked against JANM payslips and EC forms.
  const kwFixed = fx => fx.sum - fx.itk;
  const taxExempt = (fx, dc) => fx.itka + fx.itk + fx.itp + fx.itju + dc.bish + (dc.st === 'SP' ? dc.inc : 0) + dc.biw + dc.bipw;
  // BIPW: only when you transferred region and do not live in government or spouse's quarters (then ITP instead) [83].
  function bipwAmt(grade, v) {
    if (!v.c_bipw || inQuarters(v.house)) return 0;
    const itp0 = IT[grade] ? IT[grade].itp : 0;
    if (v.bipwAmt !== '' && v.bipwAmt != null && +v.bipwAmt > 0) return pos(v.bipwAmt) >= itp0 ? pos(v.bipwAmt) : 0; // your payslip amount; below ITP, ITP is paid instead [99]
    const row = BIPW[v.bipwLoc]; const col = BIPW_COL[grade]; if (!row || col === undefined) return 0;
    const a = row[1], k = a.length === 9 ? col : col - 4, amt = k >= 0 && a[k] != null ? a[k] : 0;
    return amt >= (IT[grade] ? IT[grade].itp : 0) ? amt : 0; // "Kadar ITP digunakan jika kadar BIPW ... lebih rendah" [99]
  }
  function biwAmt(grade, v) {
    if (!v.c_biw) return 0;
    if (v.biwAmt !== '' && v.biwAmt != null && +v.biwAmt > 0) return pos(v.biwAmt); // protected rate for existing recipients
    return G[grade] && G[grade].kpt ? BIW_NEW.kpt : BIW_NEW.ud;
  }
  function ruralAmt(grade, v) { // BIMLTK wins; then Insentif Pedalaman, never both [85]
    const b = BIMLTK[v.bimltk] || 0; if (b) return { bimltk: b, ped: 0 };
    if (!v.c_ped) return { bimltk: 0, ped: 0 };
    const amt = v.pedAmt !== '' && v.pedAmt != null && +v.pedAmt > 0 ? pos(v.pedAmt) : (G[grade] && G[grade].kpt ? 0 : PED_NEW); // KPT rate not published on A40
    return { bimltk: 0, ped: amt };
  }
  // Acting (Elaun Pemangkuan, UP.3.1.3 branch A): difference between the acting post's minimum and your salary, when that difference is at
  // least your annual increment. Other branches not read: returns null so you enter the amount from your letter [88].
  function actingAllow(sal, grade, actGrade) {
    const g = G[actGrade]; if (!g || !G[grade]) return null;
    const d = r2(g.min - num(sal)), k = kgtOf(grade, num(sal));
    return d >= k && d > 0 ? d : null;
  }
  const epkAllow = base => r2(pos(base) * 0.25); // Elaun Penanggungan Kerja, PO.1.1.6(B): 25% of the starting salary of the post covered [89]
  // Listed HLP allowances over a sponsored period, by the month: books and equipment are yearly but paid in proportion for a part
  // year, Elaun Sara Hidup for the months studied, thesis once only where the programme requires a thesis [87][104].
  function hlpAllow(rate, months, opt) {
    const m = Math.max(0, num(months)), esh = rate === 'B' ? HLP.eshB : rate === 'A' ? HLP.eshA : 0, o0 = opt || {};
    if (!esh) return { esh: 0, book: 0, equip: 0, thesis: 0, total: 0 };
    const o = { esh: r2(esh * m), book: r2(HLP.book * m / 12), equip: r2(HLP.equip * m / 12), thesis: o0.thesis === false ? 0 : o0.ph ? HLP.thesisPH : HLP.thesis };
    o.total = r2(o.esh + o.book + o.equip + o.thesis); return o;
  }
  // ---------- Roster log: locum (loc), FPP (fpp), Saturday elective surgery (ss) and extended-hours clinic (xh, v2.79) by date (v2.66) ----------
  // An entry is { d, k, place, h, rate, flat }. It is planned until its date has passed; only then does money count.
  const rosterYm = d => String(d || '').slice(0, 7);
  // Calendar file for calls, leave and extra days between two dates (YYYY-MM-DD, both included). Fixed IDs, so a later file can update the same
  // entries. Names only: no hospital, ringgit or leave type, because calendars are often shared. seq must grow with each file.
  function rosterICS(log, from, to, now) {
    const ok = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')), items = [], seen = {}, add = (k, d, e, name) => { const b = k + '-' + d, n = seen[b] = (seen[b] || 0) + 1; items.push({ id: n > 1 ? b + '-' + n : b, d, to: e, name }); };
    const L = log || {}, by = (x, y) => String(x.d).localeCompare(String(y.d)), within = d => ok(d) && d >= from && d <= to;
    (L.calls || []).filter(x => within(x.d)).sort(by).forEach(x => add('call', x.d, x.d, 'On call'));
    (L.leave || []).filter(x => ok(x.d)).sort(by).forEach(x => { const e = ok(x.to) && x.to >= x.d ? x.to : x.d; if (e >= from && x.d <= to) add('leave', x.d, e, x.ap === false ? 'Leave (planned)' : 'Leave'); });
    const XN = { loc: 'Locum', ss: 'Saturday list', xh: 'Extended hours', fpp: 'FPP' };
    (L.xt || []).filter(x => XN[x.k] && within(x.d)).sort(by).forEach(x => add(x.k, x.d, x.d, XN[x.k]));
    const t = now || new Date(), st = t.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', seq = Math.max(0, Math.floor((t - Date.UTC(2026, 0, 1)) / 60000)), c = d => d.replace(/-/g, '');
    const next = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1)).toISOString().slice(0, 10);
    const ev = items.map(x => ['BEGIN:VEVENT', 'UID:' + x.id + '@medretire-my', 'DTSTAMP:' + st, 'LAST-MODIFIED:' + st, 'SEQUENCE:' + seq, 'DTSTART;VALUE=DATE:' + c(x.d), 'DTEND;VALUE=DATE:' + c(next(x.to)), 'SUMMARY:' + x.name, 'END:VEVENT'].join('\r\n'));
    return { items, ics: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MedRetire MY//Roster//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'].concat(ev, 'END:VCALENDAR').join('\r\n') + '\r\n' };
  }
  // Public holidays by state (v2.81), copied from the JPM tables read page by page [138]. '*' every state; '-X' every state but X; otherwise the states named.
  // A date ending in ? is marked "tertakluk kepada perubahan" (may change) by JPM.
  const HOL = {
    2026: ['01-01|New Year|KUL LBN PJY MLK NSN PHG PRK PNG SBH SWK SGR', '01-14|Yang di-Pertuan Besar Negeri Sembilan\'s birthday|NSN', '01-17|Israk dan Mikraj|KDH NSN PLS TRG', '02-01|Thaipusam|KUL PJY JHR NSN PRK PNG SGR', '02-01|Federal Territory Day|KUL LBN PJY',
      '02-17|Chinese New Year|*', '02-18|Chinese New Year, second day|*', '02-19|Awal Ramadan|JHR KDH', '02-20|Melaka Independence Declaration Day|MLK', '03-04|Sultan of Terengganu\'s coronation|TRG', '03-07|Nuzul Al-Quran|KUL LBN PJY KTN PHG PRK PLS PNG SGR TRG',
      '03-20|Hari Raya Puasa, extra day|*', '03-21|Hari Raya Puasa|*', '03-22|Hari Raya Puasa, second day|*', '03-23|Sultan of Johor\'s birthday|JHR', '03-23|Hari Raya Puasa, third day|MLK', '03-30|Yang di-Pertua Negeri Sabah\'s birthday|SBH', '04-03|Good Friday|SBH SWK', '04-26|Sultan of Terengganu\'s birthday|TRG',
      '05-01|Labour Day|*', '05-17|Raja of Perlis\'s birthday|PLS', '05-22|Hari Hol Pahang|PHG', '05-26|Hari Arafah|KTN TRG', '05-27|Hari Raya Haji|*', '05-28|Hari Raya Haji, second day|KTN TRG KDH PLS', '05-30|Kaamatan|LBN SBH', '05-31|Kaamatan, second day|LBN SBH', '05-31|Wesak Day|*',
      '06-01|Agong\'s birthday|*', '06-01|Gawai|SWK', '06-02|Gawai, second day|SWK', '06-17|Awal Muharram|*', '07-05|Sultan of Kedah\'s birthday|KDH', '07-07|George Town World Heritage Day|PNG', '07-11|Yang di-Pertua Negeri Penang\'s birthday|PNG', '07-21|Hari Hol Johor|JHR', '07-22|Sarawak Day|SWK', '07-31|Sultan of Pahang\'s birthday|PHG',
      '08-24|Yang di-Pertua Negeri Melaka\'s birthday|MLK', '08-25|Maulidur Rasul|*', '08-31|National Day|*', '09-16|Malaysia Day|*', '09-29|Sultan of Kelantan\'s birthday|KTN', '09-30|Sultan of Kelantan\'s birthday, second day|KTN', '10-10|Yang di-Pertua Negeri Sarawak\'s birthday|SWK', '11-06|Sultan of Perak\'s birthday|PRK',
      '11-08|Deepavali|-SWK', '12-11|Sultan of Selangor\'s birthday|SGR', '12-24|Christmas Eve|SBH', '12-25|Christmas|*'],
    2027: ['01-01|New Year|KUL LBN PJY MLK NSN PHG PRK PNG SBH SWK SGR', '01-06|Israk dan Mikraj|KDH NSN PLS TRG', '01-14|Yang di-Pertuan Besar Negeri Sembilan\'s birthday|NSN', '01-22|Thaipusam|KUL PJY JHR NSN PRK PNG SGR', '02-01|Federal Territory Day|KUL LBN PJY',
      '02-06|Chinese New Year|*', '02-07|Chinese New Year, second day|*', '02-08?|Awal Ramadan|JHR KDH', '02-20|Melaka Independence Declaration Day|MLK', '02-24|Nuzul Al-Quran|KUL LBN PJY KTN PHG PRK PLS PNG SGR TRG', '03-04|Sultan of Terengganu\'s coronation|TRG',
      '03-10?|Hari Raya Puasa|*', '03-11?|Hari Raya Puasa, second day|*', '03-12|Hari Raya Puasa, third day|MLK', '03-23|Sultan of Johor\'s birthday|JHR', '03-26|Good Friday|SBH SWK', '03-30|Yang di-Pertua Negeri Sabah\'s birthday|SBH', '04-26|Sultan of Terengganu\'s birthday|TRG',
      '05-01|Labour Day|*', '05-16|Hari Arafah|KTN TRG', '05-17?|Hari Raya Haji|*', '05-17|Raja of Perlis\'s birthday|PLS', '05-18?|Hari Raya Haji, second day|KTN TRG KDH PLS', '05-20|Wesak Day|*', '05-22|Hari Hol Pahang|PHG', '05-30|Kaamatan|LBN SBH', '05-31|Kaamatan, second day|LBN SBH',
      '06-01|Gawai|SWK', '06-02|Gawai, second day|SWK', '06-06|Awal Muharram|*', '06-07|Agong\'s birthday|*', '06-20|Sultan of Kedah\'s birthday|KDH', '07-07|George Town World Heritage Day|PNG', '07-10|Yang di-Pertua Negeri Penang\'s birthday|PNG', '07-11|Hari Hol Johor|JHR', '07-22|Sarawak Day|SWK', '07-30|Sultan of Pahang\'s birthday|PHG',
      '08-15|Maulidur Rasul|*', '08-24|Yang di-Pertua Negeri Melaka\'s birthday|MLK', '08-31|National Day|*', '09-16|Malaysia Day|*', '09-29|Sultan of Kelantan\'s birthday|KTN', '09-30|Sultan of Kelantan\'s birthday, second day|KTN', '10-09|Yang di-Pertua Negeri Sarawak\'s birthday|SWK', '10-28?|Deepavali|-SWK', '11-05|Sultan of Perak\'s birthday|PRK',
      '12-11|Sultan of Selangor\'s birthday|SGR', '12-24|Christmas Eve|SBH', '12-25|Christmas|*', '12-26|Israk dan Mikraj|KDH NSN PLS TRG'] };
  // 2011 to 2025 (v2.84), packed: month, day, code, and '=states' where they differ from the usual ones for that holiday [143].
  const HOLK = {
    ny: 'New Year|KUL LBN PJY MLK NSN PHG PRK PNG SBH SWK SGR', ns: "Yang di-Pertuan Besar Negeri Sembilan's birthday|NSN", im: 'Israk dan Mikraj|KDH NSN PLS TRG', th: 'Thaipusam|KUL PJY JHR NSN PRK PNG SGR', ft: 'Federal Territory Day|KUL LBN PJY', c1: 'Chinese New Year|*',
    c2: 'Chinese New Year, second day|*', ar: 'Awal Ramadan|JHR KDH MLK', mi: 'Melaka Independence Declaration Day|MLK', tc: "Sultan of Terengganu's coronation|TRG", nq: 'Nuzul Al-Quran|KUL LBN PJY KTN PHG PRK PLS PNG SGR TRG', r1: 'Hari Raya Puasa|*',
    r2: 'Hari Raya Puasa, second day|*', r3: 'Hari Raya Puasa, third day|MLK', sj: "Sultan of Johor's birthday|JHR", gf: 'Good Friday|SBH SWK', mb: 'Melaka Historic City Day|MLK', st: "Sultan of Terengganu's birthday|TRG",
    ld: 'Labour Day|*', hp: 'Hari Hol Pahang|PHG', rp: "Raja of Perlis's birthday|PLS", ws: 'Wesak Day|*', k1: 'Kaamatan|LBN SBH', k2: 'Kaamatan, second day|LBN SBH',
    g1: 'Gawai|SWK', g2: 'Gawai, second day|SWK', ag: "Agong's birthday|*", af: 'Hari Arafah|KTN TRG', h1: 'Hari Raya Haji|*', h2: 'Hari Raya Haji, second day|KDH KTN PLS TRG',
    am: 'Awal Muharram|*', sk: "Sultan of Kedah's birthday|KDH", gt: 'George Town World Heritage Day|PNG', gp: "Yang di-Pertua Negeri Penang's birthday|PNG", sw: 'Sarawak Day|SWK', sp: "Sultan of Pahang's birthday|PHG",
    hj: 'Hari Hol Johor|JHR', gm: "Yang di-Pertua Negeri Melaka's birthday|MLK", mr: 'Maulidur Rasul|*', nd: 'National Day|*', nr: 'Replacement for National Day|*', my: 'Malaysia Day|*',
    kb: "Sultan of Kelantan's birthday|KTN", kc: "Sultan of Kelantan's birthday, second day|KTN", gb: "Yang di-Pertua Negeri Sabah's birthday|SBH", gs: "Yang di-Pertua Negeri Sarawak's birthday|SWK", pk: "Sultan of Perak's birthday|PRK", dv: 'Deepavali|-SWK',
    ss: "Sultan of Selangor's birthday|SGR", xe: 'Christmas Eve|SBH', xm: 'Christmas|*', ex: 'Extra public holiday|*'
  };
  const HOLP = {
    2011: '0101ny,0111hj,0114ns,0116sk,0120th,0201ft,0203c1,0204c2,0215mr,0304tc,0330kb,0331kc,0415mb,0419pk,0422gf,0501ld,0507hp,0517rp,0517ws,0530k1,0531k2,0601g1,0602g2,0604ag,0629im=KDH NSN PLS,0707gt,0709gp,0720st,0801ar,0817nq=KTN PHG PRK PLS PNG SGR TRG,0830r1,0831nd,0831r2,0901nr,0910gs,0916my,1001gb,1008gm,1024sp,1026dv=-LBN SWK,1106h1,1107h2,1122sj,1127am,1211ss,1225xm',
    2012: '0101ny,0114ns,0115sk,0123c1,0124c2,0201ft,0205mr,0207th,0304tc,0406gf,0415mb,0419pk,0501ld,0505ws,0507hp,0517rp,0530k1,0531k2,0601g1,0602ag,0602g2,0617im=KDH NSN PLS,0707gt,0714gp,0720st,0721ar,0806nq=KTN PHG PRK PLS PNG SGR TRG,0819r1,0820r2,0831nd,0908gs,0916my,1006gb,1013gm,1024sp,1026h1,1027h2,1111kb,1112kc,1113dv=-LBN SWK,1115am,1122sj,1211ss,1220hj,1225xm',
    2013: '0101ny,0114ns,0120sk,0124mr,0127th,0201ft,0210c1,0211c2,0304tc,0329gf,0415mb,0419pk,0426st,0501ld,0507hp,0517rp,0524ws,0530k1,0531k2,0601ag,0601g1,0602g2,0606im=KDH NSN PLS,0707gt,0710ar,0713gp,0726nq=KTN PHG PRK PLS PNG SGR TRG,0808r1,0809r2,0831nd,0914gs,0916my,1005gb,1011gm,1015h1,1016h2,1024sp,1102dv,1105am,1111kb,1112kc,1122sj,1209hj,1211ss,1225xm',
    2014: '0101ny,0114mr,0115ns,0117th,0119sk,0131c1,0201c2,0203ft,0304tc,0415mb,0418gf,0419pk,0426st,0501ld,0507hp,0513ws,0517rp,0527im=KDH NSN PLS,0530k1,0531k2,0601g1,0602g2,0607ag,0629ar,0707gt,0712gp,0715nq,0728r1,0729r2,0831nd,0913gs,0916my,1004gb,1005h1,1006h2,1010gm,1022dv,1024sp,1025am,1111kb,1112kc,1122sj,1129hj,1211ss,1225xm',
    2015: '0101ny,0103mr,0114ns,0118sk,0201ft,0203th,0219c1,0220c2,0304tc,0323sj,0403gf,0415mb,0426st,0501ld,0503ws,0507hp,0516im=KDH NSN PLS,0517rp,0530k1,0531k2,0601g1,0602g2,0606ag,0618ar,0704nq,0707gt,0711gp,0717r1,0718r2,0831nd,0912gs,0916my,0924h1,0925h2,1003gb,1009gm,1014am,1024sp,1101ex=JHR,1110dv,1111kb,1112kc,1118hj,1127pk,1211ss,1224mr,1225xm',
    2016: '0101ny,0114ns,0117sk,0124th,0201ft,0208c1,0209c2,0304tc,0323sj,0325gf,0415mb,0426st,0501ld,0505im=KDH NSN PLS,0507hp,0517rp,0521ws,0530k1,0531k2,0601g1,0602g2,0604ag,0607ar,0622nq,0706r1,0707gt,0707r2,0709gp,0831nd,0910gs,0912h1,0913h2,0916my,1001gb,1002am,1014gm,1024sp,1029dv,1106hj,1111kb,1112kc,1127pk,1211ss,1212mr,1225xm',
    2017: '0101ny,0114ns,0115sk,0128c1,0129c2,0201ft,0209th,0304tc,0323sj,0414gf,0415mb,0424ex,0424im=KDH NSN PLS,0426st,0501ld,0507hp,0510ws,0517rp,0527ar,0530k1,0531k2,0601g1,0602g2,0612nq,0625r1,0626r2,0707gt,0708gp,0722sw,0831nd,0901h1,0902h2,0904ex,0909ag,0909gs,0916my,0922am,1007gb,1013gm,1018dv,1024sp,1027hj,1103pk,1111kb,1112kc,1201mr,1211ss,1225xm',
    2018: '0101ny,0114ns,0121sk,0131th,0201ft,0216c1,0217c2,0304tc,0323sj,0330gf,0414im=KDH NSN PLS,0415mb,0426st,0501ld,0507hp,0509ex,0510ex=-SBH SWK,0511ex=KUL LBN PJY MLK NSN PHG PRK PLS PNG SGR,0513ex=JHR KDH KTN TRG,0517ar,0517ex=SWK,0518ex=SWK,0529ws,0530k1,0531k2,0601g1,0602g2,0602nq,0615r1,0616r2,0707gt,0714gp,0717rp,0722sw,0822h1,0823h2,0831nd,0909ag,0911am,0916my,1006gb,1012gm,1013gs,1015hj,1024sp,1102pk,1106dv,1111kb,1112kc,1120mr,1211ss,1225xm',
    2019: '0101ny,0114ns,0120sk,0121th,0201ft,0205c1,0206c2,0304tc,0323sj,0403im=KDH NSN PLS,0415mb,0419gf,0426st,0501ld,0506ar,0507hp,0519ws,0522nq,0530k1,0531k2,0601g1,0602g2,0605r1,0606r2,0707gt,0713gp,0717rp,0722sw,0730ex,0731sp,0811h1,0812h2,0831nd,0901am,0909ag,0916my,1005gb,1005hj,1011gm,1012gs,1027dv,1101pk,1109mr,1111kb,1112kc,1211ss,1224xe,1225xm',
    2020: '0101ny,0114ns,0125c1,0126c2,0201ft,0208th,0304tc,0322im,0323sj,0410gf,0415mb,0424ar,0426st,0501ld,0507ws,0510nq,0522hp,0524r1,0525r2,0530k1,0531k2,0601g1,0602g2,0608ag,0621sk,0707gt,0711gp,0717rp,0722sw,0730af=TRG,0730sp,0731h1,0801h2,0820am,0824gm,0831nd,0916my,0924hj,1003gb,1010gs,1029mr,1106pk,1111kb,1112kc,1114dv,1211ss,1224xe,1225xm',
    2021: '0101ny,0114ns,0128th,0201ft,0212c1,0213c2,0304tc,0311im,0323sj,0402gf,0413ar,0415mb,0426st,0429nq,0501ld,0513r1,0514r2,0522hp,0526ws,0530k1,0531k2,0601g1,0602g2,0607ag,0620sk,0707gt,0710gp,0717rp,0719af=TRG,0720h1,0721h2,0722sw,0730sp,0810am,0824gm,0831nd,0913hj,0916my,1002gb,1009gs,1019mr,1104dv,1105pk,1111kb,1112kc,1203ex=KUL LBN PJY,1211ss,1224xe,1225xm',
    2022: '0101ny,0114ns,0118th=KUL PJY JHR KDH NSN PRK PNG SGR,0201c1,0201ft,0202c2,0301im,0304tc,0323sj,0403ar,0415gf,0415mb,0419nq,0426st,0501ld,0502r1,0503r2,0504ex=JHR KDH KTN TRG,0515ws,0517rp,0522hp,0530k1,0531k2,0601g1,0602g2,0606ag,0619sk,0707gt,0709af=TRG,0709gp,0710h1,0711h2,0722sw,0730am,0801sp,0824gm,0831nd,0903hj,0916my,1001gb,1008gs,1010mr,1024dv,1104pk,1111kb,1112kc,1118ex,1119ex,1128ex,1211ss,1224xe,1225xm',
    2023: '0101ny,0114ns,0122c1,0123c2,0201ft,0205th,0218im,0304tc,0323ar,0323sj,0407gf,0408nq,0415mb,0421ex,0422r1,0423r2,0426st,0501ld,0504ws,0517rp,0522hp,0530k1,0531k2,0601g1,0602g2,0605ag,0618sk,0628af,0629h1,0630h2,0707gt,0708gp,0719am,0722sw,0730sp,0823hj,0824gm,0831nd,0916my,0928mr,0929kb,0930kc,1007gb,1014gs,1103pk,1112dv,1211ss,1224xe,1225xm',
    2024: '0101ny,0114ns,0125th,0201ft,0208im,0210c1,0211c2,0220mi,0304tc,0312ar,0323sj,0328nq,0329gf,0410r1,0411r2,0426st,0501ld,0517rp,0522hp,0522ws,0530k1,0531k2,0601g1,0602g2,0603ag,0616af,0617h1,0618h2,0630sk,0707am,0707gt,0713gp,0722sw,0730sp,0811hj,0824gm,0826gm,0831nd,0916mr,0916my,0929kb,0930kc,1005gb,1012gs,1031dv,1101pk,1211ss,1224xe,1225xm',
    2025: '0101ny,0114ns,0127im,0129c1,0130c2,0201ft,0211th,0220mi,0302ar=JHR KDH,0304tc,0318nq,0323sj,0330gb,0331r1,0401r2,0402r3,0418gf,0426st,0501ld,0512ws,0517rp,0522hp,0530k1,0531k2,0601g1,0602ag,0602g2,0606af,0607h1,0608h2,0615sk,0627am,0707gt,0712gp,0722sw,0730sp,0731hj,0824gm,0831nd,0905mr,0915ex,0916my,0929kb,0930kc,1011gs,1020dv,1107pk,1211ss,1224xe,1225xm'
  };
  for (const y in HOLP) HOL[y] = HOLP[y].split(',').map(e => { const [n, w] = HOLK[e.slice(4, 6)].split('|'); return e.slice(0, 2) + '-' + e.slice(2, 4) + '|' + n + '|' + (e[6] === '=' ? e.slice(7) : w); });
  const holDow = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).getUTCDay(), holNext = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1)).toISOString().slice(0, 10);
  // Weekend: Friday and Saturday in Kedah, Kelantan and Terengganu, and in Johor from 2014 to 2024; Saturday and Sunday elsewhere [139]
  const friSat = (st, d) => st === 'KDH' || st === 'KTN' || st === 'TRG' || (st === 'JHR' && d >= '2014-01-01' && d < '2025-01-01');
  const HOLC = {};
  // The holidays of one state in one year: {date: {name, may, rep}}. No state: only those every state keeps. null: no list for that year.
  // Replacement days [139]: a holiday on Sunday moves on to the next day that isn't already one. Kelantan and Terengganu do the same for Saturday.
  // Kedah, and Johor from 2014 to 2024, replace only a Friday, by the next free day after the weekend.
  function holidays(y, st) {
    const L = HOL[y]; if (!L) return null; const key = y + (st || ''); if (HOLC[key]) return HOLC[key];
    const o = {}; L.forEach(r => { const [md, name, w] = r.split('|'), S = w.replace(/^-/, '').split(' '), hit = w === '*' ? true : !st ? false : w[0] === '-' ? !S.includes(st) : S.includes(st); if (!hit) return;
      const d = y + '-' + md.slice(0, 5), may = md.endsWith('?'); o[d] = o[d] ? { name: o[d].name + ' and ' + name, may: o[d].may || may } : { name, may }; });
    if (st) { const wd = st === 'KTN' || st === 'TRG' ? 6 : friSat(st, y + '-06-01') ? 5 : 0; Object.keys(o).sort().forEach(d => { if (o[d].rep || holDow(d) !== wd || /^(Extra public holiday|Hari Raya Puasa, extra day)$/.test(o[d].name)) return; // one-off extra days are not replaced
      let n = holNext(d); while (o[n] || (wd === 5 && holDow(n) === 6)) n = holNext(n); if (+n.slice(0, 4) === +y) o[n] = { name: 'Replacement for ' + o[d].name, may: o[d].may, rep: true }; }); }
    return HOLC[key] = o;
  }
  // What kind of day it is for on-call pay: weekend, holiday, or neither
  function dayOff(d, st) { const w = holDow(d), we = friSat(st, d) ? w === 5 || w === 6 : w === 0 || w === 6, H = holidays(+d.slice(0, 4), st), hol = H && H[d] || null; return { we, hol, off: we || !!hol, listed: !!H }; }
  // Yearly annual leave for grades UD9 and above, by first permanent appointment (MyPPSM SR.5.1.1, Jadual 5 and 6) [145]. null in the joining year, when leave is part of a year.
  function leaveDays(start, today) {
    const s = String(start || ''); if (!/^\d{4}-\d{2}/.test(s)) return null; const d = s.length === 7 ? s + '-01' : s, y = +today.slice(0, 4); if (y <= +d.slice(0, 4)) return null;
    if (d < '2005-09-01') return y - +d.slice(0, 4) > 10 || (y - +d.slice(0, 4) === 10 && today.slice(5) >= d.slice(5)) ? 35 : 30;
    return d < '2009-01-01' ? 30 : 25;
  }
  const holAdd = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
  // Weekends that start in a month (ym '2026-12'), and those with nothing logged on either day. busy(date) says whether something is logged. [146]
  function freeWeekends(ym, st, busy) {
    const all = []; for (let d = ym + '-01'; d.slice(0, 7) === ym; d = holNext(d)) if (holDow(d) === (friSat(st, d) ? 5 : 6)) all.push([d, holNext(d)]);
    return { all, free: all.filter(w => !w.some(busy)) };
  }
  // The next run of 3 or more days off in a row that includes a public holiday, with nothing logged on any of them. off(d) -> {off, hol}. [146]
  function longWeekend(today, off, busy, max) {
    let from = today; for (let k = 0; k < 14 && off(from).off && off(holAdd(from, -1)).off; k++) from = holAdd(from, -1);
    for (let d = from, k = 0, skip = 0; k < (max || 400); k++) {
      const run = []; let names = []; while (off(d).off && run.length < 14) { const h = off(d).hol; if (h) names.push(h.name); run.push(d); d = holNext(d); }
      if (run.length >= 3 && names.length && run[run.length - 1] >= today) { if (!run.some(busy)) return { from: run[0], to: run[run.length - 1], n: run.length, name: names.find(x => !/^Replacement/.test(x)) || names[0], skip }; skip++; }
      if (!run.length) d = holNext(d);
    }
    return null;
  }
  // v2.83 Calls kept in another app, as CSV: needs a date column; a note column tells the kind. Names in the notes are read but never kept [142].
  function csvRows(t) {
    const R = []; let r = [], c = '', q = false; t = String(t).replace(/^\uFEFF/, '');
    for (let i = 0; i < t.length; i++) { const x = t[i];
      if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
      else if (x === '"') q = true; else if (x === ',' || x === ';' || x === '\t') { r.push(c); c = ''; } else if (x === '\n') { r.push(c); R.push(r); r = []; c = ''; } else if (x !== '\r') c += x; }
    if (c || r.length) { r.push(c); R.push(r); } return R.filter(z => z.some(y => y.trim()));
  }
  function csvDate(s) {
    s = String(s || '').trim(); let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), y, mo, d;
    if (m) [, y, mo, d] = m; else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s))) [, d, mo, y] = m; else return null; // day first, as written in Malaysia
    const o = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`, t = new Date(o + 'T00:00:00Z'); return +y >= 1980 && !isNaN(t) && t.toISOString().slice(0, 10) === o ? o : null;
  }
  // -> null if there is no date column; rows [{d, t}], t: act, pas or ss (Saturday elective list, BIKPEH); bad: lines without a usable date
  function readCalls(text) {
    const R = csvRows(text); if (!R.length) return null; const h = R[0].map(x => x.trim().toLowerCase()), di = h.findIndex(x => x === 'date' || x === 'tarikh'); if (di < 0) return null;
    let bad = 0; const seen = {}, rows = [];
    R.slice(1).forEach(r => { const d = csvDate(r[di]); if (!d) { bad++; return; } const s = r.filter((_, i) => i !== di).join(' '), t = /bikpeh|saturday (list|surgery)/i.test(s) ? 'ss' : /pass?i[fv]/i.test(s) ? 'pas' : 'act'; if (seen[d + t]) return; seen[d + t] = 1; rows.push({ d, t }); });
    return { rows: rows.sort((a, b) => a.d.localeCompare(b.d)), bad };
  }
  // Only days not logged yet: a day that already has a call, or already has a Saturday list, is left as it is
  function newCalls(rows, L) { const c = new Set((L.calls || []).map(x => x.d)), s = new Set((L.xt || []).filter(x => x.k === 'ss').map(x => x.d)), add = []; rows.forEach(x => { const S = x.t === 'ss' ? s : c; if (!S.has(x.d)) { S.add(x.d); add.push(x); } }); return add; }
  // Legacy (v2.80): lifetime totals from the log, counting only days that have come. Nothing is estimated.
  // Leave is given to the month it was taken in: the days typed when it sits in one month, weekdays when it runs across months.
  function legacy(log, today, off) { // off(date): true for a weekend or holiday; without it, Saturday and Sunday
    const ok = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && d <= today, L = log || {}, U = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)), iso = t => new Date(t).toISOString().slice(0, 10), DAY = 864e5;
    const mo = {}, at = m => mo[m] = mo[m] || { m, calls: 0, we: 0, leave: 0, loc: 0, ss: 0, xh: 0, fpp: 0, notes: 0 };
    const calls = (L.calls || []).filter(x => ok(x.d)).sort((a, b) => a.d.localeCompare(b.d));
    calls.forEach(c => { const o = at(rosterYm(c.d)); o.calls++; if (/e$/.test(String(c.k))) o.we++; });
    let hours = { ss: 0, xh: 0 };
    (L.xt || []).filter(x => ok(x.d) && ['loc', 'ss', 'xh', 'fpp'].includes(x.k)).forEach(x => { at(rosterYm(x.d))[x.k]++; if (x.k in hours) hours[x.k] = r2(hours[x.k] + pos(x.h)); });
    (L.leave || []).filter(x => ok(x.d) && x.ap !== false).forEach(x => {
      const full = /^\d{4}-\d{2}-\d{2}$/.test(String(x.to || '')) && x.to >= x.d ? x.to : x.d, end = full > today ? today : full;
      if (rosterYm(x.d) === rosterYm(full) && end === full) { at(rosterYm(x.d)).leave += pos(x.n); return; }
      for (let t = U(x.d); t <= U(end); t += DAY) if (off ? !off(iso(t)) : new Date(t).getUTCDay() % 6) at(iso(t).slice(0, 7)).leave++;
    });
    const notes = (L.notes || []).filter(x => ok(x.d) && String(x.t || '').trim()).sort((a, b) => b.d.localeCompare(a.d)); notes.forEach(x => at(rosterYm(x.d)).notes++);
    const months = Object.values(mo).sort((a, b) => a.m.localeCompare(b.m)), K = ['calls', 'we', 'leave', 'loc', 'ss', 'xh', 'fpp', 'notes'], years = {};
    months.forEach(o => { const y = o.m.slice(0, 4), Y = years[y] = years[y] || Object.assign({ y, months: [] }, Object.fromEntries(K.map(k => [k, 0]))); Y.months.push(o); K.forEach(k => { Y[k] = r2(Y[k] + o[k]); }); });
    const Ys = Object.values(years).sort((a, b) => b.y.localeCompare(a.y)), tot = Object.fromEntries(K.map(k => [k, r2(Ys.reduce((t, Y) => t + Y[k], 0))]));
    let gap = null; for (let q = 1; q < calls.length; q++) { const n = Math.round((U(calls[q].d) - U(calls[q - 1].d)) / DAY); if (n > 0 && (!gap || n > gap.n)) gap = { n, from: calls[q - 1].d, to: calls[q].d }; }
    const busy = months.reduce((b, o) => o.calls > (b ? b.calls : 0) ? o : b, null);
    return { tot, hours, first: calls.length ? calls[0].d : null, last: calls.length ? calls[calls.length - 1].d : null, busy: busy && { m: busy.m, n: busy.calls }, gap, years: Ys, notes,
      marks: [100, 250, 500, 1000, 1500, 2000, 3000].filter(n => calls.length >= n).map(n => ({ n, d: calls[n - 1].d })) };
  }
  // Annual leave by month of one year: [{ n, plan }] x 12, plan = days that start after today. An entry inside one month keeps its typed days;
  // one that crosses months fills working days in order until its typed days run out. For the Leave picture only; totals come from elsewhere.
  function leaveByMonth(list, yr, today, off) {
    const M = Array.from({ length: 12 }, () => ({ n: 0, plan: 0 })), ok = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
    (list || []).forEach(q => {
      if (!q || q.t !== 'al' || !ok(q.d) || q.d.slice(0, 4) !== String(yr)) return;
      let left = Math.max(0, +q.n || 0); const to = ok(q.to) && q.to >= q.d ? q.to : q.d, k = q.d > today ? 'plan' : 'n';
      if (to.slice(0, 7) === q.d.slice(0, 7)) { M[+q.d.slice(5, 7) - 1][k] += left; return; }
      const t = new Date(q.d + 'T00:00:00Z');
      for (let s = 0; s < 400 && left > 0; s++, t.setUTCDate(t.getUTCDate() + 1)) { const d = t.toISOString().slice(0, 10); if (d > to || d.slice(0, 4) !== String(yr)) break; if (off && off(d)) continue; const u = Math.min(1, left); M[+d.slice(5, 7) - 1][k] += u; left -= u; }
    });
    return M;
  }
  // On-call (ETAP) and a Saturday list or extended-hours clinic can't both be claimed for the same date [151].
  // Counts one side of each such date: the one the doctor picked, or the one worth more. Returns the entries left out of the money, and each date.
  // stOf(i) gives the status in month i. The work itself still counts everywhere else.
  function sameDate(calls, xt, stOf, pick) {
    const X = {}, C = {}, out = new Set(), days = [];
    (xt || []).forEach(q => { if (q && (q.k === 'ss' || q.k === 'xh') && q.d) (X[q.d] = X[q.d] || []).push(q); });
    (calls || []).forEach(c => { if (c && X[c.d]) (C[c.d] = C[c.d] || []).push(c); });
    Object.keys(C).sort().forEach(d => {
      const i = idxOf(d.slice(0, 7)), st = stOf(i), R = etapRates(st, i), ho = st === 'HO';
      const call = ho ? 0 : C[d].reduce((t, c) => t + (R[c.k] || 0), 0), list = X[d].reduce((t, q) => t + clinClaims({ [q.k]: +q.h || 0 }, st), 0);
      const p = (pick || {})[d], keep = p === 'call' || p === 'list' ? p : list > call ? 'list' : 'call';
      (keep === 'list' ? C[d] : X[d]).forEach(z => out.add(z)); days.push({ d, keep, call, list, kinds: X[d].map(q => q.k), noHours: X[d].some(q => !(+q.h > 0)) });
    });
    return { out, days };
  }
  // One career, newest year first: calls, milestones and notes in the year they happened. G is from legacy(). [149]
  // o: calls (dates of logged calls), old (calls before the log, typed as one number), start (first day), today, events [{d, t}] with d 'YYYY-MM' or a full date.
  function story(G, o) {
    const Y = {}, at = y => Y[y] = Y[y] || { y: String(y), calls: 0, items: [], notes: [], log: null }, add = (d, t, k, x) => { if (d && d.slice(0, 7) <= o.today.slice(0, 7) && d <= o.today) at(d.slice(0, 4)).items.push(Object.assign({ d, t, k }, x)); };
    G.years.forEach(q => { const z = at(q.y); z.calls = q.calls; z.log = q; });
    (o.events || []).forEach(e => add(e.d, e.t, 'step'));
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(o.start || ''))) for (let n = 1000; n <= 20000; n += 1000) { const d = nthDay(o.start, n); if (d > o.today) break; add(d, `Day ${n.toLocaleString('en-MY')}`, 'day'); }
    const C = (o.calls || []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= o.today).sort(), old = Math.max(0, Math.round(+o.old || 0));
    [100, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000].forEach(n => { if (n > old && n <= old + C.length) add(C[n - old - 1], `${n.toLocaleString('en-MY')}th call`, 'call', { about: old > 0 }); });
    if (G.busy && G.tot.calls > 1) add(G.busy.m, 'busy', 'busy', { n: G.busy.n }); if (G.gap) add(G.gap.to, 'gap', 'gap', { n: G.gap.n, from: G.gap.from });
    G.notes.forEach(x => at(x.d.slice(0, 4)).notes.push(x));
    const L = Object.values(Y).sort((p, q) => q.y.localeCompare(p.y)); L.forEach(z => z.items.sort((p, q) => q.d.localeCompare(p.d)));
    return L;
  }
  // The date of the nth day of service (day 1 is the first day)
  const nthDay = (start, n) => new Date(Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10) + n - 1)).toISOString().slice(0, 10);
  const rosterKey = (m, place) => m + '|' + String(place || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const rosterAmt = x => pos(x.flat) > 0 ? r2(pos(x.flat)) : pos(x.h) > 0 && pos(x.rate) > 0 ? r2(pos(x.h) * pos(x.rate)) : null;
  // Hours worked in a month ('YYYY-MM') for one kind paid by the hour: Saturday surgery (ss) or extended-hours clinic (xh)
  const rosterHours = (xt, k, m, today) => r2((xt || []).filter(x => x.k === k && rosterYm(x.d) === m && x.d < today).reduce((t, x) => t + pos(x.h), 0));
  const rosterSsHours = (xt, m, today) => rosterHours(xt, 'ss', m, today);
  function rosterLocum(xt, today) {
    const g = {};
    (xt || []).filter(x => x.k === 'loc' && x.d < today).forEach(x => {
      const m = rosterYm(x.d), ck = rosterKey(m, x.place), a = rosterAmt(x), o = g[ck] = g[ck] || { ck, m, place: String(x.place || '').trim(), dates: [], amt: 0, missing: 0 };
      o.dates.push(x.d); if (a === null) o.missing++; else o.amt = r2(o.amt + a);
    });
    return Object.values(g).map(o => { o.dates.sort(); return o; });
  }
  // One claim per month and place from the locum days worked. Changes L.xcl. A claim typed by hand for the same month is never
  // doubled: it is returned as pending until the user says whether it is the same work (L.xck[ck] = 'sep') or links it.
  // 'off' means the user removed the claim. own = the amount was typed by the user, so the calendar no longer changes it.
  function rosterSync(L, today) {
    L.xck = L.xck || {}; L.xcl = L.xcl || [];
    const G = rosterLocum(L.xt, today), pending = []; let changed = false;
    for (const g of G) {
      const c = L.xcl.find(x => x.ck === g.ck), amt = g.missing === g.dates.length ? '' : g.amt;
      if (c) { if (!c.own && c.amt !== amt) { c.amt = amt; changed = true; } continue; }
      if (L.xck[g.ck] === 'off') continue;
      const hand = L.xcl.filter(x => x.k === 'loc' && !x.ck && x.m === g.m);
      if (hand.length && L.xck[g.ck] !== 'sep') { pending.push({ g, hand }); continue; }
      L.xcl.push({ k: 'loc', m: g.m, note: g.place, amt, pay: [], done: false, ck: g.ck }); changed = true;
    }
    const n = L.xcl.length;
    L.xcl = L.xcl.filter(x => !x.ck || x.own || (x.pay || []).length || x.done || G.some(g => g.ck === x.ck));
    return { changed: changed || L.xcl.length !== n, pending };
  }
  // Clashes to warn about before saving: locum or extended hours on a call day or the day after a call; locum, extended hours or Saturday surgery on a leave day.
  // Works in both directions, whichever entry is added last.
  function rosterClash(k, dates, L) {
    const out = [], calls = L.calls || [], leave = L.leave || [], xt = L.xt || [];
    const call = d => calls.some(c => c.d === d), lv = d => leave.some(x => x.d <= d && d <= (x.to || x.d)), has = (kk, d) => xt.some(x => x.k === kk && x.d === d);
    const nxt = (d, n) => { const t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)); return t.toISOString().slice(0, 10); };
    for (const d of [...dates].sort()) {
      if (k === 'loc' || k === 'xh') { if (call(d)) out.push({ d, w: 'oncall' }); if (call(nxt(d, -1))) out.push({ d, w: 'postcall' }); }
      if (k === 'call') { if (has('loc', d)) out.push({ d, w: 'locum' }); if (has('loc', nxt(d, 1))) out.push({ d, w: 'locumnext' }); if (has('xh', d)) out.push({ d, w: 'xh' }); if (has('xh', nxt(d, 1))) out.push({ d, w: 'xhnext' }); }
      if ((k === 'loc' || k === 'ss' || k === 'xh') && lv(d)) out.push({ d, w: 'leave' });
      if (k === 'leave') { if (has('loc', d)) out.push({ d, w: 'locum' }); if (has('ss', d)) out.push({ d, w: 'surgery' }); if (has('xh', d)) out.push({ d, w: 'xh' }); }
    }
    return out;
  }
  function clinClaims(lg, st) {
    if (!lg) return 0;
    return pos(lg.xh) * CLIN.xh + pos(lg.ss) * (st === 'SP' ? CLIN.ssSP : CLIN.ssMO) + pos(lg.air) * CLIN.air;
  }
  // A payslip line that is really locum or FPP (quick add, or named so), so tax can skip it when the claims log or yearly totals cover it [125]
  function exKind(e) {
    if (e && (e.kind === 'loc' || e.kind === 'fpp')) return e.kind;
    const n = String(e && e.name || '').toLowerCase();
    return /\bfpp\b|full paying/.test(n) ? 'fpp' : /private locum|\blocum\b/.test(n) && !/selepas waktu/.test(n) ? 'loc' : '';
  }
  function extrasAt(v, i) { // user payslip lines with dates
    const out = { gaji: 0, sep: 0, kw: 0, rows: [], sepLoc: 0, sepFpp: 0 };
    for (const e of (Array.isArray(v.ex) ? v.ex : [])) {
      const f = idxOf(e.from), t = idxOf(e.to), a = pos(e.amt);
      if (!a || (f !== null && i < f) || (t !== null && i > t)) continue;
      out.rows.push({ name: String(e.name || 'Other'), amt: a, sep: !!e.sep });
      if (e.sep) { out.sep += a; const k = exKind(e); if (k === 'loc') out.sepLoc += a; else if (k === 'fpp') out.sepFpp += a; } else { out.gaji += a; if (e.kwsp) out.kw += a; }
    }
    return out;
  }
  // Postings (v2.35): a posting with a state sets the location allowances for its months, through the same rules as the setup
  // questions (BIW, BIPW, BIPP, BISH area A). Area: rural sets the rural BIPP rate; interior adds Insentif Pedalaman [116].
  function postingAt(v, i) {
    if (!Array.isArray(v.posts) || i === undefined || i === null) return null; let best = null;
    for (const p of v.posts) { const a = idxOf(p.from), b = p.to ? idxOf(p.to) : null; if (!p.state || a === null || a > i || (b !== null && b < i)) continue; if (!best || a >= idxOf(best.from)) best = p; }
    return best;
  }
  function postingView(v, i) {
    const p = postingAt(v, i); if (!p || !STATES[p.state]) return v;
    const o = suggestAllow({ status: v.status, grade: v.grade, workState: p.state, homeRegion: v.homeRegion, quarters: inQuarters(v.house) });
    return Object.assign({}, v, { posts: null, workState: p.state, c_biw: o.c_biw, c_bipw: o.c_bipw, bipwLoc: o.c_bipw ? (v.workState === p.state && v.bipwLoc ? v.bipwLoc : o.bipwLoc) : '',
      c_bipp: o.c_bipp, area: p.area === 'rural' || p.area === 'interior' ? 'r' : 'u', c_ped: p.area === 'interior' ? true : (v.workState === p.state ? v.c_ped : false), bishA: o.bishA || (v.workState === p.state ? v.bishA : v.bishA === 'A' ? '' : v.bishA) });
  }
  // Pension or KWSP is still a choice only for permanent officers appointed before interim contracts began (1 Feb 2024)
  // who are not yet confirmed in service; for everyone else the scheme is final [122].
  // Pay dates [124]. Gaji: JANM SPANM 5/2025 (2026) and 5/2026 (2027). Pencen: JPA Bahagian Pencen (2027);
  // 2026 pencen only December is known (portal banner). Years not listed are not announced: nothing is assumed.
  const PAYDATES = {
    gaji: {
      2026: ['2026-01-22', '2026-02-12', '2026-03-16', '2026-04-20', '2026-05-21', '2026-06-25', '2026-07-23', '2026-08-24', '2026-09-24', '2026-10-22', '2026-11-25', '2026-12-21'],
      2027: ['2027-01-25', '2027-02-25', '2027-03-25', '2027-04-22', '2027-05-12', '2027-06-17', '2027-07-21', '2027-08-25', '2027-09-23', '2027-10-21', '2027-11-25', '2027-12-20']
    },
    pencen: {
      2026: [null, null, null, null, null, null, null, null, null, null, null, '2026-12-18'],
      2027: ['2027-01-21', '2027-02-19', '2027-03-19', '2027-04-20', '2027-05-11', '2027-06-15', '2027-07-20', '2027-08-20', '2027-09-21', '2027-10-19', '2027-11-19', '2027-12-17']
    }
  };
  const dayN = s => { const t = pd(s); return t ? Date.UTC(t.y, t.m - 1, t.d) / 864e5 : null; };
  // All known dates of one kind, in order: [{d, i}] with i the month index the payment is for
  function payList(kind) {
    const T = PAYDATES[kind] || {}, out = [];
    Object.keys(T).sort().forEach(y => T[y].forEach((d, m) => { if (d) out.push({ d, i: +y * 12 + m }); }));
    return out;
  }
  // Next payment on or after today; null when the next one is not announced yet
  function nextPay(kind, today) {
    const t = dayN(today); if (t === null) return null;
    const L = payList(kind), k = L.findIndex(x => dayN(x.d) >= t);
    if (k < 0) return null;
    const x = L[k], prev = L[k - 1];
    const lastKnownYear = Math.max(...Object.keys(PAYDATES[kind]).map(Number));
    return { d: x.d, i: x.i, days: dayN(x.d) - t, gap: prev && prev.i === x.i - 1 ? dayN(x.d) - dayN(prev.d) : null, lastKnownYear };
  }
  // Gaps between consecutive payments within a year (and from last December); long = 35 days or more
  function payGaps(kind, year) {
    const L = payList(kind), out = [];
    for (let k = 1; k < L.length; k++) {
      const a = L[k - 1], b = L[k];
      if (Math.floor(b.i / 12) !== year || b.i !== a.i + 1) continue;
      const n = dayN(b.d) - dayN(a.d); out.push({ from: a.d, to: b.d, days: n, long: n >= 35 });
    }
    return out;
  }
  // MMC CPD cycle containing a date: 1 July to 30 June; it counts for the APC two years after the cycle starts [123]
  function cpdCycle(today) {
    const t = pd(today); if (!t) return null;
    const y0 = t.m >= 7 ? t.y : t.y - 1;
    return { from: `${y0}-07-01`, to: `${y0 + 1}-06-30`, apc: y0 + 2, need: 20 };
  }
  // CPD points logged inside one MMC cycle, and the cycles (by the year they start) with anything logged, plus the current one
  const cpdIn = (list, C) => (list || []).filter(q => q && String(q.d) >= C.from && String(q.d) <= C.to);
  const cpdSum = (list, C) => Math.round(cpdIn(list, C).reduce((t, q) => t + (+q.pts || 0), 0) * 100) / 100;
  function cpdCycles(list, today) {
    const now = cpdCycle(today).apc - 2, S = new Set([now]);
    (list || []).forEach(q => { const c = q && cpdCycle(q.d); if (c && c.apc - 2 < now) S.add(c.apc - 2); });
    return [...S].sort((x, y) => x - y);
  }
  function schemeChoiceOpen(v, today) {
    if ((v.appt || 'tetap') !== 'tetap') return false;
    const a = pd(v.apptPerm) || pd(v.start), c = pd(v.confDate), t = pd(today);
    if (!a || cmpD(a, { y: 2024, m: 2, d: 1 }) >= 0) return false;
    const until = c || { y: a.y + 3, m: a.m, d: Math.min(a.d, 28) }; // no confirmation date: assume the choice is made at about 3 years' service [122]
    return !!t && cmpD(until, t) > 0;
  }
  function doctorAllow(grade, i, v) {
    v = postingView(v, i);
    const st = statusAt(v, i);
    const bip = st === 'SP' ? BIP[grade] : 0;
    const bippw = st === 'SWE' && BIPPW_GRADES.includes(grade) ? BIP[grade] : 0;
    const admF = idxOf(v.admFrom), adm = v.c_adm && (admF === null || i === undefined || i >= admF) ? (v.admQ === 'n' ? ADM_NOQUAL : ADM[grade]) : 0; // admFrom: an admin post from a later month (what-if comparisons)
    const inc = Math.max(bip, bippw, adm);
    const incL = inc === 0 ? '' : (adm === inc && adm > Math.max(bip, bippw)) ? 'Elaun Pentadbiran Hospital' : bip ? '1275 BI Pakar Perubatan' : 'BI Pakar Pra-Warta (BIPPW)';
    const bipp = v.c_bipp && st === 'SP' && BIPP[grade] ? BIPP[grade][v.area === 'r' ? 1 : 0] : 0;
    const biw = biwAmt(grade, v), bipw = bipwAmt(grade, v), ru = ruralAmt(grade, v), reg = biw + bipw + ru.ped + ru.bimltk;
    const kpt = !!(G[grade] && G[grade].kpt); // BIPK and BISH name only the P&P and Pelaksana groups [56]
    const bipk = v.c_bipk && !kpt ? pos(v.bipkAmt) : 0;
    // BIW recipients are not eligible for BISH: Lampiran SR.8.1.2 (A73) para 2(iv) [99]
    const bish = v.c_bish && !kpt && !biw ? BISH[v.bishA || 'A'] * ((v.house === 'qn' || v.house === 'q') ? 0.5 : 1) : 0; // [19]
    const pkd = v.c_pkd && st !== 'SP' ? 250 : 0;
    const hs = st === 'HO' && grade === 'UD9' ? 600 : 0;
    const c = { inc, bipp, bipk, bish, pkd, hs, biw, bipw, ped: ru.ped, bimltk: ru.bimltk };
    const kw = KW_KEYS.reduce((t, k) => t + (v['kw_' + k] ? c[k] : 0), 0);
    return { st, inc, incL, bipp, bipk, bish, pkd, hs, biw, bipw, ped: ru.ped, bimltk: ru.bimltk, reg, other: pkd + hs, kw, sum: inc + bipp + bipk + bish + pkd + hs + reg };
  }
  function etapRates(st, i) { return ETAP[i >= ETAP_CHANGE ? 'now' : 'old'][st === 'SP' ? 'SP' : 'MO']; }
  function onCall(i, v, ageAt) {
    // Logged calls (Your service): ETAP is paid separately, the month after the calls, so pay in month i comes from calls in month i-1,
    // at the rate and status of that month. Months with no log use your usual numbers.
    // Claims you marked as received (Your service) are paid in the month you received them, at the amount received.
    const rc = v.ocRecv || {}; let got = 0;
    for (const m in rc) if (rc[m] && rc[m].pay === i) got += pos(rc[m].amt);
    // Clinical claims logged for the month before (assumed paid the next month, like ETAP).
    const cl = v.clLog && v.clLog[i - 1] ? clinClaims(v.clLog[i - 1], statusAt(v, i - 1)) : 0;
    if (rc[i - 1]) return got + cl;
    return got + cl + onCallBase(i, v, ageAt);
  }
  function onCallBase(i, v, ageAt) {
    const lg = v.ocLog && v.ocLog[i - 1];
    if (lg) {
      const st0 = statusAt(v, i - 1); if (st0 === 'HO') return 0; const R0 = etapRates(st0, i - 1);
      const got = OCK.reduce((t, k) => t + pos(lg[k]) * R0[k], 0);
      // The month still running (v.ocOpen): keep your usual estimate until the logged calls pass it, so one early log doesn't shrink the month.
      // The same for months ahead, where a roster may be only partly entered.
      return v.ocOpen != null && i - 1 >= v.ocOpen ? Math.max(got, ocPlan(i, v, ageAt)) : got;
    }
    return ocPlan(i, v, ageAt);
  }
  function ocPlan(i, v, ageAt) {
    if (!v.c_oc) return 0;
    const st = statusAt(v, i);
    if (st === 'HO') return 0; // ordinary ETAP not projected during housemanship
    if (ageAt && ageAt(i) >= num(v.ocEnd, 60)) return 0;
    const R = etapRates(st, i);
    // Optional schedule of active weekday calls by period (earnings explorer): [{from: monthIndex, aw: n}], latest entry that has started wins.
    let src = v;
    if (Array.isArray(v.ocSched)) { const s = v.ocSched.filter(x => x.from <= i).sort((a, b) => b.from - a.from)[0]; if (s) src = Object.assign({}, v, { oc_aw: s.aw }); }
    return OCK.reduce((t, k) => t + pos(src['oc_' + k]) * R[k], 0);
  }

  // ---------- KWSP Third Schedule, Part A, under 60 [34] ----------
  // Integer arithmetic only. Bands of RM20 to RM5,000 and RM100 to RM20,000 use the band's upper limit;
  // above RM20,000 the exact percentage, rounded up to the next ringgit.
  const ceilDiv = (a, b) => Math.floor((a + b - 1) / b);
  // ordinary: wages without the bonus. Third Schedule Part A: nil up to RM10; when a bonus takes wages of RM5,000 or less above RM5,000,
  // the employer pays 13% of the month's wages, rounded up to the next ringgit [36][98].
  function kwspContrib(w, ordinary) {
    const c = Math.round(num(w) * 100); // cents
    if (c <= 1000) return { ee: 0, er: 0 };
    if (ordinary != null && num(ordinary) <= 5000 && c > 500000) { const n = kwspContrib(w); return { ee: n.ee, er: ceilDiv(c * 13, 10000) }; }
    if (c <= 500000) { const U = ceilDiv(c, 2000) * 20; return { ee: ceilDiv(U * 11, 100), er: ceilDiv(U * 13, 100) }; }
    if (c <= 2000000) { const U = ceilDiv(c, 10000) * 100; return { ee: ceilDiv(U * 11, 100), er: ceilDiv(U * 12, 100) }; }
    return { ee: ceilDiv(c * 11, 10000), er: ceilDiv(c * 12, 10000) };
  }

  // KWSP from age 60, Malaysians, Third Schedule Part E: employee 0%, employer 4%, same wage bands as Part A [133]
  function kwspContrib60(w) {
    const c = Math.round(num(w) * 100); if (c <= 1000) return { ee: 0, er: 0 };
    const U = c <= 500000 ? ceilDiv(c, 2000) * 20 : c <= 2000000 ? ceilDiv(c, 10000) * 100 : 0;
    return { ee: 0, er: U ? ceilDiv(U * 4, 100) : ceilDiv(c * 4, 10000) };
  }

  // ---------- PERKESO, Act 4 first category (contract and temporary government staff; permanent officers exempt) [100] ----------
  // Bands of RM100 ("exceed X, not exceed X+100"); contribution on the band's middle: employee 0.5%, employer 1.75% rounded up to 5 sen.
  // Wage ceiling RM6,000 from 1 Oct 2024. Wages of RM1,000 or less use smaller bands not modelled here: returns null.
  // Bands up to RM300 from PERKESO's schedule as printed; above that, RM100 bands on the band's middle, which reproduce the schedule.
  const SOCSO_LOW = [[30, 0.40, 0.10], [50, 0.70, 0.20], [70, 1.10, 0.30], [100, 1.50, 0.40], [140, 2.10, 0.60], [200, 2.95, 0.85], [300, 4.35, 1.25]];
  function socsoAct4(w) { // w: wages actually paid in the month, overtime (ETAP) included [100][103]
    const x = Math.round(num(w) * 100) / 100; if (x <= 0) return { ee: 0, er: 0 };
    const low = SOCSO_LOW.find(b => x <= b[0]); if (low) return { ee: low[2], er: low[1] };
    const mid = Math.min(Math.ceil(x / 100) * 100, 6000) - 50;
    return { ee: r2(mid * 0.005), er: Math.ceil(Math.round(mid * 1.75) / 5) * 5 / 100, mid };
  }
  // EIS, Act 800 Second Schedule: private-sector employees 18 to 59, employee 0.2% on the band's middle, wage ceiling RM6,000 [131].
  // Same RM100 bands as Act 4. Below RM1,000 a month the schedule's own small bands are not modelled (approximate). Not for government staff.
  function eisAct800(w) {
    const x = Math.round(num(w) * 100) / 100; if (x <= 0) return { ee: 0, er: 0 };
    const mid = Math.min(Math.ceil(x / 100) * 100, 6000) - 50, c = Math.round(mid * 0.2) / 100; return { ee: c, er: c };
  }
  const VOL_CAP = 100000; // [101]
  const socsoApplies = v => (v.appt || 'tetap') !== 'tetap';

  // ---------- Service dates (v2.21): calendar dates, never month indexes or 365.25-day years ----------
  // A date is { y, m (1-12), d }. Durations count completed years, months and days from a to b, b not included,
  // so the first day of service is Day 1 and 1 Mar 2016 to 17 Dec 2026 is 10y 9m 16d.
  // Anniversaries that fall on a day the month does not have (29 Feb, 31st) are taken as the month's last day: assumption [92].
  const dim0 = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  function pd(s) { const x = String(s || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/); if (!x) return null; const y = +x[1], m = +x[2], d = x[3] ? +x[3] : 1; return m >= 1 && m <= 12 && d >= 1 && d <= dim0(y, m) ? { y, m, d } : null; }
  const fd = a => `${a.y}-${String(a.m).padStart(2, '0')}-${String(a.d).padStart(2, '0')}`;
  const dnum = a => Math.floor(Date.UTC(a.y, a.m - 1, a.d) / 864e5);
  const fromNum = n => { const t = new Date(n * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  const addDays = (a, n) => fromNum(dnum(a) + n);
  function addMonths(a, n) { const t = a.y * 12 + (a.m - 1) + n, y = Math.floor(t / 12), m = t - y * 12 + 1; return { y, m, d: Math.min(a.d, dim0(y, m)) }; }
  const cmpD = (a, b) => dnum(a) - dnum(b);
  function monthsDone(a, b) { // completed calendar months from a up to b (b not included)
    if (cmpD(b, a) <= 0) return 0;
    let n = (b.y - a.y) * 12 + (b.m - a.m); if (cmpD(addMonths(a, n), b) > 0) n--; return Math.max(0, n);
  }
  function span(a, b) { // { y, m, d, months, days } from a to b, b not included
    if (!a || !b || cmpD(b, a) <= 0) return { y: 0, m: 0, d: 0, months: 0, days: 0 };
    const months = monthsDone(a, b), d = dnum(b) - dnum(addMonths(a, months));
    return { y: Math.floor(months / 12), m: months % 12, d, months, days: dnum(b) - dnum(a) };
  }
  const spanText = x => [x.y ? x.y + 'y' : '', x.m ? x.m + 'm' : '', x.d || (!x.y && !x.m) ? x.d + 'd' : ''].filter(Boolean).join(' ');
  const dayOfService = (start, today) => { const a = pd(start); return a && cmpD(today, a) >= 0 ? dnum(today) - dnum(a) + 1 : 0; }; // first day = Day 1
  // Contract end (cEnd) is the last day employed. An older month-only value means the contract runs to that month's last day.
  function contractLast(s) { const c = pd(s); if (!c) return null; return String(s).length > 7 ? c : { y: c.y, m: c.m, d: dim0(c.y, c.m) }; }
  // Pensionable service starts from: the HR-confirmed date if entered; else the permanent appointment when it is later than your first day,
  // unless you confirm earlier contract service is recognised (prevRecog 'y'). Never silently counts contract years [93][95].
  function reckStartD(v) {
    const r = pd(v.reckStart); if (r) return r;
    const s = pd(v.start), p = pd(v.apptPerm);
    if (s && p && cmpD(p, s) > 0 && v.prevRecog !== 'y') return p;
    return s;
  }
  // Unpaid leave as dated periods [{ d, to }] (from Your service, approved, not counted for pension). Days inside [from, until) are taken off.
  function unpaidDays(v, from, until) {
    // Periods are merged first, so overlapping or repeated entries are counted once
    const L = (Array.isArray(v.unpaid) ? v.unpaid : []).map(x => { const a = pd(x.d), b = pd(x.to || x.d); return a && b ? [dnum(a), dnum(b) + 1] : null; }).filter(Boolean).sort((p, q) => p[0] - q[0]);
    const M2 = []; for (const x of L) { const t = M2[M2.length - 1]; if (t && x[0] <= t[1]) t[1] = Math.max(t[1], x[1]); else M2.push(x.slice()); }
    let n = 0; for (const [lo0, hi0] of M2) { const lo = Math.max(lo0, dnum(from)), hi = Math.min(hi0, dnum(until)); if (hi > lo) n += hi - lo; }
    return n;
  }
  // Leaving date: the first day no longer in service. Compulsory and optional retirement and resignation are on the birthday
  // at the leaving age (the app's existing rule); a contract runs to its end date (a month alone means the 1st of that month).
  function leaveDate(v) {
    const b = pd(v.dob), ce = pd(v.cEnd);
    if ((v.appt || 'tetap') !== 'tetap' && (v.retType || 'wajib') === 'tamat' && ce) return addDays(contractLast(v.cEnd), 1);
    if (!b) return null; const y = b.y + num(v.retAge, 60); return { y, m: b.m, d: Math.min(b.d, dim0(y, b.m)) };
  }
  // Reckonable months for pension and gratuity: completed months from the pensionable start to the day before leaving
  // (JPA FAQ 21; reg. 2 "genap bulan"), less non-reckonable months [93].
  // Completed reckonable months from the pensionable start to 'until' (default: leaving). Dated unpaid leave inside the period moves the
  // end back by its days, so part months are not thrown away before counting (aggregation method: assumption [96]). Manual months come off as entered.
  function reckMonths(v, until) {
    const s = reckStartD(v), e = until || leaveDate(v); if (!s || !e) return 0;
    const dated = Array.isArray(v.unpaid), off = dated ? unpaidDays(v, s, e) : 0;
    return Math.max(0, monthsDone(s, addDays(e, -off)) - pos(v.nonrec) - (dated ? 0 : pos(v.nonrecLog)));
  }

  // Leaving month: a contract that runs to completion ends on its expiry date, not on a birthday.
  function leaveIdx(v) { const d = leaveDate(v); return d ? d.y * 12 + d.m - 1 : null; } // the month of the first day out: same date as leaveDate
  const leaveDay = v => { const d = leaveDate(v); return d ? d.d : 1; }
  // Pensionable (reckonable) service counts from its own date when HR recognises a later one; unpaid leave logged in Your service is taken off.
  const reckStartIdx = v => { const d = reckStartD(v); return d ? d.y * 12 + d.m - 1 : null; };
  const nonrecAll = v => pos(v.nonrec) + pos(v.nonrecLog);

  // ---------- Contract leave encashment, Ceraian UP.1.1.12 [76] ----------
  // Unused annual leave paid in cash after an eligible contract: up to 8 days or 1/4 of the yearly leave rate, whichever is lower
  // (rounded to the nearest whole day), 75 days across all government contract service. Amount = days / 30 x (final basic + fixed allowances).
  const CL_REASON = { complete: 'yes', govt_end: 'yes', public_appt: 'hr', resign: 'no', misconduct: 'no', performance: 'hr', unknown: 'hr' };
  function contractLeaveCash(o) {
    const M = Math.max(0, Math.floor(num(o.M))), ent = pos(o.ent), unused = pos(o.unused), prior = pos(o.prior);
    const eligible = M < 12 ? 'no' : (CL_REASON[o.reason || 'complete'] || 'hr');
    const cap = Math.min(8, Math.round(ent / 4)), days = eligible === 'no' ? 0 : Math.max(0, Math.min(cap, Math.floor(unused), 75 - prior));
    return { days, cap, eligible, amount: r2(days / 30 * (pos(o.sal) + pos(o.fixed))), short: M < 12 };
  }

  // ---------- Contract gratuity, Ganjaran Tamat Kontrak [70][71] ----------
  // Separate from the pensionable service gratuity (7.5% x months x final basic) and from GCR.
  // KWSP contributor: G = (17.5% - employer KWSP rate) x final basic x completed months - dividends on the employer's contributions.
  // Not contributing (only where the terms allow): G = 17.5% x final basic x completed months. A negative result is not owed back.
  const CG_RATE = 0.175;
  const CG_REASON = { complete: 'yes', govt_end: 'yes', public_appt: 'yes', resign: 'no', misconduct: 'no', performance: 'no', unknown: 'hr' };
  const erRate = w => num(w) > 5000 ? 0.12 : 0.13; // statutory employer rate under KWSP Third Schedule bands [36]
  function contractGratuity(o) {
    const S = pos(o.S), M = Math.max(0, Math.floor(num(o.M))), E = o.E != null && o.E !== '' ? num(o.E) : erRate(S);
    const contributes = o.contributes !== false, F = pos(o.F);
    const eligible = CG_REASON[o.reason || 'complete'] || 'hr';
    const raw = contributes ? (CG_RATE - E) * S * M - F : CG_RATE * S * M;
    return { amount: eligible === 'no' ? 0 : r2(Math.max(0, raw)), raw: r2(raw), eligible, negative: raw < 0, E, M, S, F };
  }
  // Dividends on the employer's share only, when the member has no figure: simple monthly accrual on the running employer total.
  const erDividendEstimate = (er, M, rate) => r2(er * (num(rate) / 100 / 12) * M * (M - 1) / 2);

  // Earlier contracts (history). Each is assessed on its own final basic and months, never the last contract's salary.
  // status: 'est' (estimate), 'conf' (confirmed by HR, amount entered), 'recv' (received, so never counted again).
  function pastContracts(v, div) {
    const rows = (Array.isArray(v.ch) ? v.ch : []).map(c => {
      const a = idxOf(String(c.from || '').slice(0, 7)), b = idxOf(String(c.to || '').slice(0, 7));
      const M = a === null || b === null ? 0 : Math.max(0, b - a), S = pos(c.sal), contrib = c.kwsp !== false && c.kwsp !== 'false';
      const er = contrib ? kwspContrib(S).er : 0, Fin = c.F !== '' && c.F != null && !isNaN(+c.F);
      const g = contractGratuity({ S, M, E: c.E, F: contrib ? (Fin ? pos(c.F) : erDividendEstimate(er, M, div)) : 0, contributes: contrib, reason: c.reason || 'unknown' });
      const status = c.status || 'est', amount = status === 'est' ? g.amount : pos(c.amt);
      return Object.assign(g, { status, amount, Fest: !Fin, from: a, to: b, payOn: idxOf(c.payOn), outstanding: status !== 'recv' && g.eligible !== 'no' ? amount : 0 });
    });
    // Leave cash for each past contract, within the 75-day lifetime limit, in date order
    let used = 0;
    (Array.isArray(v.ch) ? v.ch : []).forEach((c, k) => { const x = rows[k]; const lc = contractLeaveCash({ M: x.M, ent: c.leEnt, unused: c.leDays, prior: used, reason: c.reason || 'unknown', sal: x.S, fixed: c.fixed }); used += lc.days; x.leave = lc; });
    return { rows, outstanding: r2(rows.reduce((t, x) => t + x.outstanding, 0)), received: r2(rows.filter(x => x.status === 'recv').reduce((t, x) => t + x.amount, 0)) };
  }

  // ---------- KKM time-based promotion (laluan kerjaya) [69] ----------
  // Medical officers move UD9 -> UD14 on qualifying service, performance and approval, not on a vacancy.
  // [next grade, months for non-specialists, months once gazetted ('gaz' = gazettement date, if earlier)]
  const ym = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
  const TB = { UD9: ['UD10', 24, 24], UD10: ['UD12', 36, 'gaz'], UD12: ['UD13', 48, 24], UD13: ['UD14', 36, 24] };
  const TB_CUM = { UD9: 0, UD10: 24, UD12: 60, UD13: 108, UD14: 144 }; // standard months from first appointment
  // Projected eligibility dates from the current grade. Stops at UD14: UD15, Gred Khas/Utama and JUSA need a post and are never automatic.
  // A manual date always wins and later steps count from it. An eligibility date already passed is placed next month, never backdated, so no arrears.
  function timeBased(v, cur) {
    const out = []; if (v.autoPromo === false || v.autoPromo === 'false') return out;
    let g = v.grade; if (!TB[g]) return out;
    const start = idxOf(v.start), hoEnd = idxOf(v.hoEnd);
    // Gazetted with no gazettement date: specialist intervals from the current grade, disclosed as an estimate [69].
    const gazNoDate = idxOf(v.gaz) === null && (v.status === 'SP' || v.status === 'CON');
    let from = idxOf(v.gradeFrom), est = false;
    if (from === null) { if (start === null) return out; from = start + TB_CUM[g]; est = TB_CUM[g] > 0; }
    // Exact anchor: a full grade date, or your exact first day for an estimated start. Eligibility on day 2 to 31 of a month
    // is paid from the first full month after it (month-based pay projection: approximation, labelled) [97].
    let fromD = String(v.gradeFrom || '').length > 7 ? pd(v.gradeFrom) : (idxOf(v.gradeFrom) === null && pd(v.start) ? addMonths(pd(v.start), TB_CUM[g]) : null);
    let extra = Math.max(0, Math.round(num(v.nqM, 0))), delay = Math.max(0, Math.round(num(v.tbDelay, 0)));
    while (TB[g]) {
      const [nx, nsM, spM] = TB[g], manual = idxOf(v['p_' + nx]);
      const gaz = gazNoDate ? from : idxOf(v.gaz);
      let at, kind, elig, eligD = null;
      if (manual !== null) { at = manual; kind = 'user'; extra = 0; } // a confirmed date restarts the count; non-qualifying months stay in the grade they were in
      else {
        // First the qualifying period that applies (standard, or accelerated once gazetted), then the exact calendar date [97]
        let base = from + nsM, byDate = true;
        if (gaz !== null) { const sp = spM === 'gaz' ? Math.max(from, gaz) : Math.max(from + spM, gaz); if (sp < base) { base = sp; byDate = sp !== gaz || gaz === from + (spM === 'gaz' ? 0 : spM); } }
        at = base;
        if (byDate && fromD && fromD.d > 1) { eligD = { y: Math.floor(at / 12), m: at % 12 + 1, d: Math.min(fromD.d, dim0(Math.floor(at / 12), at % 12 + 1)) }; at += 1; }
        if (g === 'UD9' && hoEnd !== null) at = Math.max(at, hoEnd);                                                   // extended housemanship
        at += extra; extra = 0;
        elig = at; // original eligibility: fixed by your dates, never by when you open the app
        kind = 'auto'; if (at <= cur) { at = cur + 1; kind = 'due'; }
        if (delay) { at += delay; delay = 0; } // what-if: the next promotion comes later; the ones after follow from it
      }
      if (kind !== 'user' && (!eligD || (elig !== undefined && eligD.y * 12 + eligD.m - 1 !== elig - 1))) eligD = elig !== undefined ? { y: Math.floor(elig / 12), m: elig % 12 + 1, d: 1 } : null;
      out.push({ g: nx, i: at, kind, est: est || (gazNoDate && kind !== 'user'), elig, eligD });
      from = at; g = nx; fromD = null;
    }
    return out;
  }
  // Profile with projected time-based promotions filled in where no date was entered.
  function withPromos(v, cur) {
    const tb = timeBased(v, cur); if (!tb.length) return v;
    const o = Object.assign({}, v); o._tb = {};
    for (const t of tb) { if (t.kind !== 'user') o['p_' + t.g] = ym(t.i); o._tb[t.g] = t; }
    return o;
  }

  // ---------- Salary stepper ----------
  // state: {sal, grade, kup, tpg, incYear, lastInc}
  function stepMonth(state, i, v, promos, ev) {
    const m = monOf(i), y = yearOf(i);
    for (const p of promos) if (p.i === i) {
      if (m <= state.tpg && state.incYear < y) { // [6] reg. 4(3)
        const a = increment(state.grade, state.sal, state.kup);
        state.sal = r2(state.sal + a.add); state.incYear = y; state.lastInc = a.add;
        ev && ev.push({ i, k: 'adv', t: 'Increment brought forward before promotion', a: a.add, s: state.sal, g: state.grade, tpg: state.tpg });
      }
      const ps = promotionSalary(state.sal, state.grade, p.g, state.lastInc);
      const newTpg = quarterStart(m); // [40]
      ev && ev.push({ i, k: 'pro', tb: v._tb && v._tb[p.g] ? v._tb[p.g] : null, auto: !!(v._tb && v._tb[p.g] && v._tb[p.g].kind !== 'user'), jpa: ps.flags.length > 0, t: v._tb && v._tb[p.g] && v._tb[p.g].kind !== 'user' ? `${p.g}, projected eligibility` : `Promotion to ${p.g}`, d: `${state.sal.toFixed(2)} + ${ps.add.toFixed(2)} (higher of ${p.g} KGT or last increment). Next increment 1 ${['Jan', 'Apr', 'Jul', 'Oct'][newTpg / 3]} ${y + 1}.`, a: r2(ps.sal - state.sal), s: ps.sal, g: p.g, flags: ps.flags, tpg: newTpg });
      state.sal = ps.sal; state.grade = p.g; state.kup = 0; state.tpg = newTpg; state.incYear = y;
    }
    if (m === state.tpg && state.incYear < y) {
      const a = increment(state.grade, state.sal, state.kup);
      state.sal = r2(state.sal + a.add); state.incYear = y; state.lastInc = a.add;
      ev && ev.push({ i, k: a.kind, t: a.kind === 'kgm' ? 'KGM increment' : a.kind === 'gap' ? 'Increment to grade maximum' : a.kind === 'kup' ? 'Increment at KUP rate' : 'Annual increment', a: a.add, s: state.sal, g: state.grade, tpg: state.tpg });
    }
  }
  function salaryBefore(sal, grade, kup, fromI, toI, tpg) {
    let s = sal;
    for (let i = toI; i >= fromI; i--) if (monOf(i) === tpg) {
      const g = G[grade];
      if (g.pct && !(kup > 0)) { const t = r2(s / (1 + g.pct)); s = increment(grade, t).add === r2(t * g.pct) ? t : r2(s - g.kgm); continue; }
      const k = kup > 0 ? kup : g.kgt, tryK = r2(s - k);
      s = increment(grade, tryK, kup).add === k ? tryK : r2(s - g.kgm);
    }
    return s;
  }

  // ---------- Validation ----------
  // 'error' blocks all results; 'warn' and 'info' are shown beside results
  function validate(v, cur) {
    v = withPromos(v, cur);
    const w = [], add = (lvl, msg) => w.push({ lvl, msg });
    const g = G[v.grade];
    const LBL = { sal: 'Basic salary', allow: 'Other fixed allowances', epf: 'KWSP balance', vol: 'Voluntary top-up', bipkAmt: 'BIPK', gcr: 'GCR days', gcrEarly: 'Early GCR days', nonrec: 'Non-reckonable months', lastInc: 'Last increment', kup: 'KUP increment' };
    for (const k in LBL) if (num(v[k]) < 0) add('error', `${LBL[k]} cannot be negative.`);
    for (const e of (Array.isArray(v.ex) ? v.ex : [])) if (num(e.amt) < 0) add('error', `${e.name || 'Payslip line'}: amount cannot be negative.`);
    if (!g) { add('error', 'Unknown grade.'); return w; }
    if (!(num(v.sal) > 0)) add('error', 'Enter your basic salary.');
    else if (num(v.sal) < g.min) add('warn', `Salary is below the ${v.grade} minimum of RM${g.min.toLocaleString('en-MY')}. Check your grade.`);
    else if (num(v.sal) > g.max) add('info', `Salary is above the ${v.grade} maximum, possible under KGM or KUP. Increments use the KGM rate.`);
    const dob = idxOf(String(v.dob || '').slice(0, 7)), start = idxOf(String(v.start || '').slice(0, 7));
    if (dob === null) add('error', 'Date of birth is missing.');
    if (start === null) add('error', 'Service start date is missing.');
    if (start !== null && start > cur) add('error', 'Reckonable service start is in the future.');
    if (dob !== null && start !== null && start < dob + 18 * 12) add('error', 'Service start is before age 18.');
    const ra = num(v.retAge), type = v.retType || 'wajib', appt = v.appt || 'tetap';
    if (type === 'wajib' && !WAJIB_AGES.includes(ra)) add('error', `Compulsory retirement age must be ${WAJIB_AGES.join(', ')}. Officers appointed from 2012 retire at 60.`);
    if (ra < 18 || ra > 60) add('error', 'Leaving age must be between 18 and 60.');
    if (type === 'wajib' && start !== null && start >= 2012 * 12 && ra !== 60) add('error', 'Officers appointed from 1 January 2012 retire compulsorily at 60.');
    if (v.status === 'HO' && idxOf(v.hoEnd) === null) add('info', 'Add your housemanship end date so later months use medical officer rules.');
    if (num(v.epfEmas) > 0 && dob !== null && cur < dob + 55 * 12) add('warn', 'Akaun Emas only exists from age 55. Check the balance you entered.');
    const ret = leaveIdx(v);
    if (ret !== null && ret <= cur) add('error', 'That leaving date is in the past. Check date of birth and age.');
    if (num(v.life) <= ra) add('error', 'Plan-to age must be above the leaving age.');
    if (type === 'kesihatan') add('error', 'Medical retirement has special provisions this app does not model.');
    if (appt !== 'tetap' && v.scheme === 'pencen') add('error', 'Contract and interim contract appointments are not pensionable. Choose the KWSP scheme.');
    if (appt === 'tetap' && type === 'tamat') add('error', 'Contract completion applies only to contract appointments.');
    if (appt !== 'tetap' && (type === 'pilihan' || type === 'wajib')) add('error', 'Contract appointments end by contract completion or resignation.');
    if (type === 'pilihan' && start !== null && ret !== null) {
      if (ra < 40) add('error', 'Optional retirement needs age 40 or above.');
      const rs = reckStartIdx(v);
      if (reckMonths(v) < 120) add('error', 'Optional retirement needs at least 10 years of reckonable service, after unpaid leave.');
    }
    if (appt !== 'tetap' && type === 'tamat' && idxOf(v.cEnd) === null) add('info', 'Add your contract end date. Until then the leaving age is used.');
    { const s0 = pd(v.start), p0 = pd(v.apptPerm); if ((v.appt || 'tetap') === 'tetap' && v.scheme === 'pencen' && !pd(v.reckStart) && s0 && p0 && cmpD(p0, s0) > 0 && !v.prevRecog) add('warn', 'Is your earlier contract service recognised for pension? Until you confirm, pension counts from your permanent appointment, not your first day.'); }
    if ((v.status === 'SP' || v.status === 'CON') && idxOf(v.gaz) === null && TB[v.grade]) add('info', 'You are gazetted but have no gazettement date, so promotions are estimated on the faster specialist pathway from your current grade. Add the date to confirm.');
    if (v._tb) Object.values(v._tb).filter(t => t.kind === 'due').forEach(t => add('info', `${t.g}: eligible since ${MONS[monOf(t.elig)]} ${yearOf(t.elig)}, awaiting approval. Pay is projected from next month. Enter the date once it is approved.`));
    if ((v.epf === '' || v.epf == null) && v.scheme === 'kwsp') add('info', 'KWSP balance not entered, so projections start from RM0. Add it from your KWSP app.');
    let last = null, lastG = v.grade;
    for (const gg of ORDER.slice(ORDER.indexOf(v.grade) + 1)) {
      const i = idxOf(v['p_' + gg]); if (i === null) continue;
      if (ret !== null && i >= ret && !(v._tb && v._tb[gg] && v._tb[gg].kind !== 'user')) add('warn', `Promotion to ${gg} is after leaving and is ignored.`);
      if (last !== null && i <= last) add('error', `Promotion to ${gg} must come after the promotion to ${lastG}.`);
      last = i; lastG = gg;
      if (gg === 'UD15' && statusAt(v, i) !== 'SP') add('error', 'UD15 needs gazettement as a specialist on or before the promotion date. Set status and gazettement date.');
    }
    { const kp = ORDER.filter(g => G[g].kpt && idxOf(v['p_' + g]) !== null);
      if (kp.length) add('info', 'Gred Khas or Utama promotions need a vacant post and approval. Promotion pay into these grades uses 9% of the new grade minimum (KKM example for UD14 to Gred Utama C); between senior grades this is an assumption.');
      if (kp.some(g => G[g].utama) && kp.some(g => !G[g].utama)) add('warn', 'Both Gred Khas and Gred Utama promotions are entered. They are separate pathways; check the order.'); }
    if (v.consRoute === 'mdac') { const el = consEligibleFrom(v), cd = idxOf(v.consDate); if (el !== null && cd !== null && cd < el) add('warn', 'Consultant recognition through MDAC is for specialists gazetted more than 10 years. Check the recognition date.'); }
    if ((v.status === 'SP' || v.status === 'CON') && idxOf(v.gaz) === null) add('info', 'Gazetted specialist with no gazettement date: treated as gazetted throughout.');
    if (v.c_bipp && idxOf(v.gaz) === null && v.status !== 'SP' && v.status !== 'CON') add('warn', 'BIPP is only for gazetted specialists.');
    if (v.c_bipp && G[v.grade] && G[v.grade].utama) add('info', 'The BIPP schedule lists Gred Khas, not Gred Utama, so no BIPP is counted for Utama grades.');
    if (v.c_biw && v.c_bish) add('warn', 'BIW and BISH are both ticked. Check your payslip: BIW is usually paid instead of BISH (not confirmed in the JPA text read), so untick the one you do not get.');
    if (v.c_bipw && inQuarters(v.house)) add('info', 'BIPW is not paid while you live in government or spouse\'s quarters; ITP is counted instead.');
    if (v.c_bipw && !inQuarters(v.house) && !(+v.bipwAmt > 0)) { const row = BIPW[v.bipwLoc], col = BIPW_COL[v.grade]; if (!row) add('warn', 'Choose your BIPW locality, or enter the amount from your payslip.'); else if (col !== undefined && row[1].length === 5 && col < 4) add('warn', 'The BIPW amount for your grade in this locality was not captured. Enter it from your payslip.'); }
    if (v.c_ped && BIMLTK[v.bimltk]) add('info', 'BIMLTK recipients cannot also get Insentif Pedalaman, so only BIMLTK is counted.');
    if (v.c_ped && G[v.grade] && G[v.grade].kpt && !(+v.pedAmt > 0)) add('warn', 'Insentif Pedalaman for Utama or Khas grades is not in the schedule read. Enter the amount from your payslip.');
    const early = num(v.gcrEarly);
    if (early > GCR_EARLY_MAX) add('error', `Early GCR encashment is limited to ${GCR_EARLY_MAX} days, once.`);
    if (num(v.gcr) + early > GCR_MAX) add('info', `GCR is limited to ${GCR_MAX} days in total including early encashment. The excess is not paid.`);
    if (v.c_oc) {
      const nights = OCK.reduce((t, k) => t + pos(v['oc_' + k]), 0), act = num(v.oc_aw) + num(v.oc_ae);
      if (nights > 31) add('error', `${nights} on-call nights in a month is impossible.`);
      else if (act > 15) add('warn', `${act} active calls a month is unusually high.`);
      if (v.status === 'HO') add('info', 'On-call is not projected during housemanship.');
    }
    return w;
  }

  // ---------- Projection ----------
  function project(v, scheme, div, cur) {
    v = withPromos(v, cur);
    const r = num(div) / 100, inf = num(v.inf) / 100;
    const dob = idxOf(String(v.dob).slice(0, 7)), ret = leaveIdx(v), ra = (ret - dob) / 12;
    const dobDay = leaveDay(v); // day of the first day out: birthday on retirement, the day after the last contract day
    const ageAt = i => (i - dob) / 12, i55 = dob + 55 * 12, i60 = dob + 60 * 12;
    const type = v.retType || 'wajib', appt = v.appt || 'tetap';
    const all = ORDER.map(g => ({ g, i: idxOf(v['p_' + g]) }))
      .filter(p => p.i !== null && ORDER.indexOf(p.g) > ORDER.indexOf(v.grade) && p.i < ret)
      .sort((a, b) => a.i - b.i);
    const past = all.filter(p => p.i <= cur), future = all.filter(p => p.i > cur);
    const kup = pos(v.kup), tpg0 = num(v.tpg, 0);
    const lastInc0 = pos(v.lastInc) || kup || kgtOf(v.grade, pos(v.sal));
    const ev = [];
    // First TPG after appointment is in the following year (Second Schedule, reg. 27 [67]): no increment in the appointment year.
    const startI = idxOf(String(v.start || '').slice(0, 7));
    let st = { sal: pos(v.sal), grade: v.grade, kup, tpg: tpg0, incYear: Math.max(monOf(cur) >= tpg0 ? yearOf(cur) : yearOf(cur) - 1, startI !== null ? yearOf(startI) : -1e9), lastInc: lastInc0 };

    // Backdated, pending promotions: both paths rebuilt month by month
    let arrears = 0, arrFrom = null, arrEe = 0, arrEr = 0;
    if (past.length) {
      arrFrom = past[0].i;
      const s0 = salaryBefore(st.sal, st.grade, kup, arrFrom, cur, tpg0);
      const iy = monOf(arrFrom) > tpg0 ? yearOf(arrFrom) : yearOf(arrFrom) - 1;
      const mk = () => ({ sal: s0, grade: v.grade, kup, tpg: tpg0, incYear: iy, lastInc: lastInc0 });
      const oldS = mk(), newS = mk(), bev = [];
      const gross = (s, i) => s.sal + fixedAllow(s.grade, v, i).sum + doctorAllow(s.grade, i, v).sum;
      for (let i = arrFrom; i <= cur; i++) {
        stepMonth(oldS, i, v, [], null); stepMonth(newS, i, v, past, bev);
        arrears += gross(newS, i) - gross(oldS, i);
        if (scheme === 'kwsp') { // arrears are KWSP wages of the months they belong to: the difference in each month's contribution [101]
          const kw = s => s.sal + kwFixed(fixedAllow(s.grade, v, i)) + doctorAllow(s.grade, i, v).kw, a = kwspContrib(kw(newS)), b = kwspContrib(kw(oldS));
          arrEe += a.ee - b.ee; arrEr += a.er - b.er;
        }
      }
      bev.forEach(e => { if (e.k === 'pro') { e.t += ', backdated'; e.d = 'Pending. ' + e.d; } ev.push(e); });
      st = newS;
    }
    // When the arrears are paid: your date (v.arrPay); a month already passed means they were paid and are not projected again.
    const arrDate = idxOf(v.arrPay);
    if (arrears > 0 && arrDate !== null && arrDate <= cur) { arrears = 0; arrEe = 0; arrEr = 0; }
    const arrAt = arrDate !== null && arrDate > cur ? arrDate : cur + 1;
    const startSal = st.sal;

    // KWSP buckets [36]: pre = savings that become Akaun 55; emas = contributions from age 55, locked to 60
    const pts = [{ i: cur, s: st.sal }], ledger = [];
    let pre = pos(v.epf), emas = pos(v.epfEmas), accP = 0, accE = 0;
    // Akaun Fleksibel [68]: only what the member enters is counted (never assumed from the total); 10% of new contributions before 55 go to it.
    const flexOn = v.epfFlex !== '' && v.epfFlex != null && !isNaN(+v.epfFlex);
    let flex = flexOn ? Math.min(pos(v.epfFlex), pre) : 0, accF = 0;
    let earn = 0, take = 0, ocSum = 0, emp = 0, er = 0, volSum = 0, socso = 0; const volYr = {};
    const monthRow = (i, frac, evs, basicOverride) => {
      const fx = fixedAllow(st.grade, v, i), dc = doctorAllow(st.grade, i, v), ex = extrasAt(v, i);
      const etap = onCall(i, v, ageAt), oc = etap + ex.sep * frac; // ETAP is exempt from income tax for Malaysian citizens in the public service [118]; on-call paid this month is for last month's duties: never cut by days worked this month
      const basic = basicOverride !== undefined ? basicOverride : st.sal * frac, fixedSum = fx.sum * frac, docSum = dc.sum * frac, exG = ex.gaji * frac;
      const gross = basic + fixedSum + docSum + exG;
      const wage = basic + kwFixed(fx) * frac + (dc.kw + ex.kw) * frac, taxable = gross - taxExempt(fx, dc) * frac;
      let c = scheme === 'kwsp' ? kwspContrib(wage) : { ee: 0, er: 0 };
      if (i === arrAt && (arrEe || arrEr)) c = { ee: c.ee + arrEe, er: c.er + arrEr }; // arrears KWSP, paid with the arrears
      const so = socsoApplies(v) && ageAt(i) < 60 ? socsoAct4(gross + oc) : { ee: 0, er: 0 }; // on the wages actually paid this month
      const soEe = so.ee;
      const yv = yearOf(i), used = volYr[yv] != null ? volYr[yv] : (yv === yearOf(cur) ? pos(v.volYtd) : 0);
      const vol = Math.max(0, Math.min(pos(v.vol), VOL_CAP - used)); volYr[yv] = used + vol; // up to RM100,000 a calendar year, counting what you already paid this year [101]
      if (i >= i55) emas += c.ee + c.er + vol; else { pre += c.ee + c.er + vol; if (flexOn) flex += 0.1 * (c.ee + c.er + vol); }
      if (flexOn) accF += flex * r / 12;
      accP += pre * r / 12; accE += emas * r / 12; // simplified dividend: monthly accrual, credited each December
      let divC = 0;
      if (monOf(i) === 11) { divC = accP + accE; pre += accP; emas += accE; accP = accE = 0; flex += accF; accF = 0; }
      earn += gross; take += gross - c.ee - soEe - vol; ocSum += oc; emp += c.ee; er += c.er; volSum += vol; socso += soEe;
      ledger.push({
        i, grade: st.grade, status: dc.st, tpg: st.tpg, basic: r2(basic),
        inc: r2(evs.filter(e => ['kgt', 'kgm', 'gap', 'kup', 'adv', 'fin'].includes(e.k)).reduce((t, e) => t + e.a, 0)),
        promo: r2(evs.filter(e => e.k === 'pro').reduce((t, e) => t + e.a, 0)),
        itp: r2(fx.itp * frac), itk: r2(fx.itk * frac), itka: r2(fx.itka * frac), itju: r2(fx.itju * frac), otherFixed: r2(fx.other * frac),
        bip: r2(dc.inc * frac), bipk: r2(dc.bipk * frac), bish: r2(dc.bish * frac), bipp: r2(dc.bipp * frac), reg: r2(dc.reg * frac), pkdHs: r2(dc.other * frac),
        extras: r2(exG), gross: r2(gross), taxable: r2(taxable), oncall: r2(oc), ocEx: r2(etap), sepLoc: r2(ex.sepLoc * frac), sepFpp: r2(ex.sepFpp * frac), wage: r2(wage), ee: c.ee, er: c.er, socso: soEe, vol, div: r2(divC), bal: r2(pre + emas + accP + accE)
      });
    };
    for (let i = cur + 1; i < ret; i++) {
      const before = ev.length;
      if (num(v.rev) > 0 && monOf(i) === 0 && (yearOf(i) - yearOf(cur)) % Math.max(1, num(v.revN, 8)) === 0) {
        st.sal = r2(st.sal * (1 + num(v.rev) / 100));
        ev.push({ i, k: 'rev', t: `Assumed pay revision +${num(v.rev)}%`, a: 0, s: st.sal, g: st.grade });
      }
      stepMonth(st, i, v, future, ev);
      const evs = ev.slice(before);
      for (const e of evs) pts.push({ i, s: e.s, p: e.k === 'pro' ? e.g : undefined });
      monthRow(i, 1, evs);
    }
    // Retirement month [11][41]: increment brought forward for the day before compulsory retirement;
    // pay in that month prorated to the days served before the birthday.
    const finEv = [], oldSal = st.sal;
    if (type === 'wajib' && st.incYear < yearOf(ret) && (monOf(ret) < st.tpg || (monOf(ret) === st.tpg && dobDay > 1))) {
      const a = increment(st.grade, st.sal, st.kup); st.sal = r2(st.sal + a.add); st.incYear = yearOf(ret); st.lastInc = a.add;
      const e = { i: ret, k: 'fin', t: 'Final increment, day before compulsory retirement', a: a.add, s: st.sal, g: st.grade, tpg: st.tpg };
      ev.push(e); finEv.push(e);
    }
    // Days served in the leaving month = first day out - 1 (a contract ending 30 June has none in July, so June is paid in full).
    const served = dobDay - 1, dim = daysIn(ret), frac = served / dim;
    if (served > 0) monthRow(ret, frac, finEv, finEv.length ? r2((oldSal * (served - 1) + st.sal) / dim) : undefined);
    pre += accP; emas += accE; accP = accE = 0; flex += accF; accF = 0;
    pts.push({ i: ret, s: st.sal });
    // ---- After leaving (v2.27): employment ends, money still arrives. Rows marked 'after' carry no salary. ----
    const lastWorked = served > 0 ? ret : ret - 1, fracL = served > 0 ? frac : 1, empRows = ledger.length;
    const tail = i => { let x = ledger.find(y => y.i === i); if (!x) { x = { i, grade: st.grade, status: 'left', tpg: st.tpg, basic: 0, inc: 0, promo: 0, itp: 0, itk: 0, itka: 0, itju: 0, otherFixed: 0, bip: 0, bipk: 0, bish: 0, bipp: 0, reg: 0, pkdHs: 0, extras: 0, gross: 0, oncall: 0, wage: 0, ee: 0, er: 0, socso: 0, vol: 0, div: 0, bal: r2(pre + emas), after: true }; ledger.push(x); ledger.sort((p, q) => p.i - q.i); } return x; };
    if (lastWorked >= cur + 1 || (lastWorked === cur && empRows)) { // ETAP for duties in the last month worked, paid the month after: logged calls in full, planned calls for the days served
      const lg = v.ocLog && v.ocLog[lastWorked], ocT = r2(onCall(lastWorked + 1, v, ageAt) * (lg ? 1 : fracL));
      if (ocT > 0) { const x = tail(lastWorked + 1); x.oncall = r2(x.oncall + ocT); x.ocEx = r2((x.ocEx || 0) + ocT); ocSum += ocT; }
    }
    let arrRowI = null;
    if (arrears > 0 && ledger.length) { // paid in the month you enter (also after leaving), or assumed in the first projected month; taxable; KWSP goes with it
      const L0 = arrAt > lastWorked ? tail(arrAt) : (ledger.find(x => x.i === arrAt) || ledger[0]); L0.arrears = r2(arrears); L0.arrAssumed = arrDate === null; arrRowI = L0.i;
      if (arrEe || arrEr) {
        L0.arrEe = arrEe; L0.arrEr = arrEr;
        if (L0.after) { L0.ee += arrEe; L0.er += arrEr; emp += arrEe; er += arrEr; take -= arrEe; if (L0.i >= i55) emas += arrEe + arrEr; else pre += arrEe + arrEr; L0.bal = r2(pre + emas); } // otherwise already inside that month's ee and er
      }
    }
    const lastEmp = ledger.filter(x => !x.after).pop();

    // ---- Benefits ----
    const start = idxOf(String(v.start).slice(0, 7));
    const months = reckMonths(v); // completed months, pensionable start to the day before leaving, less non-reckonable months [93]
    const fin = st.sal, fx = fixedAllow(st.grade, v, ret);
    const notes = [];
    let pension = 0, grat = 0, pensionOk = false, minApplied = false;
    if (scheme === 'pencen') {
      if (appt !== 'tetap') notes.push('Contract appointments have no pension.');
      else if (type === 'letak') notes.push('Resignation: no pension or gratuity.');
      else if (months < 120) notes.push(`Only ${months} reckonable months. Benefits for under 10 years of service are not modelled. Ask JPA.`);
      else {
        pensionOk = true;
        pension = r2(fin * Math.min(months, 360) / 600);
        grat = r2(0.075 * months * fin);
        const mp = MIN_PENSION.filter(x => x.from <= ret).pop();
        if (months >= MIN_PENSION_MONTHS && pension < mp.amt) { pension = mp.amt; minApplied = true; notes.push(`Minimum pension of RM${mp.amt.toLocaleString('en-MY')} applies.`); }
      }
      notes.push('Survivor pension is not modelled.');
    }
    if (type === 'pilihan') notes.push('Optional retirement needs approval from your appointing authority. Resigning is not the same and loses pension, gratuity and GCR.');
    if (ev.some(e => e.jpa)) notes.push('A promotion salary here is above a grade maximum. JPA determines that salary; the figure shown is only a placeholder estimate.');
    let gcrDays = 0;
    if (appt !== 'tetap') notes.push('GCR for contract officers depends on the contract terms: requires HR confirmation, not included.');
    else if (type === 'letak') notes.push('GCR is not paid on resignation.');
    else gcrDays = Math.max(0, Math.min(Math.max(pos(v.gcr), pos(v.gcrBank)), GCR_MAX - Math.min(GCR_EARLY_MAX, pos(v.gcrEarly)))); // gcrBank: days banked, from Your service
    const gcr = r2(gcrDays / 30 * (fin + fx.sum));
    // Current contract: one-off gratuity at the end, never at a later retirement and never monthly.
    let cg = null;
    if (appt !== 'tetap') {
      const cSD = pd(v.cStart) || pd(v.start), LD = leaveDate(v), M = cSD && LD ? Math.max(0, monthsDone(cSD, LD) - pos(v.cNq)) : 0; // completed months by date
      const reason = type === 'tamat' ? 'complete' : (v.cReason || 'resign');
      const wageF = fin + kwFixed(fx) + doctorAllow(st.grade, ret, v).kw, E = erRate(wageF), contrib = scheme === 'kwsp'; // the employer rate follows the full KWSP wage [73]
      const er = contrib ? kwspContrib(wageF).er : 0, Fin = v.cF !== '' && v.cF != null && !isNaN(+v.cF);
      const F = contrib ? (Fin ? pos(v.cF) : erDividendEstimate(er, M, div)) : 0;
      cg = Object.assign(contractGratuity({ S: fin, M, E, F, contributes: contrib, reason }), { Fest: !Fin, i: ret, reason });
      const prior = (Array.isArray(v.ch) ? v.ch : []).reduce((t, c) => t + pos(c.leDays), 0);
      cg.leave = contractLeaveCash({ M, ent: v.cLeaveEnt, unused: v.cLeaveUn, prior, reason, sal: fin, fixed: fx.sum });
    }
    const cgAmt = cg ? cg.amount : 0, lcAmt = cg ? cg.leave.amount : 0;
    // Payment for unused annual leave is a KWSP wage [101]: the extra contribution on the last month's wages is paid and credited
    // before balances, access and present values are worked out.
    if (lcAmt > 0 && scheme === 'kwsp' && lastEmp) {
      const Lz = lastEmp, a = kwspContrib(Lz.wage + lcAmt), b0 = kwspContrib(Lz.wage), dE = a.ee - b0.ee, dR = a.er - b0.er;
      Lz.lencEe = dE; Lz.lencEr = dR; Lz.ee += dE; Lz.er += dR; emp += dE; er += dR; take -= dE;
      if (Lz.i >= i55) emas += dE + dR; else { pre += dE + dR; if (flexOn) flex += 0.1 * (dE + dR); }
      Lz.bal = r2(Lz.bal + dE + dR);
    }
    const payFrom = type === 'pilihan' ? Math.max(55, ra) : ra;

    // ---- KWSP accessibility [36] ----
    const growTo = (b, from, to) => b * Math.pow(1 + r, Math.max(0, to - from) / 12);
    const bal = pre + emas;
    let accessNow, accessNote;
    if (ra >= 60) { accessNow = bal; accessNote = 'All KWSP savings available at retirement.'; }
    else if (ra >= 55) { accessNow = pre; accessNote = `Akaun 55 available on leaving. Akaun Emas of about RM${Math.round(emas).toLocaleString('en-MY')}, from contributions after 55, is locked until 60.`; }
    else if (flexOn) { accessNow = r2(flex); accessNote = `Akaun Fleksibel of about RM${Math.round(flex).toLocaleString('en-MY')} can be withdrawn; Persaraan and Sejahtera stay locked until 55 (Sejahtera allows limited withdrawals). About RM${Math.round(growTo(bal - flex, ret, i55)).toLocaleString('en-MY')} by 55 at this dividend.`; }
    else { accessNow = 0; accessNote = `KWSP is locked until 55, apart from Akaun Fleksibel withdrawals: enter your Fleksibel balance to include them. About RM${Math.round(growTo(bal, ret, i55)).toLocaleString('en-MY')} by 55 at this dividend.`; }
    if (ra < 60 && bal > 0) notes.push(accessNote);
    const at60 = growTo(bal, ret, Math.max(ret, i60));

    // ---- Present values in today's money, each cash flow from its own date ----
    const pv = i => Math.pow(1 + inf, -(i - cur) / 12);
    let paid = 0, paidPV = 0, pm = pension;
    const p0 = dob + payFrom * 12, pEnd = dob + num(v.life, 80) * 12;
    for (let i = p0; i < pEnd; i++) {
      if (i > p0 && monOf(i) === monOf(p0)) pm *= 1 + num(v.pg) / 100;
      paid += pm; paidPV += pm * pv(i);
    }
    // KWSP counted in today's money from when it can be withdrawn, not from the leaving date.
    const fx0 = flexOn ? Math.min(flex, pre) : 0; // Akaun Fleksibel can be taken on leaving; the rest waits for 55 and 60
    const kwspPV = ra >= 60 ? bal * pv(ret) : ra >= 55 ? pre * pv(ret) + growTo(emas, ret, i60) * pv(i60) : fx0 * pv(ret) + growTo(pre - fx0, ret, i55) * pv(i55) + growTo(emas, ret, i60) * pv(i60);
    const lumpNom = grat + gcr + bal + cgAmt + lcAmt, lumpPV = (grat + gcr + cgAmt + lcAmt) * pv(ret) + kwspPV;
    // Contract gratuity from public funds is tax-exempt (Sch. 6 para 25B) [77]; contract leave encashment is treated as taxable (assumption [78]).
    if (lastEmp) { const Lz = lastEmp; if (cgAmt > 0) Lz.lump = cgAmt; if (lcAmt > 0) Lz.lenc = lcAmt; }
    // Gratuity confirmed by HR for an earlier contract but not yet paid: one exempt payment in the month it is due.
    let chDue = 0;
    let chPV = 0; // and counted in the lifetime comparison at its own date
    if (Array.isArray(v.ch) && v.ch.length) pastContracts(v, div).rows.forEach(x => { if (x.status === 'conf' && x.amount > 0 && x.payOn !== null && x.payOn > cur) { const row = x.payOn > lastWorked ? tail(x.payOn) : ledger.find(y => y.i === x.payOn); if (row) { row.lump = r2((row.lump || 0) + x.amount); chDue += x.amount; chPV += x.amount * pv(x.payOn); } } });
    const earnPV = ledger.reduce((t, x) => t + (x.gross + x.oncall - x.ee - (x.socso || 0) - x.vol) * pv(x.i), 0); // take-home before tax, incl. separate pay
    // Backdated promotion arrears: paid once (assumed first projected month), counted in earnings as they are in tax.
    const arrPV = arrears > 0 && arrRowI !== null ? arrears * pv(arrRowI) : 0; // at the month the arrears are paid
    const dStart = Math.max(ret, i60), n = Math.max(1, pEnd - dStart), mr = r / 12;
    const draw = mr > 0 ? at60 * mr / (1 - Math.pow(1 + mr, -n)) : at60 / n;

    return {
      cur, ret, dob, months, fin, grade: st.grade, tpg: st.tpg, startSal, arrears: r2(arrears), arrFrom,
      pension, grat, gcr, gcrDays, cg, chDue: r2(chDue), pensionOk, minApplied, payFrom, bal, pre, emas, accessNow, accessNote, at60, emp, er, volSum,
      earn: earn + r2(arrears), take: take + r2(arrears), socso: r2(socso), ocSum, totalIncome: earn + r2(arrears) + ocSum, earnPV: earnPV + arrPV, paid, paidPV, lumpNom: lumpNom + chDue, lumpPV: lumpPV + chPV, draw, drawFrom: Math.max(ra, 60), finAllow: fx.sum, ev, pts, ledger, notes,
      pensionPV: pension * pv(p0), finDoc: doctorAllow(st.grade, ret - 1, v), finOc: onCall(ret - 1, v, ageAt)
    };
  }

  // ---------- Setup suggestions (v2.20) ----------
  // From where you work and where you are from, which allowances are likely on your payslip. Suggestions only: you confirm each one.
  // Regions follow BIW: Semenanjung, Sabah, Sarawak, Labuan (Labuan as its own region is an assumption) [82].
  const STATES = { KUL: ['WP Kuala Lumpur', 'sem'], PJY: ['WP Putrajaya', 'sem'], LBN: ['WP Labuan', 'lbn'], SGR: ['Selangor', 'sem'], JHR: ['Johor', 'sem'], PNG: ['Pulau Pinang', 'sem'], PRK: ['Perak', 'sem'],
    NSN: ['Negeri Sembilan', 'sem'], MLK: ['Melaka', 'sem'], KDH: ['Kedah', 'sem'], PLS: ['Perlis', 'sem'], PHG: ['Pahang', 'sem'], TRG: ['Terengganu', 'sem'], KTN: ['Kelantan', 'sem'], SBH: ['Sabah', 'sbh'], SWK: ['Sarawak', 'swk'] };
  const BIPW_ST = { KL: ['KUL', 'PJY', 'SGR'], PNG: ['PNG'], SEL: ['SGR'], SPR: ['PNG'], JB: ['JHR'], JHR: ['JHR'], IPH: ['PRK'], PRK: ['PRK'], SRB: ['NSN'], NS: ['NSN'], MLK: ['MLK'], MLO: ['MLK'],
    LGK: ['KDH'], AST: ['KDH'], KDH: ['KDH'], KGR: ['PLS'], PLS: ['PLS'], KTN: ['PHG'], PHG: ['PHG'], KT: ['TRG'], TRG: ['TRG'], KB: ['KTN'], KTN2: ['KTN'], KK: ['SBH', 'LBN'], SDK: ['SBH'], SBH: ['SBH'], KCH: ['SWK'], SWK: ['SWK'] };
  const bipwLocsFor = st => Object.keys(BIPW_ST).filter(k => BIPW_ST[k].includes(st));
  function suggestAllow(a) { // a: { status, grade, workState, homeRegion, quarters }
    const g = G[a.grade], kpt = !!(g && g.kpt), work = STATES[a.workState] ? STATES[a.workState][1] : null, home = a.homeRegion || work;
    const east = r => r === 'sbh' || r === 'swk' || r === 'lbn', moved = !!(work && home && work !== home);
    const o = { c_bipk: !kpt, bipkAmt: 750, c_bish: !kpt, c_hs: a.status === 'HO' && a.grade === 'UD9', c_pkd: false, c_adm: false,
      c_bipp: (a.status === 'SP' || a.status === 'CON') && east(work) && !!BIPP[a.grade], c_biw: moved || (east(home) && work === home),
      c_bipw: moved && !a.quarters, bipwLoc: '', c_ped: false, bimltk: '' };
    if (o.c_bipw) o.bipwLoc = bipwLocsFor(a.workState)[0] || '';
    o.bishA = ['KUL', 'PJY', 'PNG'].includes(a.workState) ? 'A' : '';
    return o;
  }

  // ---------- Historical salary reconstruction (v2.28) ----------
  // Rebuilds basic salary month by month from the first appointment, with the salary rules in force at each date:
  //   SSM (to 30 Nov 2024): JGMM minimum, maximum and KGT for UD41 to UD56 [105]
  //   SSPA from 1 Dec 2024: phase 1 = salary on 30 Nov 2024 + 8% (or RM240 when RM3,000 or less); moved to the new minimum if below it;
  //   KGT 2025; phase 2 on 1 Jan 2026 = salary on 31 Dec 2025 + 7% [106]; then the SSPA JGMM (G) [1]
  //   increments on the TPG, first one the year after appointment [67]; promotion = salary + higher of new-grade KGT or last increment [7],
  //   increment brought forward when promoted on or before the TPG [6]; TPG after promotion by quarter [40].
  // Confirmed salaries (anchors) replace the estimate from their month on. Nothing here is tuned to a payslip.
  const SSM_JGMM = { UD9: [2947, 9656, 225], UD10: [3611, 10560, 250], UD12: [5211, 11769, 270], UD13: [5860, 12449, 290], UD14: [6182, 13256, 320], UD15: [6504, 14063, 400] };
  const SSM_CODE = { UD9: 'UD41', UD10: 'UD44', UD12: 'UD48', UD13: 'UD52', UD14: 'UD54', UD15: 'UD56' };
  const SSPA_P1 = 2024 * 12 + 11, SSPA_P2 = 2026 * 12;
  const SSM_ADD = { [2013 * 12 + 6]: 'pp52013', [2016 * 12 + 6]: 'pp12016', [2023 * 12]: 'pp22022' }; // dated salary events under SSM [108]
  const UD9_APPT = 3130; // SSPA appointment salary, Pegawai Perubatan UD9 (Lampiran B11-163; SPA advert) [109]
  const CHAIN = ['UD9', 'UD10', 'UD12', 'UD13', 'UD14'];
  const dstr = x => { const t = String(x || ''); return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : /^\d{4}-\d{2}$/.test(t) ? t + '-01' : ''; };
  // Past promotions: your dates first, else the standard or specialist pathway (estimated). Senior grades (UD15, Gred Khas, Gred Utama) only from a date you entered.
  // asOfDay (YYYY-MM-DD): a promotion dated after it is not counted yet, even within the same month.
  function histPromos(v, upTo, asOfDay) {
    const s = idxOf(v.start); if (s === null) return { list: [], errors: ['Enter your first appointment date.'] };
    const gaz = idxOf(v.gaz), hoEnd = idxOf(v.hoEnd), out = [], errors = []; let g = 'UD9', from = s, extra = Math.max(0, Math.round(num(v.nqM, 0)));
    const target = CHAIN.includes(v.grade) ? v.grade : 'UD14', startD = dstr(v.start);
    while (TB[g] && g !== target) {
      const [nx, nsM, spM] = TB[g], ownD = dstr(v['h_' + nx] || (nx === v.grade ? v.gradeFrom : '')), own = idxOf(ownD);
      let at, est = own === null;
      if (!est) at = own;
      else { at = from + nsM; if (gaz !== null) at = Math.min(at, spM === 'gaz' ? Math.max(from, gaz) : Math.max(from + spM, gaz)); if (g === 'UD9' && hoEnd !== null) at = Math.max(at, hoEnd); at += extra; extra = 0; }
      if (!est && startD && ownD < startD) errors.push(`${SSM_CODE[nx]} date is before your first appointment.`);
      if (!est && out.length && at < out[out.length - 1].i) errors.push(`${SSM_CODE[nx]} date is before your ${SSM_CODE[out[out.length - 1].g]} date.`);
      if (at > upTo || (!est && asOfDay && ownD > asOfDay)) break;
      out.push({ g: nx, i: at, d: est ? '' : ownD, est }); from = at; g = nx;
    }
    if (!CHAIN.includes(v.grade) && G[v.grade]) { // senior grade: never assumed
      const d = dstr(v.gradeFrom), i = idxOf(d);
      if (i === null) errors.push(`Enter the date you were appointed ${v.grade}: senior appointments are never assumed.`);
      else if (out.length && i < out[out.length - 1].i) errors.push(`${v.grade} date is before your earlier promotion.`);
      else if (i <= upTo && !(asOfDay && d > asOfDay)) out.push({ g: v.grade, i, d, est: false });
    }
    return { list: out, errors };
  }
  function reconstruct(v, asOf, asOfDay) {
    if (v.apptEff && idxOf(v.apptEff) !== null) v = Object.assign({}, v, { start: v.apptEff }); // salary and increments run from the effective appointment date on your EC form or letter, if it differs [113]
    const s0 = idxOf(v.start); if (s0 === null || !G[v.grade]) return null;
    const H = histPromos(v, asOf, asOfDay), promos = H.list, anchors = {};
    if (H.errors.length) return { invalid: true, errors: H.errors, rows: [], flags: [], promos, sal: null, gradeMatches: false };
    (Array.isArray(v.salHist) ? v.salHist : (() => { try { return JSON.parse(v.salHist || '[]') } catch (e) { return [] } })()).forEach(a => { const i = idxOf(a.d); if (i !== null && pos(a.sal) > 0) anchors[i] = pos(a.sal); });
    const noS = v.sspa === 'no', kpt = g => !!(G[g] && G[g].kpt);
    const sspaAt = i => i >= SSPA_P1 && !noS;
    const tab = (g, i) => sspaAt(i) ? G[g] : (SSM_JGMM[g] ? { min: SSM_JGMM[g][0], max: SSM_JGMM[g][1], kgt: SSM_JGMM[g][2], kgm: 0, ssm: true } : null);
    const inc = (g, sal, i) => { const t = tab(g, i); if (!t.ssm) return increment(g, sal).add; if (sal >= t.max) return 0; return Math.min(t.kgt, r2(t.max - sal)); };
    const flags = [], rows = {}, row = i => rows[yearOf(i)] || (rows[yearOf(i)] = { year: yearOf(i), inc: 0, promo: 0, rev: 0, events: [], confirmed: false, src: new Set() });
    let g = 'UD9', tpg = quarterStart(monOf(s0)), incYear = yearOf(s0);
    let sal = sspaAt(s0) ? UD9_APPT : SSM_JGMM.UD9[0], last = tab('UD9', s0).kgt;
    if (s0 < 2013 * 12) flags.push('Before 2013 the salary tables in force (the 2012 JGMM and the matrix before it) are not in the app: the 2013 JGMM minimum is used from your first day. Enter a confirmed salary from that time to correct it.');
    if (s0 < 2016 * 12 + 6) flags.push('The SSM table before July 2016 is assumed to be the same as the table in force from July 2016 to November 2024: only the later table is verified.');
    if (promos.some(p => p.est)) flags.push('Some past promotion dates are estimated from the standard pathway. Enter the dates on your letters to confirm them.');
    if (noS) flags.push('You did not opt for SSPA: SSM tables and grades continue after 30 Nov 2024 with no phase 1 or 2 adjustment. The rest of the app uses SSPA rules, so use a confirmed payslip for your basic.');
    row(s0).events.push(`Appointed ${sspaAt(s0) ? 'UD9' : 'UD41'}, RM${sal.toFixed(2)}`); row(s0).src.add(sspaAt(s0) ? 'UD9 appointment salary' : 'SSM JGMM');
    for (let i = s0; i <= asOf; i++) {
      const m = monOf(i), y = yearOf(i), R = row(i), ssmNow = !sspaAt(i);
      if (i === SSPA_P1 && !noS && s0 < SSPA_P1) { const b = sal; sal = kpt(g) ? r2(sal * 1.04) : sal > 3000 ? r2(sal * 1.08) : r2(sal + 240); sal = Math.max(sal, G[g].min); R.rev += r2(sal - b); R.events.push(`SSPA phase 1: ${SSM_CODE[g] || g} to ${g}, +${(sal - b).toFixed(2)}`); R.src.add('SSPA phase 1'); }
      if (i === SSPA_P2 && !noS && s0 < SSPA_P2) { const b = sal; sal = Math.max(r2(sal * (kpt(g) ? 1.03 : 1.07)), G[g].min); R.rev += r2(sal - b); R.events.push(`SSPA phase 2: +${kpt(g) ? 3 : 7}%, +${(sal - b).toFixed(2)}`); R.src.add('SSPA phase 2'); }
      if (ssmNow && i === 2016 * 12 + 6 && tpg === 9 && incYear < 2016) { const a = inc(g, sal, i); sal = r2(sal + a); incYear = y; if (a > 0) last = a; R.inc += a; R.events.push('October increment brought forward to July 2016'); }
      if (ssmNow && SSM_ADD[i] && s0 < i) { // one-off permanent additions to basic salary
        const t = tab(g, i), b = sal, k = SSM_ADD[i];
        if (k === 'pp22022') sal = r2(sal + 100);
        else if (k === 'pp52013') sal = r2(sal + t.kgt);
        else { if (sal < t.min && t.min - sal >= t.kgt) sal = t.min; else sal = r2(sal + t.kgt); }
        if (sal > t.max) flags.push(`The ${y} adjustment takes you past the ${SSM_CODE[g]} maximum: JPA would have set a KUP salary. Enter a confirmed salary for that year.`);
        R.rev += r2(sal - b); R.events.push(`${k === 'pp22022' ? 'KGT Tambahan Khas RM100 (PP 2/2022)' : k === 'pp52013' ? 'Salary transfer of one KGT (PP 5/2013)' : 'Salary transfer of one KGT (PP 1/2016)'}: +${(sal - b).toFixed(2)}`);
        R.src.add(k === 'pp22022' ? 'PP 2/2022' : k === 'pp52013' ? 'PP 5/2013' : 'PP 1/2016');
      }
      for (const p of promos) if (p.i === i) {
        if (m <= tpg && incYear < y) { const a = inc(g, sal, i); sal = r2(sal + a); incYear = y; if (a > 0) last = a; R.inc += a; }
        const t = tab(p.g, i);
        if (!t) { flags.push(`${p.g} before December 2024 is not modelled under SSM: enter a confirmed salary after your appointment.`); g = p.g; tpg = quarterStart(m); incYear = y; continue; }
        const add = t.pct ? Math.max(r2(t.min * t.pct), last) : Math.max(t.kgt, last), b = sal; sal = Math.max(t.min, r2(sal + add));
        if (sal > t.max) flags.push(`Promotion to ${p.g} would pass the grade maximum: JPA sets that salary.`);
        R.promo += r2(sal - b); R.events.push(`${ssmNow ? (SSM_CODE[p.g] || p.g) : p.g}${p.est ? ' (estimated date)' : ''}: +${(sal - b).toFixed(2)}`); R.src.add(p.est ? 'Estimated promotion date' : 'Your promotion date');
        if (i < 2017 * 12) flags.push('Promotions before 2017 use the 2017 rule (higher of new-grade KGT or last increment): the earlier rule is not verified.');
        g = p.g; tpg = quarterStart(m); incYear = y;
        if (p === promos[promos.length - 1] && v.histTpg !== undefined && v.histTpg !== '' && !isNaN(+v.histTpg) && +v.histTpg !== tpg) { // your payslip's increment month since this promotion overrides the quarter rule [114]
          flags.push(`Increment month since your ${p.g} promotion set by you: 1 ${['January', 'April', 'July', 'October'][+v.histTpg / 3]} (the standard quarter rule gives 1 ${['January', 'April', 'July', 'October'][tpg / 3]}).`);
          tpg = +v.histTpg; R.tpgOwn = true;
        }
      }
      if (m === tpg && incYear < y) { const t = tab(g, i); if (t) { const a = inc(g, sal, i); if (a === 0 && t.ssm) flags.push(`At the ${SSM_CODE[g] || g} maximum in ${y}: SSM movement at the maximum is not modelled.`); sal = r2(sal + a); if (a > 0) last = a; R.inc += a; } incYear = y; }
      if (anchors[i] != null) { R.events.push(`Confirmed RM${anchors[i].toFixed(2)} (estimate was RM${sal.toFixed(2)})`); sal = anchors[i]; R.confirmed = true; R.cMonth = m; }
      R.grade = ssmNow ? (SSM_CODE[g] || g) : g; R.g = g; R.basic = sal; R.tpg = tpg; R.era = ssmNow ? 'SSM' : 'SSPA'; R.src.add(ssmNow ? (y < 2013 ? 'Not verified (pre-2013 tables)' : 'SSM JGMM') : 'SSPA JGMM');
    }
    const list = Object.values(rows).sort((a, b) => a.year - b.year).map(r => Object.assign(r, { inc: r2(r.inc), promo: r2(r.promo), rev: r2(r.rev), status: r.confirmed ? 'confirmed' : 'estimated', source: [...r.src].join(', ') }));
    for (const r of list) delete r.src;
    const lastConf = list.filter(r => r.confirmed).map(r => r.year).pop(), datesOwn = promos.length === 0 || promos.every(p => !p.est);
    const confidence = lastConf != null && yearOf(asOf) - lastConf <= 2 ? 'high' : datesOwn && s0 >= 2013 * 12 ? 'medium' : 'low';
    return { rows: list, sal, grade: g, tpg, promos, flags: [...new Set(flags)], gradeMatches: g === v.grade, confidence, invalid: false, errors: [] };
  }

  // ---------- Accuracy meter (v2.34) ----------
  // How far each figure has been checked: 3 = matches real payslips, 2 = official rules not yet checked against a payslip,
  // 1 = a scenario that rests on assumptions. Reasons are shown with the meter [115].
  function accuracy(v, cur, today) {
    const g = v.grade, std = ['UD13', 'UD14'].includes(g), out = {};
    const slip = { lvl: 3, why: ['Matches real JANM payslips to the sen for UD13 and UD14 doctors on standard allowances.'] };
    const down = w => { if (slip.lvl === 3) slip.why = []; slip.lvl = 2; slip.why.push(w); };
    if (!std) down(CHAIN.includes(g) ? `No ${g} payslip has been checked yet.` : 'Senior-grade allowances have not been checked against a payslip.');
    if (v.appt && v.appt !== 'tetap') down('Contract payslips have not been checked yet.');
    if (v.status === 'HO') down('Houseman payslips have not been checked yet.');
    if (v.c_biw || v.c_bipw || v.c_ped || v.bimltk || v.c_bipp) down('Regional and rural allowances use the circular rates; their tax and KWSP treatment is unconfirmed.');
    if (inQuarters(v.house)) down('Quarters deductions have not been checked against a payslip.');
    if (pos(v.allow) > 0) down('The extra allowance you entered is treated as taxable and counted for KWSP.');
    out.payslip = slip;
    const tax = { lvl: 2, why: ['Uses LHDN\'s official rates, bands and reliefs.', 'Not yet compared with the PCB on an actual payslip.'] };
    if (v.c_oc) tax.why.push('On-call (ETAP) is treated as tax-exempt, as for Malaysian citizens in the public service.');
    out.tax = tax;
    out.income = { lvl: Math.min(slip.lvl, tax.lvl), why: [slip.lvl === 3 ? 'Your pay matches real payslips.' : 'Your pay follows the official rules but has not been checked against a payslip.', 'Tax is estimated and has not been compared with your PCB.'] };
    const R = idxOf(v.start) !== null && G[g] ? reconstruct(v, cur, today) : null;
    out.history = !R ? { lvl: 1, why: ['Enter your first appointment date.'] } : R.invalid ? { lvl: 1, why: ['Some of your dates conflict. Check them in the salary history.'] }
      : { lvl: { high: 3, medium: 2, low: 1 }[R.confidence] || 1, why: [R.confidence === 'high' ? 'Anchored by a payslip you confirmed in the last two years.' : R.confidence === 'medium' ? 'Uses your promotion dates, but no recent payslip has been confirmed.' : 'Some promotion dates are estimated, or your service began before 2013.'] };
    // Contract first, permanent later: the rebuilt history treats contract years like permanent service. How KKM set the salary on
    // permanent appointment is not confirmed, so without a recent payslip or an EC appointment date the history is a scenario [127].
    { const s1 = pd(v.start), p1 = pd(v.apptPerm);
      if (R && !R.invalid && (v.appt || 'tetap') === 'tetap' && s1 && p1 && cmpD(p1, s1) > 0 && !(v.apptEff && idxOf(v.apptEff) !== null) && R.confidence !== 'high')
        out.history = { lvl: 1, why: out.history.why.concat('You were on contract before your permanent appointment. The history counts those years like permanent service; how your salary was set when you were made permanent is not confirmed. Type a recent payslip basic to anchor it.') }; }
    const dob = idxOf(v.dob), retI = dob !== null ? dob + 12 * num(v.retAge, 60) : null, yrs = retI !== null ? Math.max(0, (retI - cur) / 12) : 30;
    out.projection = { lvl: yrs <= 2 ? 2 : 1, why: ['Pension, gratuity and KWSP follow the official formulas.', 'The result depends on future pay revisions, promotions, on-call, inflation, KWSP dividends and tax rules.', yrs <= 2 ? 'Close to retirement, so fewer assumptions apply.' : `${Math.round(yrs)} years ahead: treat this as a scenario. It may differ by 10 to 30%.`] };
    return out;
  }

  // ---------- Payslip (v2.25): one month's lines from the same functions as the ledger, so every display reconciles ----------
  // Codes as on KKM slips where known; blank where not confirmed.
  function payslip(v, i, sal) {
    const g = v.grade, fx = fixedAllow(g, v, i), A = doctorAllow(g, i, v), ex = extrasAt(v, i), basic = sal != null ? num(sal) : pos(v.sal);
    const L = [['0001', 'Gaji Pokok', basic], ['1052', 'Im Ttp Perumahan', fx.itp], ['1054', 'Im Ttp Keraian', fx.itk], ['', 'ITKA', fx.itka], ['', 'Im Ttp Jawatan Utama (ITJU)', fx.itju], ['', 'Imbuhan tetap lain', fx.other]];
    if (A.inc) { const m = /^(\d{4}) (.*)$/.exec(A.incL || ''); L.push(m ? [m[1], m[2], A.inc] : ['', A.incL, A.inc]); }
    L.push(['1362', 'B.Imb Sara Hidup', A.bish], ['1500', 'BI Perkhidmatan Kritikal', A.bipk], ['', 'BIPP', A.bipp], ['', 'Bayaran Imbuhan Wilayah (BIW)', A.biw], ['', 'Bayaran Imbuhan Perumahan Wilayah (BIPW)', A.bipw],
      ['', 'Insentif Pedalaman', A.ped], ['', 'BIMLTK', A.bimltk], ['', 'Insentif PKD', A.pkd], ['', 'Elaun houseman', A.hs]);
    ex.rows.filter(e => !e.sep).forEach(e => L.push(['', e.name, e.amt]));
    const lines = L.filter(x => x[2] > 0).map(x => [x[0], x[1], r2(x[2])]), gross = r2(lines.reduce((t, x) => t + x[2], 0));
    const wage = basic + kwFixed(fx) + A.kw + ex.kw, k = v.scheme === 'kwsp' ? kwspContrib(wage) : { ee: 0, er: 0 }, taxable = r2(gross - taxExempt(fx, A));
    const so = socsoApplies(v) ? socsoAct4(gross + onCall(i, v) + ex.sep) : { ee: 0, er: 0 }; // PERKESO counts ETAP as wages [103]
    return { lines, gross, taxable, wage: r2(wage), ee: k.ee, er: k.er, socso: so.ee, socsoEr: so.er, net: r2(gross - k.ee - so.ee), sep: ex.sep, sepLoc: ex.sepLoc, sepFpp: ex.sepFpp };
  }

  // ---------- Allowance registry ----------
  // One place that says what each allowance is, how it is treated, and how sure we are. The calculations above read the rates;
  // the page reads this to label and explain. status: verified (official text read), secondary, inferred, assumption, manual.
  const ALLOWANCES = [
    { k: 'itk', name: 'Imbuhan Tetap Keraian (ITK)', grp: 'std', fixed: true, kwsp: 'no', tax: 'exempt', status: 'verified', src: 12, note: 'Not a KWSP wage (JANM) [111]' },
    { k: 'itp', name: 'Imbuhan Tetap Perumahan (ITP)', grp: 'std', fixed: true, kwsp: 'yes', status: 'verified', src: 12, note: 'Not paid with BIPW' },
    { k: 'itju', name: 'Imbuhan Tetap Jawatan Utama (ITJU)', grp: 'senior', fixed: true, kwsp: 'yes', status: 'secondary', src: 79, note: 'Utama and Khas A, B, C; Turus not confirmed' },
    { k: 'bip', name: 'BI Pakar, BIPPW or hospital administration', grp: 'prof', fixed: false, kwsp: 'user', status: 'verified', src: 13 },
    { k: 'adm', name: 'Elaun Pentadbiran Hospital', grp: 'prof', fixed: false, kwsp: 'user', status: 'verified', src: 81, note: 'Paid instead of BIP if higher' },
    { k: 'bipk', name: 'BIPK', grp: 'std', fixed: false, kwsp: 'user', status: 'verified', src: 56 },
    { k: 'bish', name: 'BISH', grp: 'std', fixed: false, kwsp: 'user', status: 'verified', src: 19 },
    { k: 'bipp', name: 'BIPP, Sabah, Sarawak, Labuan', grp: 'loc', fixed: false, kwsp: 'user', status: 'verified', src: 80 },
    { k: 'biw', name: 'Bayaran Imbuhan Wilayah (BIW)', grp: 'loc', fixed: false, kwsp: 'user', status: 'verified', src: 82, note: 'Interaction with BISH not confirmed' },
    { k: 'bipw', name: 'Bayaran Imbuhan Perumahan Wilayah (BIPW)', grp: 'loc', fixed: false, kwsp: 'user', status: 'inferred', src: 83, note: 'Rates verified; grade columns inferred' },
    { k: 'ped', name: 'Bayaran Insentif Pedalaman', grp: 'loc', fixed: false, kwsp: 'user', status: 'verified', src: 84 },
    { k: 'bimltk', name: 'BIMLTK', grp: 'loc', fixed: false, kwsp: 'user', status: 'verified', src: 85 },
    { k: 'xh', name: 'Extended-hours duty', grp: 'clin', fixed: false, kwsp: 'no', status: 'verified', src: 86, note: 'Logged in Your service; payment month assumed' },
    { k: 'ss', name: 'Saturday elective surgery', grp: 'clin', fixed: false, kwsp: 'no', status: 'verified', src: 86 },
    { k: 'air', name: 'Air health service', grp: 'clin', fixed: false, kwsp: 'no', status: 'verified', src: 86, note: 'Effective date not shown on the page read' },
    { k: 'act', name: 'Elaun Pemangkuan', grp: 'senior', fixed: false, kwsp: 'user', status: 'manual', src: 88, note: 'Formula branch A only; add as a payslip line' },
    { k: 'epk', name: 'Elaun Penanggungan Kerja', grp: 'senior', fixed: false, kwsp: 'user', status: 'verified', src: 89, note: 'Add as a payslip line' },
    { k: 'hlp', name: 'HLP study allowances', grp: 'train', fixed: false, kwsp: 'no', status: 'verified', src: 87, note: 'Used in Should I specialise' }
  ];

  const LEDGER_COLS = ['basic', 'inc', 'promo', 'itp', 'itk', 'itka', 'itju', 'otherFixed', 'bip', 'bipk', 'bish', 'bipp', 'reg', 'pkdHs', 'extras', 'gross', 'taxable', 'oncall', 'wage', 'ee', 'er', 'socso', 'vol', 'arrears', 'lump', 'lenc', 'tax', 'div', 'bal'];
  const LEDGER_HEAD = ['Month', 'Grade', 'Status', 'TPG', 'Basic', 'Increment', 'Promotion adj', 'ITP', 'Keraian', 'ITKA', 'ITJU', 'Other fixed', 'BIP/BIPPW/admin', 'BIPK', 'BISH', 'BIPP', 'BIW/BIPW/rural', 'PKD/houseman', 'Other payslip lines', 'Gross gaji', 'On-call and separate', 'KWSP wage', 'Employee KWSP', 'Employer KWSP', 'PERKESO (employee)', 'Voluntary', 'Promotion arrears', 'Contract gratuity (tax-exempt)', 'Contract leave cash', 'Income tax, month share', 'Dividend credited', 'KWSP balance'];
  function ledgerCSV(rows) {
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const q = s => /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    return [LEDGER_HEAD.join(','), ...rows.map(x => [`${yearOf(x.i)}-${String(monOf(x.i) + 1).padStart(2, '0')}`, x.grade, x.status, MON[x.tpg], ...LEDGER_COLS.map(k => (x[k] || 0).toFixed(2))].map(c => q(String(c))).join(','))].join('\n');
  }

  return {
    story, leaveByMonth, sameDate, leaveDays, freeWeekends, longWeekend, readCalls, newCalls, holidays, dayOff, friSat, HOL, rosterICS, rosterHours, legacy, nthDay, schemeChoiceOpen, cpdCycle, cpdIn, cpdSum, cpdCycles, exKind, PAYDATES, payList, nextPay, payGaps, G, ORDER, IT, BIP, BIPPW_GRADES, ADM, ADM_NOQUAL, BIPP, BISH, BIW_NEW, PED_NEW, BIMLTK, BIPW, BIPW_COL, CLIN, HLP, ALLOWANCES, postingAt, postingView, accuracy, reconstruct, histPromos, SSM_JGMM, SSM_CODE, payslip, socsoAct4, eisAct800, kwspContrib60, socsoApplies, VOL_CAP, contractLast, reckStartD, unpaidDays, pd, fd, dnum, addDays, addMonths, monthsDone, span, spanText, dayOfService, leaveDate, reckMonths, STATES, BIPW_ST, bipwLocsFor, suggestAllow, bipwAmt, biwAmt, ruralAmt, actingAllow, epkAllow, hlpAllow, rosterAmt, rosterKey, rosterSsHours, rosterLocum, rosterSync, rosterClash, clinClaims, ETAP, ETAP_CHANGE, OCK, GCR_MAX, GCR_EARLY_MAX, MIN_PENSION, KW_KEYS, WAJIB_AGES, LEDGER_COLS, LEDGER_HEAD,
    idxOf, yearOf, monOf, quarterStart, bondDamages, increment, promotionSalary, statusAt, designation, consEligibleFrom, SENIOR, fixedAllow, extrasAt, doctorAllow, etapRates, onCall,
    kwspContrib, onCall, etapRates, leaveIdx, contractLeaveCash, CL_REASON, stepMonth, salaryBefore, validate, project, ledgerCSV, TB, TB_CUM, timeBased, withPromos, contractGratuity, erDividendEstimate, erRate, CG_REASON, pastContracts
  };
});
