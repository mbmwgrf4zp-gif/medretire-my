const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
test('Your service: four tabs, each with its own panel, Claims first', () => {
  const seg = I.slice(I.indexOf('id="svSeg"'), I.indexOf('</div>', I.indexOf('id="svSeg"')));
  assert.deepEqual([...seg.matchAll(/data-p="(\w+)"/g)].map(m => m[1]), ['svo', 'svl', 'svx', 'svd']);
  for (const p of ['svo', 'svl', 'svx', 'svd']) assert.equal(I.split(`id="p-${p}"`).length, 2, p);
  assert.ok(/data-p="svx" hidden/.test(seg));
});
test('Your service always opens on this month\'s claims', () => { assert.ok(I.includes("SVM=SVLY=SVCY=SVXY=PBO=CGY=null;SVD={};MKD=null;XE=-1;segSel('svSeg','svo')")); });
test('no old accordion left behind', () => { for (const s of ['svOpen(', 'data-svo=', "$('svlT')", "$('svLv')", "$('svCpd')"]) assert.ok(!I.includes(s), s); });
test('every ring that links to Your service names a real tab', () => { for (const m of I.slice(I.indexOf('const RSRC='), I.indexOf('function ringGo(')).matchAll(/,'(sv\w)'\]/g)) assert.ok(I.includes(`id="p-${m[1]}"`), m[1]); });
test('the wrong-rate warning keeps its title on Home and drops it only inside the fold', () => { assert.equal((I.match(/rateHTML\(true\)/g) || []).length, 1); assert.ok(I.includes("${bare?'':`<b>${R.length===1?")); });
const LY = new Function(I.slice(I.indexOf('function leaveYears('), I.indexOf('\n', I.indexOf('function leaveYears('))) + ';return leaveYears')();
test('Leave: earlier years stay reachable after 1 January', () => { assert.deepEqual(LY({ leave: [{ d: '2026-08-10' }], ent: {}, hr: { 2026: { tk: 26 } } }, 2027), [2026, 2027]); });
test('Leave: numbers copied without dates also keep their year', () => { assert.deepEqual(LY({ leave: [], ent: { 2025: { ent: 25 } } }, 2027), [2025, 2027]); });
test('Leave: only this year when nothing is logged', () => { assert.deepEqual(LY({ leave: [], ent: {} }, 2027), [2027]); });
test('Leave: saving an earlier year never clears the GCR total', () => { assert.ok(I.includes("$('hrGcr')?q('hrGcr'):bankSum()")); });
test('every script inside index.html parses', () => { const S = [...I.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*json)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]); assert.ok(S.length); for (const s of S) new (require('node:vm').Script)(s); });
