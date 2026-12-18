// Historical salary reconstruction (v2.28). Expected values are worked by hand from SOURCES rows 105 to 107; profiles are synthetic.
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

test('Specialist appointed Aug 2011, gazetted Nov 2022, assessed Dec 2026 (synthetic profile)', () => {
  const v = { start: '2011-08-22', grade: 'UD14', gaz: '2022-11-14' };
  const R = MR.reconstruct(v, at('2026-12'));
  assert.deepStrictEqual(R.promos.map(p => p.g), ['UD10', 'UD12', 'UD13', 'UD14']); // UD41 to 44, 48, 52, 54
  assert.ok(R.gradeMatches);
  assert.strictEqual(R.tpg, 9); // promoted Oct to Dec 2022, so increments each 1 October
  assert.ok(R.flags.some(f => /Before 2013/.test(f)), 'pre-2013 tables are flagged, not guessed');
  assert.ok(R.flags.some(f => /estimated/.test(f)), 'promotion dates not entered are flagged as estimates');
  assert.ok(R.rows.every(r => r.status === 'estimated'));
});

test('SSPA arithmetic from a confirmed salary (synthetic figures)', () => {
  // Confirmed Dec 2025 9,000: x1.07 = 9,630 on 1 Jan 2026, + KGT 320 = 9,950.
  const v = { start: '2011-08-22', grade: 'UD14', gaz: '2022-11-14', salHist: JSON.stringify([{ d: '2025-12', sal: 9000 }]) };
  assert.strictEqual(MR.reconstruct(v, at('2026-12')).sal, 9950);
  // Confirmed Nov 2024 8,000: x1.08 = 8,640, + 320 = 8,960, x1.07 = 9,587.20, + 320 = 9,907.20.
  const w = { start: '2011-08-22', grade: 'UD14', gaz: '2022-11-14', salHist: JSON.stringify([{ d: '2024-11', sal: 8000 }]) };
  assert.strictEqual(MR.reconstruct(w, at('2026-12')).sal, 9907.2);
});

test('Entered promotion dates are used and are not flagged as estimates', () => {
  const v = { start: '2011-08-22', grade: 'UD14', gaz: '2022-11-14', h_UD10: '2013-09', h_UD12: '2016-06', h_UD13: '2020-06', h_UD14: '2022-11' };
  const R = MR.reconstruct(v, at('2026-12'));
  assert.deepStrictEqual(R.promos.map(p => [p.g, p.i, p.est]), [['UD10', at('2013-09'), false], ['UD12', at('2016-06'), false], ['UD13', at('2020-06'), false], ['UD14', at('2022-11'), false]]);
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

test('RM60 in November 2024 becomes RM69.34 by 2026 through both SSPA phases (synthetic figures)', () => {
  // 60 x 1.08 x 1.07 = 69.34. 8,000 gives 9,907.20; 8,060 gives 8,704.80 + 320 = 9,024.80, x1.07 = 9,656.54, + 320 = 9,976.54.
  const v = s => ({ start: '2011-08-22', grade: 'UD14', gaz: '2022-11-14', salHist: JSON.stringify([{ d: '2024-11', sal: s }]) });
  assert.strictEqual(MR.reconstruct(v(8000), at('2026-12')).sal, 9907.2);
  assert.strictEqual(MR.reconstruct(v(8060), at('2026-12')).sal, 9976.54);
});
