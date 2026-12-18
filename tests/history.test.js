// Test 26 and the historical salary reconstruction (v2.28). Expected values are worked by hand from SOURCES rows 105 to 107.
const test = require('node:test'), assert = require('node:assert');
const MR = require('../engine.js');
const at = s => MR.idxOf(s);
const dec = (R, y) => R.rows.find(r => r.year === y).basic;

test('Hand-worked UD41 to UD44 path through SSPA phases 1 and 2', () => {
  // Jan 2014 UD41 2,947. Jan 2015 +225 = 3,172. Jan 2016 promotion on the TPG: +225 brought forward = 3,397, then +250 = 3,647.
  // 1 Jul 2016 PP 1/2016: 3,647 is above the UD44 minimum, so +1 KGT = 3,897. +250 each Jan to 5,397 (2022).
  // 1 Jan 2023 PP 2/2022 +100 = 5,497, then +250 = 5,747. Jan 2024 5,997. 1 Dec 2024 x1.08 = 6,476.76. Jan 2025 6,726.76.
  // 1 Jan 2026 x1.07 = 7,197.63, then +250 = 7,447.63.
  const R = MR.reconstruct({ start: '2014-01-01', grade: 'UD10', h_UD10: '2016-01' }, at('2026-12'));
  assert.strictEqual(dec(R, 2015), 3172);
  assert.strictEqual(dec(R, 2016), 3897);
  assert.strictEqual(dec(R, 2023), 5747);
  assert.strictEqual(dec(R, 2024), 6476.76);
  assert.strictEqual(dec(R, 2025), 6726.76);
  assert.strictEqual(R.sal, 7447.63);
  assert.ok(R.gradeMatches);
});

test('SSPA is never applied before 1 December 2024', () => {
  const R = MR.reconstruct({ start: '2014-01-01', grade: 'UD10', h_UD10: '2016-01' }, at('2026-12'));
  for (const r of R.rows) if (r.year < 2024) { assert.ok(!r.events.some(e => /SSPA/.test(e))); assert.strictEqual(r.era, 'SSM'); assert.match(r.grade, /^UD4/); }
  assert.strictEqual(R.rows.find(r => r.year === 2024).rev, 479.76); // 5,997 x 8%
});

test('RM240 instead of 8% when the salary is RM3,000 or less', () => {
  // Mar 2024 UD41 2,947. 1 Dec 2024 +240 = 3,187. First increment Jan 2025 +225 = 3,412. 1 Jan 2026 x1.07 = 3,650.84, +225 = 3,875.84.
  const R = MR.reconstruct({ start: '2024-03-01', grade: 'UD9' }, at('2026-12'));
  assert.strictEqual(dec(R, 2024), 3187);
  assert.strictEqual(R.sal, 3875.84);
});

test('A confirmed salary replaces the estimate and later years recalculate', () => {
  // Confirmed 5,000 in Dec 2020. 2021 5,250; 2022 5,500; Jan 2023 +100 +250 = 5,850; 2024 6,100. x1.08 = 6,588. 2025 6,838. x1.07 = 7,316.66, +250 = 7,566.66.
  const R = MR.reconstruct({ start: '2014-01-01', grade: 'UD10', h_UD10: '2016-01', salHist: JSON.stringify([{ d: '2020-12', sal: 5000 }]) }, at('2026-12'));
  assert.strictEqual(R.rows.find(r => r.year === 2020).status, 'confirmed');
  assert.strictEqual(R.rows.find(r => r.year === 2021).status, 'estimated');
  assert.strictEqual(R.sal, 7566.66);
});

