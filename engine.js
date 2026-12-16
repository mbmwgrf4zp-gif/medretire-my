/* MedRetire MY calculation engine.
 * Pure functions, no DOM. Loaded by index.html (window.MR) and by the tests (require).
 * Every rule cites its source in SOURCES.md. Month indexes are year*12 + (month-1).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.MR = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Reference data ----------
  // SSPA Lampiran D1 (PP 1/2024), effective 1 Dec 2024
  const G = {
    UD9: { min: 2250, max: 11110, kgt: 225, kgm: 262.68 },
    UD10: { min: 3840, max: 12150, kgt: 250, kgm: 286.80 },
    UD12: { min: 5530, max: 13540, kgt: 270, kgm: 320.25 },
    UD13: { min: 6210, max: 14370, kgt: 290, kgm: 339.96 },
    UD14: { min: 6560, max: 15360, kgt: 320, kgm: 362.13 },
    UD15: { min: 7030, max: 16350, kgt: 400, kgm: 374.25 }
  };
  const ORDER = Object.keys(G);
  // Lampiran E: E4-U90 ITKA, E4-U89 Keraian, E4-U91 ITP
  const IT = {
    UD9: { itka: 300, itk: 0, itp: 300 }, UD10: { itka: 0, itk: 400, itp: 400 },
    UD12: { itka: 0, itk: 550, itp: 700 }, UD13: { itka: 0, itk: 600, itp: 700 },
    UD14: { itka: 0, itk: 800, itp: 900 }, UD15: { itka: 0, itk: 2100, itp: 1100 }
  };
  const BIP = { UD9: 1600, UD10: 1900, UD12: 2200, UD13: 2500, UD14: 2800, UD15: 3000 }; // E4-U23
  const BIPPW_GRADES = ['UD10', 'UD12', 'UD13', 'UD14']; // KKM 14 Jul 2025: same rate as BIP, Gred 10–14
  const ADM = { UD9: 1280, UD10: 1520, UD12: 1760, UD13: 2000, UD14: 2240, UD15: 2240 }; // Elaun Pentadbiran Hospital
  const BIPP = { UD12: [500, 1000], UD13: [800, 1300], UD14: [1100, 1600], UD15: [1100, 1600] }; // E4-U32 [bandar, luar bandar]
  const BISH = { A: 300, B: 250, L: 150 }; // E4-U4(1), Pengurusan dan Profesional
  // ETAP. E4-U77 until 30 Sep 2025; revised rates from 1 Oct 2025 (KKM memo, Budget 2026)
  const ETAP_CHANGE = 2025 * 12 + 9;
  const ETAP = {
    old: { SP: { aw: 230, ae: 250, p4w: 150, p4e: 160, pw: 100, pe: 105 }, MO: { aw: 200, ae: 220, p4w: 130, p4e: 140, pw: 80, pe: 85 } },
    now: { SP: { aw: 325, ae: 350, p4w: 200, p4e: 220, pw: 135, pe: 150 }, MO: { aw: 280, ae: 300, p4w: 180, p4e: 190, pw: 110, pe: 120 } }
  };
  const OCK = ['aw', 'ae', 'p4w', 'p4e', 'pw', 'pe'];
  const GCR_MAX = 180;   // PP.1.3.1, from 1 Jan 2023
  const GCR_EARLY_MAX = 90; // PP.1.3.4, once in service
  const PENSION_MIN_MONTHS = 120;

  // ---------- Helpers ----------
  const idxOf = s => { if (!s) return null; const [y, m] = String(s).split('-').map(Number); return (y && m) ? y * 12 + m - 1 : null; };
  const yearOf = i => Math.floor(i / 12);
  const monOf = i => ((i % 12) + 12) % 12;
  const num = (x, d = 0) => { const v = parseFloat(x); return isFinite(v) ? v : d; };
  const r2 = x => Math.round(x * 100) / 100;
  const nextGrade = g => ORDER[ORDER.indexOf(g) + 1];

  // ---------- Salary rules ----------
  // Annual increment (PGT) under para 54, PP 1/2024
  function increment(grade, sal, kgtOverride) {
    const g = G[grade], kgt = kgtOverride > 0 ? kgtOverride : g.kgt;
    if (sal >= g.max) return { add: g.kgm, kind: 'kgm' };            // 54(a)
    const gap = r2(g.max - sal);
    if (gap >= kgt) return { add: kgt, kind: kgtOverride > 0 ? 'kup' : 'kgt' };
    if (gap < g.kgm) return { add: g.kgm, kind: 'kgm' };              // 54(b)(i)
    return { add: gap, kind: 'gap' };                                 // 54(b)(ii), capped at max
  }
  // Starting salary on promotion: final salary + higher of new-grade KGT or previous-grade KGT
  // (JPA PPSM UP.3.1.2). Flags cases JPA must decide (paras 8, 9).
  function promotionSalary(sal, fromGrade, toGrade, kupOld) {
    const nf = G[toGrade], of = G[fromGrade];
    const oldK = Math.max(of.kgt, kupOld > 0 ? kupOld : 0);
    const add = Math.max(nf.kgt, oldK);
    let s = Math.max(nf.min, r2(sal + add));
    const flags = [];
    if (sal > of.max) flags.push('Final salary in the previous grade is above its maximum. JPA (Bahagian Perkhidmatan) sets the promotion salary.');
    if (s > nf.max) flags.push('Promotion salary is above the new grade maximum. JPA (Bahagian Saraan) decides a KUP salary.');
    return { sal: s, add, flags };
  }

  // ---------- Career status and allowances ----------
  // status: HO houseman, MO medical officer, TR specialist trainee, SWE post-training supervised work, SP gazetted specialist
  function statusAt(v, i) {
    const gz = idxOf(v.gaz), sw = idxOf(v.swe);
    if (gz !== null && i >= gz) return 'SP';
    if (sw !== null && i >= sw) return 'SWE';
    if (v.status === 'SP' && gz !== null && i < gz) return sw !== null && i >= sw ? 'SWE' : 'TR';
    if (v.status === 'SWE' && sw !== null && i < sw) return 'TR';
    return v.status || 'MO';
  }
  function fixedAllow(grade, v) { // imbuhan tetap: counts for GCR
    const t = IT[grade], itp = t.itp * (v.house === 'q' ? 0.25 : 1);
    return { itka: t.itka, itk: t.itk, itp, other: Math.max(0, num(v.allow)), sum: t.itka + t.itk + itp + Math.max(0, num(v.allow)) };
  }
  function doctorAllow(grade, i, v) { // monthly allowances paid with gaji, not counted for pension/GCR
    const st = statusAt(v, i);
    const bip = st === 'SP' ? BIP[grade] : 0;
    const bippw = st === 'SWE' && BIPPW_GRADES.includes(grade) ? BIP[grade] : 0;
    const adm = v.c_adm ? ADM[grade] : 0;
    const best = Math.max(bip, bippw, adm);
    const incL = best === 0 ? '' : best === adm && adm > Math.max(bip, bippw) ? 'Elaun Pentadbiran Hospital' : bip ? '1275 BI Pakar Perubatan' : 'BI Pakar Pra-Warta (BIPPW)';
    const bipp = v.c_bipp && st === 'SP' && BIPP[grade] ? BIPP[grade][v.area === 'r' ? 1 : 0] : 0;
    const bipk = v.c_bipk ? Math.max(0, num(v.bipkAmt)) : 0;
    const bish = v.c_bish ? BISH[v.bishA || 'A'] * (v.house === 'q' ? 0.5 : 1) : 0;
    const pkd = v.c_pkd && st !== 'SP' ? 250 : 0;
    const hs = st === 'HO' && grade === 'UD9' ? 600 : 0;
    return { st, inc: best, incL, bipp, bipk, bish, pkd, hs, other: pkd + hs, sum: best + bipp + bipk + bish + pkd + hs };
  }
  function etapRates(st, i) { return ETAP[i >= ETAP_CHANGE ? 'now' : 'old'][st === 'SP' ? 'SP' : 'MO']; }
  function onCall(i, v, ageAt) { // paid separately, varies month to month
    if (!v.c_oc) return 0;
    if (ageAt(i) >= num(v.ocEnd, 60)) return 0;
    const R = etapRates(statusAt(v, i), i);
    return OCK.reduce((t, k) => t + Math.max(0, num(v['oc_' + k])) * R[k], 0);
  }

  // ---------- KWSP ----------
  // Simplified Third Schedule (Part A, under 60): RM20 bands to RM5,000, RM100 bands to RM20,000,
  // exact percentage above, rounded up to the next ringgit. UNVERIFIED against the official table.
  function kwspContrib(w) {
    if (!(w > 0)) return { ee: 0, er: 0 };
    if (w <= 5000) { const U = Math.ceil(w / 20) * 20; return { ee: Math.ceil(U * 0.11), er: Math.ceil(U * 0.13) }; }
    if (w <= 20000) { const U = Math.ceil(w / 100) * 100; return { ee: Math.ceil(U * 0.11), er: Math.ceil(U * 0.12) }; }
    return { ee: Math.ceil(w * 0.11), er: Math.ceil(w * 0.12) };
  }

  // ---------- Salary path stepper ----------
  // state: {sal, grade, kup, incYear}  incYear = last calendar year an annual increment was given
  function stepMonth(state, i, v, promos, ev) {
    const tpg = num(v.tpg, 0), m = monOf(i), y = yearOf(i);
    for (const p of promos) if (p.i === i) {
      if (m <= tpg && state.incYear < y) { // PGT diawalkan before promotion (UP.3.1.2 para 7.3)
        const a = increment(state.grade, state.sal, state.kup);
        state.sal = r2(state.sal + a.add); state.incYear = y;
        ev && ev.push({ i, k: 'adv', t: 'Increment brought forward before promotion', a: a.add, s: state.sal, g: state.grade });
      }
      const ps = promotionSalary(state.sal, state.grade, p.g, state.kup);
      ev && ev.push({ i, k: 'pro', t: `Promotion to ${p.g}`, d: `${state.sal.toFixed(2)} + ${ps.add.toFixed(2)} (higher of new or previous grade KGT)`, s: ps.sal, g: p.g, flags: ps.flags });
      state.sal = ps.sal; state.grade = p.g; state.kup = 0;
    }
    if (m === tpg && state.incYear < y) {
      const a = increment(state.grade, state.sal, state.kup);
      state.sal = r2(state.sal + a.add); state.incYear = y;
      ev && ev.push({ i, k: a.kind, t: a.kind === 'kgm' ? 'KGM increment' : a.kind === 'gap' ? 'Increment to grade maximum' : a.kind === 'kup' ? 'Increment at KUP rate' : 'Annual increment', a: a.add, s: state.sal, g: state.grade });
    }
  }
  // Undo old-grade increments between a past date and today (approximate inverse of para 54)
  function salaryBefore(sal, grade, kup, fromI, toI, tpg) {
    let s = sal;
    for (let i = toI; i >= fromI; i--) if (monOf(i) === tpg) {
      const g = G[grade], k = kup > 0 ? kup : g.kgt;
      const tryK = r2(s - k);
      s = increment(grade, tryK, kup).add === k ? tryK : r2(s - g.kgm);
    }
    return s;
  }

  // ---------- Validation ----------
  function validate(v, cur) {
    const w = [];
    const add = (lvl, msg) => w.push({ lvl, msg });
    const g = G[v.grade];
    const money = ['sal', 'allow', 'epf', 'vol', 'bipkAmt', 'gcr', 'gcrEarly', 'nonrec'];
    for (const k of money) if (num(v[k]) < 0) add('error', `${k} cannot be negative. It is treated as zero.`);
    if (!g) add('error', 'Unknown grade.');
    if (g && num(v.sal) < g.min) add('warn', `Salary is below the ${v.grade} minimum of RM${g.min.toLocaleString('en-MY')}. Check your grade.`);
    if (g && num(v.sal) > g.max) add('info', `Salary is above the ${v.grade} maximum, which is possible under KGM or KUP. Increments use the KGM rate.`);
    const dob = idxOf(String(v.dob || '').slice(0, 7)), start = idxOf(String(v.start || '').slice(0, 7));
    if (dob === null) add('error', 'Date of birth is missing.');
    if (start === null) add('error', 'Service start date is missing.');
    if (dob !== null && start !== null && start < dob + 18 * 12) add('warn', 'Service start is before age 18. Check the dates.');
    const ret = dob === null ? null : dob + num(v.retAge, 60) * 12;
    if (ret !== null && ret <= cur) add('error', 'Retirement date is in the past. Check date of birth and retirement age.');
    if (num(v.retAge) > 60) add('warn', 'Compulsory retirement age is 60.');
    if (num(v.life) <= num(v.retAge)) add('error', 'Plan-to age must be above retirement age.');
    // promotions
    let last = null, lastG = v.grade;
    for (const gg of ORDER.slice(ORDER.indexOf(v.grade) + 1)) {
      const i = idxOf(v['p_' + gg]); if (i === null) continue;
      if (ret !== null && i >= ret) add('warn', `Promotion to ${gg} is after retirement and is ignored.`);
      if (last !== null && i < last) add('error', `Promotion to ${gg} is dated before the promotion to ${lastG}. Check the order.`);
      last = i; lastG = gg;
      if (gg === 'UD15') { const st = statusAt(v, i); if (st !== 'SP') add('warn', 'UD15 requires gazettement as a specialist by the promotion date. Check status and gazettement date.'); }
    }
    if (v.status === 'SP' && !idxOf(v.gaz)) add('info', 'Gazetted specialist with no gazettement date: treated as gazetted throughout.');
    if (v.c_bipp && !['SP'].includes(statusAt(v, cur)) && !idxOf(v.gaz)) add('warn', 'BIPP is only for gazetted specialists.');
    // GCR
    const early = num(v.gcrEarly);
    if (early > GCR_EARLY_MAX) add('error', `Early GCR encashment is limited to ${GCR_EARLY_MAX} days, once.`);
    if (num(v.gcr) + early > GCR_MAX) add('info', `GCR is limited to ${GCR_MAX} days in total, including any early encashment. The excess is not paid.`);
    // on-call
    if (v.c_oc) {
      const nights = OCK.reduce((t, k) => t + Math.max(0, num(v['oc_' + k])), 0);
      const act = num(v.oc_aw) + num(v.oc_ae);
      if (nights > 31) add('error', `${nights} on-call nights in a month is impossible.`);
      else if (act > 15) add('warn', `${act} active calls a month is unusually high.`);
    }
    return w;
  }

  // ---------- Projection ----------
  function project(v, scheme, div, cur) {
    const tpg = num(v.tpg, 0), r = num(div) / 100, inf = num(v.inf) / 100;
    const dob = idxOf(String(v.dob).slice(0, 7)), ret = dob + num(v.retAge, 60) * 12;
    const dobDay = Number(String(v.dob).slice(8, 10)) || 1;
    const ageAt = i => (i - dob) / 12;
    const all = ORDER.map(g => ({ g, i: idxOf(v['p_' + g]) }))
      .filter(p => p.i !== null && ORDER.indexOf(p.g) > ORDER.indexOf(v.grade) && p.i < ret)
      .sort((a, b) => a.i - b.i);
    const past = all.filter(p => p.i <= cur), future = all.filter(p => p.i > cur);
    const kup = num(v.kup) > 0 ? num(v.kup) : 0;
    const ev = [];
    let st = { sal: Math.max(0, num(v.sal)), grade: v.grade, kup, incYear: monOf(cur) >= tpg ? yearOf(cur) : yearOf(cur) - 1 };

    // Backdated, pending promotions: rebuild both paths from the promotion month and sum the difference
    let arrears = 0, arrFrom = null;
    if (past.length) {
      arrFrom = past[0].i;
      const s0 = salaryBefore(st.sal, st.grade, kup, arrFrom, cur, tpg);
      const iy = monOf(arrFrom) > tpg ? yearOf(arrFrom) : yearOf(arrFrom) - 1;
      const oldS = { sal: s0, grade: v.grade, kup, incYear: iy }, newS = { sal: s0, grade: v.grade, kup, incYear: iy };
      const gross = (s, i) => s.sal + fixedAllow(s.grade, v).sum + doctorAllow(s.grade, i, v).sum;
      const bev = [];
      for (let i = arrFrom; i <= cur; i++) {
        stepMonth(oldS, i, v, [], null);
        stepMonth(newS, i, v, past, bev);
        arrears += gross(newS, i) - gross(oldS, i);
      }
      bev.forEach(e => { if (e.k === 'pro') { e.t += ', backdated'; e.d = 'Pending. ' + e.d; } ev.push(e); });
      st = newS;
    }
    const startSal = st.sal;

    // Month-by-month to the month before retirement
    const pts = [{ i: cur, s: st.sal }];
    let bal = Math.max(0, num(v.epf)), acc = 0, earn = 0, ocSum = 0, emp = 0, er = 0;
    const flows = []; // {i, gross, oc}
    for (let i = cur + 1; i < ret; i++) {
      const m = monOf(i);
      if (num(v.rev) > 0 && m === 0 && (yearOf(i) - yearOf(cur)) % Math.max(1, num(v.revN, 8)) === 0) {
        st.sal = r2(st.sal * (1 + num(v.rev) / 100));
        ev.push({ i, k: 'rev', t: `Assumed pay revision +${num(v.rev)}%`, s: st.sal, g: st.grade }); pts.push({ i, s: st.sal });
      }
      const before = ev.length;
      stepMonth(st, i, v, future, ev);
      for (const e of ev.slice(before)) pts.push({ i, s: e.s, p: e.k === 'pro' ? e.g : undefined });
      const fx = fixedAllow(st.grade, v), dc = doctorAllow(st.grade, i, v), oc = onCall(i, v, ageAt);
      const gross = st.sal + fx.sum + dc.sum;
      earn += gross; ocSum += oc; flows.push({ i, gross, oc });
      const wage = st.sal + fx.sum + (v.kwspInc ? dc.sum : 0);
      const c = scheme === 'kwsp' ? kwspContrib(wage) : { ee: 0, er: 0 };
      emp += c.ee; er += c.er; bal += c.ee + c.er + Math.max(0, num(v.vol));
      acc += bal * r / 12;               // simplified: monthly accrual, credited each December
      if (m === 11) { bal += acc; acc = 0; }
    }
    // PGT diawalkan in the final year before compulsory retirement (para 56(a), 58(a))
    if (v.retType === 'wajib' && st.incYear < yearOf(ret) && (monOf(ret) < tpg || (monOf(ret) === tpg && dobDay > 1))) {
      const a = increment(st.grade, st.sal, st.kup); st.sal = r2(st.sal + a.add); st.incYear = yearOf(ret);
      ev.push({ i: ret - 1, k: 'fin', t: 'Final increment before compulsory retirement', a: a.add, s: st.sal, g: st.grade });
    }
    bal += acc; pts.push({ i: ret, s: st.sal });

    // ---- Benefits ----
    const start = idxOf(String(v.start).slice(0, 7));
    const months = Math.max(0, ret - start - Math.max(0, num(v.nonrec)));
    const fin = st.sal, fx = fixedAllow(st.grade, v);
    const type = v.retType || 'wajib';
    const notes = [];
    let pension = 0, grat = 0, pensionOk = false;
    if (scheme === 'pencen') {
      if (type === 'letak') notes.push('Resignation: no pension, gratuity or GCR under the pension scheme.');
      else if (months < PENSION_MIN_MONTHS) notes.push(`Only ${months} reckonable months. Pension for under 10 years of service is not calculated by this app. Ask JPA.`);
      else if (type === 'pilihan' && num(v.retAge) < 40) notes.push('Optional retirement needs age 40 or above.');
      else {
        pensionOk = true;
        pension = r2(fin * Math.min(months, 360) / 600);
        grat = r2(0.075 * months * fin);
        if (type === 'kesihatan') notes.push('Medical retirement has special provisions this app does not model. Standard formula shown.');
      }
      notes.push('Minimum pension and survivor pension are not modelled.');
    }
    const gcrDays = type === 'letak' ? 0 : Math.max(0, Math.min(num(v.gcr), GCR_MAX - Math.min(GCR_EARLY_MAX, Math.max(0, num(v.gcrEarly)))));
    if (type === 'letak') notes.push('GCR is not paid on resignation.');
    const gcr = r2(gcrDays / 30 * (fin + fx.sum));
    const payFrom = type === 'pilihan' ? Math.max(55, num(v.retAge)) : num(v.retAge);
    if (scheme === 'kwsp' && num(v.retAge) < 60) notes.push('KWSP received after age 55 goes to Akaun Emas, accessible at 60. Not all of the balance is available at retirement.');

    // ---- Present value in today's money: each cash flow discounted from its own date ----
    const pv = i => Math.pow(1 + inf, -(i - cur) / 12);
    let paid = 0, paidPV = 0, pm = pension;
    const p0 = dob + payFrom * 12, pEnd = dob + num(v.life, 80) * 12;
    for (let i = p0; i < pEnd; i++) {
      if (i > p0 && monOf(i) === monOf(p0)) pm *= 1 + num(v.pg) / 100;
      paid += pm; paidPV += pm * pv(i);
    }
    const lumpNom = grat + gcr + bal, lumpPV = lumpNom * pv(ret);
    const earnPV = flows.reduce((t, f) => t + f.gross * pv(f.i), 0);
    const n = Math.max(1, pEnd - ret), mr = r / 12;
    const draw = mr > 0 ? bal * mr / (1 - Math.pow(1 + mr, -n)) : bal / n;

    return {
      cur, ret, dob, months, fin, grade: st.grade, startSal, arrears: r2(arrears), arrFrom,
      pension, grat, gcr, gcrDays, pensionOk, payFrom, bal, emp, er, earn, ocSum, paid, paidPV,
      lumpNom, lumpPV, earnPV, draw, finAllow: fx.sum, ev, pts, notes,
      pensionPV: pension * pv(p0), finDoc: doctorAllow(st.grade, ret - 1, v), finOc: onCall(ret - 1, v, ageAt)
    };
  }

  return {
    G, ORDER, IT, BIP, BIPPW_GRADES, ADM, BIPP, BISH, ETAP, ETAP_CHANGE, OCK, GCR_MAX, GCR_EARLY_MAX,
    idxOf, yearOf, monOf, increment, promotionSalary, statusAt, fixedAllow, doctorAllow, etapRates, onCall,
    kwspContrib, stepMonth, salaryBefore, validate, project, nextGrade
  };
});
