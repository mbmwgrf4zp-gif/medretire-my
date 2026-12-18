// v2.30 audit: 20 salary-prediction scenarios. Expected values worked by hand from SOURCES rows 105 to 110.
const test = require('node:test'), assert = require('node:assert');
const MR = require('../engine.js');
const at = s => MR.idxOf(s);
const run = (v, asOf, day) => MR.reconstruct(v, at(asOf), day);
const yr = (R, y) => R.rows.find(r => r.year === y);

test('F3 PP 5/2013: June 2013 RM3,000 UD41 (Jan TPG) becomes RM3,225 on 1 July 2013', () => {
  const R = run({ start: '2012-01-01', grade: 'UD9', salHist: JSON.stringify([{ d: '2013-06', sal: 3000 }]) }, '2013-07');
  assert.strictEqual(R.sal, 3225);
});
test('F4 PP 1/2016: June 2016 RM4,500 UD44 (Jan TPG) becomes RM4,750 on 1 July 2016', () => {
  const R = run({ start: '2013-01-01', grade: 'UD10', h_UD10: '2015-01-01', salHist: JSON.stringify([{ d: '2016-06', sal: 4500 }]) }, '2016-07');
  assert.strictEqual(R.sal, 4750);
});
test('F4b PP 1/2016 para 66: October TPG brought forward to July 2016, then one KGT; no October 2016 increment', () => {
  // Appointed Oct 2014 (TPG Oct). Confirmed June 2016 RM3,500 UD41: July +225 (PGT) +225 (transfer) = 3,950; still 3,950 in December 2016.
  const R = run({ start: '2014-10-01', grade: 'UD9', salHist: JSON.stringify([{ d: '2016-06', sal: 3500 }]) }, '2016-12');
  assert.strictEqual(R.sal, 3950);
});
test('F5 PP 2/2022: December 2022 RM4,500 UD44 (Jan TPG) becomes RM4,850 in January 2023', () => {
  const R = run({ start: '2019-01-01', grade: 'UD10', h_UD10: '2021-01-01', salHist: JSON.stringify([{ d: '2022-12', sal: 4500 }]) }, '2023-01');
  assert.strictEqual(R.sal, 4850);
});
test('F6 January 2023 UD41 appointment: RM2,947, no RM100', () => {
  assert.strictEqual(run({ start: '2023-01-02', grade: 'UD9' }, '2023-01').sal, 2947);
});
test('F7 HO appointed November 2024: December 2026 RM3,875.84', () => {
  // 2,947 + RM240 (phase 1) = 3,187; Oct 2025 +225 = 3,412; x1.07 = 3,650.84; Oct 2026 +225 = 3,875.84
  assert.strictEqual(run({ start: '2024-11-01', grade: 'UD9' }, '2026-12').sal, 3875.84);
});
test('F8 HO appointed December 2024: RM3,130 appointment salary, no phase 1; December 2026 RM3,814.85', () => {
  // 3,130; Oct 2025 +225 = 3,355; x1.07 = 3,589.85; Oct 2026 +225 = 3,814.85
  const R = run({ start: '2024-12-02', grade: 'UD9' }, '2026-12');
  assert.strictEqual(yr(R, 2024).basic, 3130);
  assert.strictEqual(R.sal, 3814.85);
});
test('F9 HO appointed January 2025: December 2026 RM3,574.10', () => {
  // 3,130; 1 Jan 2026 x1.07 = 3,349.10, then first increment +225 = 3,574.10
  assert.strictEqual(run({ start: '2025-01-02', grade: 'UD9' }, '2026-12').sal, 3574.1);
});
test('F10 HO appointed July 2025: December 2026 RM3,574.10', () => {
  assert.strictEqual(run({ start: '2025-07-01', grade: 'UD9' }, '2026-12').sal, 3574.1);
});
test('F11 HO appointed January 2026: no phase 2, RM3,130', () => {
  const R = run({ start: '2026-01-02', grade: 'UD9' }, '2026-12');
  assert.strictEqual(R.sal, 3130);
  assert.strictEqual(yr(R, 2026).rev, 0);
});
test('F12 HO appointed July 2026: RM3,130', () => {
  assert.strictEqual(run({ start: '2026-07-01', grade: 'UD9' }, '2026-12').sal, 3130);
});
test('F13 Current grade not reachable from the dates: flagged, no matching prediction', () => {
  const R = run({ start: '2024-01-02', grade: 'UD14' }, '2026-12');
  assert.strictEqual(R.gradeMatches, false);
});
test('F14 Appointed January 2017, gazetted January 2021, estimated pathway: RM8,404.36', () => {
  // UD41 2,947 (2017); 3,172 (2018); Jan 2019 UD44: +225 forward, +250 = 3,647; Jul 2016 n/a; 3,897 (2020);
  // Jan 2021 UD48: +250 forward = 4,147, +270 = 4,417, raised to UD48 minimum 5,211; 5,481 (2022);
  // Jan 2023: +100 = 5,581; UD52: +270 forward = 5,851, +290 = 6,141; Jan 2024 6,431; x1.08 = 6,945.48;
  // Jan 2025 UD14: +290 forward = 7,235.48, +320 = 7,555.48; x1.07 = 8,084.36; +320 = 8,404.36
  const R = run({ start: '2017-01-02', grade: 'UD14', gaz: '2021-01-04' }, '2026-12');
  assert.strictEqual(R.sal, 8404.36);
  assert.ok(R.gradeMatches);
});
test('F15 UD15 from a date you entered, confirmed January 2025 RM12,500: December 2026 RM13,775', () => {
  const R = run({ start: '2012-01-02', grade: 'UD15', gaz: '2016-01-04', gradeFrom: '2024-01-01', salHist: JSON.stringify([{ d: '2025-01', sal: 12500 }]) }, '2026-12');
  assert.strictEqual(R.grade, 'UD15');
  assert.strictEqual(R.sal, 13775); // x1.07 = 13,375; +400 = 13,775
});
test('F16 VK7, confirmed January 2025 RM16,000: KPT phase 2 is 3%, then 9% PGT = RM17,963.20', () => {
  // The audit expected 18,660.80 using 7%; JPA gives Kumpulan Pengurusan Tertinggi 4% and 3% [110]. 16,000 x1.03 = 16,480; +9% (1,483.20) = 17,963.20
  const R = run({ start: '2005-01-03', grade: 'VK7', gaz: '2012-01-02', gradeFrom: '2025-01-01', salHist: JSON.stringify([{ d: '2025-01', sal: 16000 }]) }, '2026-12');
  assert.strictEqual(R.grade, 'VK7');
  assert.strictEqual(R.sal, 17963.2);
});
test('F16b Senior grade with no appointment date is never assumed', () => {
  const R = run({ start: '2005-01-03', grade: 'VK7', gaz: '2012-01-02' }, '2026-12');
  assert.ok(R.invalid);
  assert.ok(R.errors.some(e => /never assumed/.test(e)));
});
test('F17 SSPA not accepted: November 2024 RM5,000 stays RM5,000 in December 2024', () => {
  const R = run({ start: '2018-07-02', grade: 'UD10', h_UD10: '2020-07-01', sspa: 'no', salHist: JSON.stringify([{ d: '2024-11', sal: 5000 }]) }, '2024-12');
  assert.strictEqual(R.sal, 5000);
});
test('F18 Promotion dated later this month is not counted yet', () => {
  const R = run({ start: '2024-12-02', grade: 'UD10', h_UD10: '2026-12-28' }, '2026-12', '2026-12-18');
  assert.strictEqual(R.grade, 'UD9');
  assert.strictEqual(R.promos.length, 0);
  const S = run({ start: '2024-12-02', grade: 'UD10', h_UD10: '2026-12-28' }, '2026-12', '2026-12-28');
  assert.strictEqual(S.grade, 'UD10');
});
test('F19 UD12 confirmed November 2024 RM7,000, July TPG: December 2026 RM8,648.10', () => {
  // x1.08 = 7,560; Jul 2025 +270 = 7,830; x1.07 = 8,378.10; Jul 2026 +270 = 8,648.10
  const R = run({ start: '2016-07-01', grade: 'UD12', h_UD10: '2018-07-02', h_UD12: '2022-07-01', salHist: JSON.stringify([{ d: '2024-11', sal: 7000 }]) }, '2026-12');
  assert.strictEqual(R.sal, 8648.1);
});
test('F20 Promotion dates out of order or before appointment are rejected', () => {
  const R = run({ start: '2012-01-02', grade: 'UD12', h_UD10: '2018-01-01', h_UD12: '2016-01-01' }, '2026-12');
  assert.ok(R.invalid);
  assert.ok(R.errors.some(e => /before your UD44 date/.test(e)));
  const S = run({ start: '2012-01-02', grade: 'UD10', h_UD10: '2011-06-01' }, '2026-12');
  assert.ok(S.invalid);
});
test('F1 Aug 2011 and F2 April 2010: estimated pathway, low confidence, pre-2013 flagged', () => {
  for (const st of ['2011-08-22', '2010-04-01']) {
    const R = run({ start: st, grade: 'UD14', gaz: '2022-11-14' }, '2026-12');
    assert.strictEqual(R.confidence, 'low');
    assert.ok(R.flags.some(f => /Before 2013/.test(f)));
  }
});
