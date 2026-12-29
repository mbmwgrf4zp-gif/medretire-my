const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const mk = (L, ent, v) => new Function('loadLog', 'entFor', 'OCK', I.slice(I.indexOf('function ringTarget('), I.indexOf('const ringLogged=')) + ';return ringTarget')(() => L, () => ({ n: ent }), ['aw', 'ae']);
const yr = new Date().getFullYear();
test('leave ring: the entitlement and carried-forward days in Your service', () => {
  assert.equal(mk({ ent: { [yr]: { cf: '3' } } }, 30)('leave', {}), 33); assert.equal(mk({ ent: {} }, 0)('leave', {}), 0);
});
test('CPD and call rings: the page target, or 0 when the page has none', () => {
  assert.equal(mk({ ent: {}, cpdTarget: '30' }, 0)('cpd', {}), 30); assert.equal(mk({ ent: {} }, 0)('cpd', {}), 0);
  assert.equal(mk({ ent: {} }, 0)('oc', { c_oc: true, oc_aw: '3', oc_ae: '1' }), 4); assert.equal(mk({ ent: {} }, 0)('oc', { c_oc: false, oc_aw: '3' }), 0);
});
test('a page target wins over a number typed in the ring', () => { assert.ok(I.includes('const g=ringTarget(c.t,v)||+c.g||0')); assert.ok(I.includes('g=+v.retGoal||o.g||0')); });
test('the GCR ring uses the same rule as the estimate', () => { assert.ok(I.includes('Math.max(+v.gcr||0,LG.bank.reduce')); });