test('Test 26: first appointment 16 Sep 2011, gazetted 21 Mar 2023, assessed Dec 2026', () => {
  const v = { start: '2011-09-16', grade: 'UD14', gaz: '2023-03-21' };
  const R = MR.reconstruct(v, at('2026-12'));
  assert.deepStrictEqual(R.promos.map(p => p.g), ['UD10', 'UD12', 'UD13', 'UD14']); // UD41 to 44, 48, 52, 54
  assert.ok(R.gradeMatches);
  assert.strictEqual(R.tpg, 0); // promoted Jan to Mar 2023, so increments each 1 January
  assert.ok(R.flags.some(f => /Before 2013/.test(f)), 'pre-2013 tables are flagged, not guessed');
  assert.ok(R.flags.some(f => /estimated/.test(f)), 'promotion dates not entered are flagged as estimates');
  assert.ok(R.rows.every(r => r.status === 'estimated'));
});

test('Test 26 payslip arithmetic: a confirmed Dec 2025 salary of RM9,231.08 gives the recorded RM10,197.26', () => {
  // 31 Dec 2025 9,231.08 x 1.07 = 9,877.26 (phase 2), then the 1 Jan 2026 KGT of 320 = 10,197.26.
  // 9,231.08 = 8,251.00 x 1.08 + 320, so the payslip implies RM8,251.00 on 30 Nov 2024. This only checks the SSPA arithmetic;
  // it does not show the payslip belongs to this career (see the Test 26 report).
  const v = { start: '2011-09-16', grade: 'UD14', gaz: '2023-03-21', salHist: JSON.stringify([{ d: '2025-12', sal: 9231.08 }]) };
  assert.strictEqual(MR.reconstruct(v, at('2026-12')).sal, 10197.26);
  const w = { start: '2011-09-16', grade: 'UD14', gaz: '2023-03-21', salHist: JSON.stringify([{ d: '2024-11', sal: 8251 }]) };
  assert.strictEqual(MR.reconstruct(w, at('2026-12')).sal, 10197.26);
});

test('Entered promotion dates are used and are not flagged as estimates', () => {
  const v = { start: '2011-09-16', grade: 'UD14', gaz: '2023-03-21', h_UD10: '2013-09', h_UD12: '2016-06', h_UD13: '2020-06', h_UD14: '2023-03' };
  const R = MR.reconstruct(v, at('2026-12'));
  assert.deepStrictEqual(R.promos.map(p => [p.g, p.i, p.est]), [['UD10', at('2013-09'), false], ['UD12', at('2016-06'), false], ['UD13', at('2020-06'), false], ['UD14', at('2023-03'), false]]);
  assert.ok(!R.flags.some(f => /estimated from the standard/.test(f)));
});

test('Not opted for SSPA: SSM tables continue after November 2024 with no phase adjustments', () => {
  // As the hand-worked UD44 path to Jan 2024 (5,997), then SSM KGT 250 each January: 6,247 (2025), 6,497 (2026).
  const R = MR.reconstruct({ start: '2014-01-01', grade: 'UD10', h_UD10: '2016-01', sspa: 'no' }, at('2026-12'));
  assert.strictEqual(dec(R, 2024), 5997);
  assert.strictEqual(R.sal, 6497);
  assert.ok(R.rows.every(r => r.era === 'SSM' && !r.events.some(e => /SSPA/.test(e))));
  assert.strictEqual(R.rows.at(-1).grade, 'UD44');
  assert.ok(R.flags.some(f => /did not opt for SSPA/.test(f)));
});

test('Test 26: the RM69.34 gap equals RM60 on 30 Nov 2024 carried through both SSPA phases', () => {
  // 10,197.26 - 10,127.92 = 69.34 = 60 x 1.08 x 1.07. Both figures come from whole-ringgit November 2024 salaries (8,251 and 8,191).
  const v = s => ({ start: '2011-09-16', grade: 'UD14', gaz: '2023-03-21', salHist: JSON.stringify([{ d: '2024-11', sal: s }]) });
  assert.strictEqual(MR.reconstruct(v(8251), at('2026-12')).sal, 10197.26);
  assert.strictEqual(MR.reconstruct(v(8191), at('2026-12')).sal, 10127.92);
});
