const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js');
const day = (y, k) => new Date(Date.UTC(y, 0, 1 + k)).toISOString().slice(0, 10), log = { calls: Array.from({ length: 252 }, (_, k) => ({ d: day(2022, k * 7), k: 'aw' })), notes: [{ d: '2023-05-01', t: 'Good team' }] };
const T = '2026-12-29', S = (o, L = log) => M.story(M.legacy(L, T), Object.assign({ calls: (L.calls || []).map(c => c.d), today: T }, o)), items = (Y, k) => Y.flatMap(z => z.items).filter(x => x.k === k);
test('story: newest year first, calls add up to the log', () => { const Y = S({}); assert.deepEqual(Y.map(z => z.y), [...Y.map(z => z.y)].sort().reverse()); assert.equal(Y.reduce((t, z) => t + z.calls, 0), 252); });
test('story: call milestones without old calls have real dates', () => { const c = items(S({}), 'call'); assert.deepEqual(c.map(x => x.t).sort(), ['100th call', '250th call']); assert.equal(c.find(x => x.t === '100th call').d, log.calls[99].d); assert.ok(!c[0].about); });
test('story: old calls shift the milestones and mark them as estimates; those passed before the log are left out', () => {
  const c = items(S({ old: 300 }), 'call'); assert.deepEqual(c.map(x => x.t), ['500th call']); assert.equal(c[0].d, log.calls[199].d); assert.ok(c[0].about);
});
test('story: every 1,000 days, and nothing after today', () => { const Y = S({ start: '2011-10-16', events: [{ d: '2011-10-16', t: 'First day' }, { d: '2027-02', t: 'Later' }] }); assert.deepEqual(items(Y, 'day').map(x => x.t), ['Day 5,000', 'Day 4,000', 'Day 3,000', 'Day 2,000', 'Day 1,000']); assert.equal(items(Y, 'day')[4].d, M.nthDay('2011-10-16', 1000)); assert.equal(Y.at(-1).y, '2011'); assert.ok(!items(Y, 'step').some(x => x.t === 'Later')); });
test('story: words stay with their year, and this month counts as now', () => { const Y = S({ events: [{ d: '2026-12', t: 'Moved' }] }); assert.equal(Y.find(z => z.y === '2023').notes.length, 1); assert.equal(items(Y, 'step').length, 1); });
test('story: an empty log gives an empty story', () => { assert.deepEqual(S({}, {}), []); });
