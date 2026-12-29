const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
test('Your service: four tabs, each with its own panel, Claims first', () => {
  const seg = I.slice(I.indexOf('id="svSeg"'), I.indexOf('</div>', I.indexOf('id="svSeg"')));
  assert.deepEqual([...seg.matchAll(/data-p="(\w+)"/g)].map(m => m[1]), ['svo', 'svl', 'svx', 'svd']);
  for (const p of ['svo', 'svl', 'svx', 'svd']) assert.equal(I.split(`id="p-${p}"`).length, 2, p);
  assert.ok(/data-p="svx" hidden/.test(seg));
});
test('Your service always opens on this month\'s claims', () => { assert.ok(I.includes("SVM=null;SVD={};MKD=null;XE=-1;segSel('svSeg','svo')")); });
test('no old accordion left behind', () => { for (const s of ['svOpen(', 'data-svo=', "$('svlT')", "$('svLv')", "$('svCpd')"]) assert.ok(!I.includes(s), s); });
test('every ring that links to Your service names a real tab', () => { for (const m of I.slice(I.indexOf('const RSRC='), I.indexOf('function ringGo(')).matchAll(/,'(sv\w)'\]/g)) assert.ok(I.includes(`id="p-${m[1]}"`), m[1]); });
test('the wrong-rate warning keeps its title on Home and drops it only inside the fold', () => { assert.equal((I.match(/rateHTML\(true\)/g) || []).length, 1); assert.ok(I.includes("${bare?'':`<b>${R.length===1?")); });
