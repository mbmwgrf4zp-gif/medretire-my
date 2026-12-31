const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), M = require('../engine.js');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), P = (d, pts) => ({ d, pts });
test('CPD: points do not reset on 1 January', () => { const L = [P('2026-07-01', 12), P('2026-12-31', 8)]; assert.equal(M.cpdSum(L, M.cpdCycle('2026-12-31')), 20); assert.equal(M.cpdSum(L, M.cpdCycle('2027-01-01')), 20); });
test('CPD: both ends of the cycle count, the days outside do not', () => { assert.equal(M.cpdSum([P('2026-06-30', 1), P('2026-07-01', 2), P('2027-06-30', 4), P('2027-07-01', 8)], M.cpdCycle('2027-01-01')), 6); });
test('CPD: half points add up, empty list is zero', () => { assert.equal(M.cpdSum([P('2026-08-01', .1), P('2026-08-02', .2)], M.cpdCycle('2026-08-03')), .3); assert.equal(M.cpdSum(null, M.cpdCycle('2026-08-03')), 0); });
test('CPD: earlier cycles stay reachable and the current one is always there', () => { assert.deepEqual(M.cpdCycles([P('2025-03-01', 3), P('2026-08-01', 2)], '2027-01-01'), [2024, 2026]); assert.deepEqual(M.cpdCycles([], '2027-07-01'), [2027]); });
test('CPD: the calendar-year ring is gone and saved ones become APC points, once', () => {
  assert.ok(!I.includes('Brain gains') && !I.includes('cpdTarget'));
  const s = I.indexOf('function ringCfg('), f = new Function('RMAX', 'ringDefaults', I.slice(s, I.indexOf('const span=', s)) + ';return ringCfg')(8, () => 'def');
  const g = a => f({ ringsCfg: JSON.stringify(a) }).map(x => x.t + x.col);
  assert.deepEqual(g([{ t: 'oc', col: 'pink' }, { t: 'cpd', col: 'blue', g: 30 }]), ['ocpink', 'apcblue']); assert.deepEqual(g([{ t: 'cpd', col: 'blue' }, { t: 'apc', col: 'red' }]), ['apcred']); assert.deepEqual(g([{ t: 'cpd', col: 'a' }, { t: 'cpd', col: 'b' }]), ['apca']); assert.equal(f({}), 'def');
});
test('CPD: a ring config with only the old ring never ends up empty', () => { assert.ok(I.includes("{t:'apc',col:x.col,g:''}")); });
test('CPD: tapping the APC points ring opens the CPD page', () => { assert.ok(I.includes("if((R.type==='apc'||") && I.includes("apc:['Your service','svd']")); });
