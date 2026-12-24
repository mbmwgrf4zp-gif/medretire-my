// Roster days: locum, FPP and Saturday surgery on the calendar (v2.66)
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../engine.js'), T = require('../tax.js');
const TD = '2026-12-23', loc = (d, o) => ({ d, k: 'loc', place: 'Klinik A', h: 5, rate: 40, ...o });
test('locum amount: fixed amount, hours by rate, or not known yet', () => {
  assert.equal(M.rosterAmt({ flat: 300, h: 5, rate: 40 }), 300); assert.equal(M.rosterAmt({ h: 5, rate: 40 }), 200); assert.equal(M.rosterAmt({ h: 5 }), null);
});
test('one claim per month and place; planned days and today do not count; running twice changes nothing', () => {
  const L = { xt: [loc('2026-12-06'), loc('2026-12-20', { place: ' klinik  a' }), loc('2026-12-20', { place: 'Klinik B', flat: 500 }), loc(TD), loc('2026-12-27'), loc('2026-11-01')] };
  assert.equal(M.rosterSync(L, TD).changed, true);
  assert.deepEqual(L.xcl.map(c => [c.m, c.note, c.amt]), [['2026-12', 'Klinik A', 400], ['2026-12', 'Klinik B', 500], ['2026-11', 'Klinik A', 200]]);
  assert.equal(M.rosterSync(L, TD).changed, false);
  M.rosterSync(L, '2026-12-28'); assert.equal(L.xcl[0].amt, 800);
});
test('a claim typed by hand for that month is never doubled without asking', () => {
  const L = { xt: [loc('2026-12-06')], xcl: [{ k: 'loc', m: '2026-12', note: 'Klinik A', amt: 200, pay: [] }] };
  const r = M.rosterSync(L, TD); assert.equal(r.pending.length, 1); assert.equal(L.xcl.length, 1);
  L.xck[r.pending[0].g.ck] = 'sep'; M.rosterSync(L, TD); assert.equal(L.xcl.length, 2);
});
test('typed amounts, payments and removed claims are respected', () => {
  const L = { xt: [loc('2026-12-06')] }; M.rosterSync(L, TD);
  L.xcl[0].own = 1; L.xcl[0].amt = 999; M.rosterSync(L, TD); assert.equal(L.xcl[0].amt, 999);
  const P = { xt: [loc('2026-12-06')] }; M.rosterSync(P, TD); P.xcl[0].pay.push({ rcv: 50, d: TD }); P.xt = []; M.rosterSync(P, TD); assert.equal(P.xcl.length, 1);
  const Q = { xt: [loc('2026-12-06')] }; M.rosterSync(Q, TD); Q.xt = []; M.rosterSync(Q, TD); assert.equal(Q.xcl.length, 0);
  const R = { xt: [loc('2026-12-06')], xcl: [], xck: { [M.rosterKey('2026-12', 'Klinik A')]: 'off' } }; M.rosterSync(R, TD); assert.equal(R.xcl.length, 0);
});
test('a claim with no amount yet does not wipe the yearly locum estimate', () => {
  const v = { incY: 2026, inc_loc: 20000, xcl: [{ k: 'loc', m: '2026-12', amt: '', pay: [] }] };
  assert.equal(T.otherIncome(v, 2026).loc, 20000); assert.equal(T.otherIncome({ ...v, xcl: [{ ...v.xcl[0], amt: 300 }] }, 2026).loc, 300);
});
test('Saturday hours add up from days worked only', () => {
  const xt = [{ d: '2026-12-05', k: 'ss', h: 5 }, { d: '2026-12-19', k: 'ss', h: 4.5 }, { d: '2026-12-26', k: 'ss', h: 5 }];
  assert.equal(M.rosterSsHours(xt, '2026-12', TD), 9.5); assert.equal(M.rosterSsHours(xt, '2026-11', TD), 0);
});
test('clash warnings, across month ends and in both directions', () => {
  const L = { calls: [{ d: '2026-12-31' }], leave: [{ d: '2026-12-24', to: '2026-12-26' }], xt: [loc('2027-01-10'), { d: '2027-01-16', k: 'ss' }] }, c = (k, d) => M.rosterClash(k, [d], L).map(x => x.w);
  assert.deepEqual(c('loc', '2026-12-31'), ['oncall']); assert.deepEqual(c('loc', '2027-01-01'), ['postcall']); assert.deepEqual(c('loc', '2026-12-25'), ['leave']);
  assert.deepEqual(c('ss', '2026-12-26'), ['leave']); assert.deepEqual(c('ss', '2026-12-31'), []); assert.deepEqual(c('fpp', '2026-12-25'), []);
  assert.deepEqual(c('call', '2027-01-09'), ['locumnext']); assert.deepEqual(c('call', '2027-01-10'), ['locum']); assert.deepEqual(c('leave', '2027-01-16'), ['surgery']);
});
test('a partly entered roster for a month ahead keeps the usual on-call estimate', () => {
  const v = { status: 'MO', c_oc: true, oc_aw: 4, ocEnd: 60, dob: '1990-01-01' }, i = M.idxOf('2027-01'), plan = M.onCall(i + 1, v);
  assert.ok(plan > 0); assert.equal(M.onCall(i + 1, { ...v, ocLog: { [i]: { aw: 1 } }, ocOpen: i - 1 }), plan);
  assert.ok(M.onCall(i + 1, { ...v, ocLog: { [i]: { aw: 6 } }, ocOpen: i - 1 }) > plan);
  assert.ok(M.onCall(i + 1, { ...v, ocLog: { [i]: { aw: 1 } }, ocOpen: null }) < plan);
});

const ICSLOG = { calls: [{ d: '2026-12-10', k: 'aw', place: 'HKL' }, { d: '2026-12-31', k: 'aw' }, { d: '2026-12-10', k: 'pw' }, { d: '2027-01-02', k: 'ae' }], leave: [{ d: '2026-12-30', to: '2027-01-02', t: 'mc', n: 3, ap: true }, { d: '2026-12-14', to: '2026-12-14', t: 'al', ap: false }], xt: [{ d: '2026-12-12', k: 'loc', place: 'Klinik A', rate: 50 }] };
test('calendar file: whole-day events end the day after, across a year end', () => {
  const o = require('../engine.js').rosterICS(ICSLOG, '2026-12-01', '2026-12-31', new Date('2026-12-24T02:00:00Z'));
  assert.equal(o.items.length, 6); // 3 calls, 2 leave, 1 locum; the January call is left out
  assert.match(o.ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\nSUMMARY:On call/);
  assert.match(o.ics, /DTSTART;VALUE=DATE:20261230\r\nDTEND;VALUE=DATE:20270103\r\nSUMMARY:Leave\r\n/);
  assert.match(o.ics, /SUMMARY:Leave \(planned\)/);
  assert.equal(o.ics.split('BEGIN:VEVENT').length, o.ics.split('END:VEVENT').length); assert.ok(o.ics.endsWith('END:VCALENDAR\r\n')); assert.ok(!/[^\r]\n/.test(o.ics));
});
test('calendar file: IDs are unique and stay the same, and the sequence grows', () => {
  const R = require('../engine.js').rosterICS, a = R(ICSLOG, '2026-12-01', '2026-12-31', new Date('2026-12-24T02:00:00Z')), b = R(ICSLOG, '0000-01-01', '9999-12-31', new Date('2026-12-25T02:00:00Z')), ids = a.items.map(x => x.id), sq = x => +/SEQUENCE:(\d+)/.exec(x.ics)[1];
  assert.equal(new Set(ids).size, ids.length); assert.ok(ids.every(i => b.items.some(x => x.id === i))); assert.ok(sq(b) > sq(a)); assert.ok(sq(b) < 2 ** 31);
});
test('calendar file: no hospital, clinic, leave type or money, and bad records are skipped', () => {
  const R = require('../engine.js').rosterICS, o = R(ICSLOG, '0000-01-01', '9999-12-31', new Date('2026-12-24T02:00:00Z'));
  assert.ok(!/HKL|Klinik|RM|medical|MC\b|50/.test(o.ics.replace(/^(DT|UID|SEQ|LAST).*$/gm, '')));
  assert.equal(R({ calls: [{ d: '' }, {}], leave: [{ d: null }], xt: [{ d: '2026-12-01', k: 'zz' }] }, '0000-01-01', '9999-12-31').items.length, 0); assert.equal(R(null, '0000-01-01', '9999-12-31').items.length, 0);
});

test('extended hours add up from days worked only, apart from Saturday surgery', () => {
  const xt = [{ d: '2026-12-02', k: 'xh', h: 4 }, { d: '2026-12-09', k: 'xh', h: 3.5 }, { d: '2026-12-30', k: 'xh', h: 4 }, { d: '2026-12-05', k: 'ss', h: 5 }, { d: '2026-12-10', k: 'xh' }];
  assert.equal(M.rosterHours(xt, 'xh', '2026-12', '2026-12-24'), 7.5); assert.equal(M.rosterHours(xt, 'ss', '2026-12', '2026-12-24'), 5); assert.equal(M.rosterSsHours(xt, '2026-12', '2026-12-24'), 5);
  assert.equal(M.clinClaims({ xh: 7.5, ss: 5 }, 'SP'), 600 + 1000);
});
test('extended hours clash with calls, the day after a call, and leave, in both directions', () => {
  const L = { calls: [{ d: '2026-12-31' }], leave: [{ d: '2026-12-24', to: '2026-12-26' }], xt: [{ d: '2027-01-10', k: 'xh', h: 4 }] }, c = (k, d) => M.rosterClash(k, [d], L).map(x => x.w);
  assert.deepEqual(c('xh', '2026-12-31'), ['oncall']); assert.deepEqual(c('xh', '2027-01-01'), ['postcall']); assert.deepEqual(c('xh', '2026-12-25'), ['leave']); assert.deepEqual(c('xh', '2026-12-20'), []);
  assert.deepEqual(c('call', '2027-01-10'), ['xh']); assert.deepEqual(c('call', '2027-01-09'), ['xhnext']); assert.deepEqual(c('leave', '2027-01-10'), ['xh']);
});
test('extended hours go into the calendar file without the clinic name', () => {
  const o = M.rosterICS({ xt: [{ d: '2026-12-02', k: 'xh', h: 4, place: 'KK Bandar' }] }, '2026-12-01', '2026-12-31');
  assert.match(o.ics, /SUMMARY:Extended hours\r\n/); assert.ok(!/Bandar/.test(o.ics)); assert.equal(o.items[0].id, 'xh-2026-12-02');
});

const LGLOG = { calls: [{ d: '2025-12-31', k: 'aw' }, { d: '2026-01-10', k: 'ae' }, { d: '2026-01-10', k: 'pe' }, { d: '2026-03-01', k: 'aw' }, { d: '2026-12-28', k: 'aw' }], leave: [{ d: '2026-02-02', to: '2026-02-03', n: 2 }, { d: '2026-01-29', to: '2026-02-03', n: 4 }, { d: '2026-05-01', to: '2026-05-01', n: 1, ap: false }], xt: [{ d: '2026-01-07', k: 'xh', h: 4 }, { d: '2026-01-14', k: 'xh', h: 3.5 }, { d: '2026-02-01', k: 'loc' }], notes: [{ d: '2026-03-03', t: 'First solo' }, { d: '2026-04-01', t: '  ' }] };
test('legacy counts only days that have come, and the years add up to the totals', () => {
  const g = M.legacy(LGLOG, '2026-12-24');
  assert.equal(g.tot.calls, 4); assert.equal(g.tot.we, 2); assert.equal(g.first, '2025-12-31'); assert.deepEqual(g.years.map(y => y.y), ['2026', '2025']);
  for (const k of Object.keys(g.tot)) { assert.equal(g.years.reduce((t, y) => t + y[k], 0), g.tot[k], k); g.years.forEach(y => assert.equal(y.months.reduce((t, m) => t + m[k], 0), y[k], k + y.y)); }
  assert.deepEqual(g.busy, { m: '2026-01', n: 2 }); assert.equal(g.gap.n, 50); assert.equal(g.hours.xh, 7.5); assert.equal(g.tot.loc, 1); assert.equal(g.notes.length, 1);
});
test('legacy leave: typed days in one month, weekdays across months, planned and future leave left out', () => {
  const g = M.legacy(LGLOG, '2026-12-24'), m = Object.fromEntries(g.years[0].months.map(x => [x.m, x.leave]));
  assert.equal(m['2026-01'], 2); assert.equal(m['2026-02'], 2 + 2); assert.equal(m['2026-05'], undefined); assert.equal(g.tot.leave, 6);
  assert.equal(M.legacy({ leave: [{ d: '2026-12-23', to: '2026-12-31', n: 7 }] }, '2026-12-24').tot.leave, 2);
});
test('legacy with an empty, missing or damaged log does not fail', () => {
  for (const L of [null, {}, { calls: [{}, { d: 'x' }], leave: [{ d: null }], xt: [{ k: 'loc' }], notes: [{}] }]) { const g = M.legacy(L, '2026-12-24'); assert.equal(g.tot.calls, 0); assert.equal(g.gap, null); assert.equal(g.busy, null); assert.deepEqual(g.years, []); }
});
test('legacy: call marks over 30 years of calls, quickly, and the nth day of service', () => {
  const calls = []; for (let y = 1996; y < 2026; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 6; d++) calls.push({ d: `${y}-${String(m).padStart(2, '0')}-0${d}`, k: 'aw' });
  const t = Date.now(), g = M.legacy({ calls }, '2026-12-24'); assert.ok(Date.now() - t < 500); assert.equal(g.tot.calls, 2160); assert.equal(g.marks.at(-1).n, 2000); assert.equal(g.marks.at(-1).d, calls[1999].d); assert.equal(g.years.length, 30);
  assert.equal(M.nthDay('2012-02-01', 1), '2012-02-01'); assert.equal(M.nthDay('2012-02-01', 30), '2012-03-01'); const [y, m, d] = M.nthDay('2012-02-01', 5000).split('-').map(Number); assert.equal(M.dayOfService('2012-02-01', { y, m, d }), 5000);
});
