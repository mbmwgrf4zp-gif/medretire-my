const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const F = new Function(I.slice(I.indexOf('const FACES={'), I.indexOf('const CHR=(')) + ';return FACES')();
test('every face the character can be asked to make exists', () => {
  const D = new Function(I.slice(I.indexOf('const IDLE={'), I.indexOf("let IDL=''")) + ';return IDLE')();
  for (const m of [...Object.keys(D), ...Object.values(D).flat().filter(x => x !== 'hop')]) assert.ok(F[m], m);
  for (const m of I.matchAll(/return\{m:'(\w+)'/g)) assert.ok(F[m[1]], m[1]);
});
test('the rings and the character use the same sizes', () => { assert.ok(I.includes('W=n>3?15:18,g=n>3?5:6,R=') && I.includes('W=n>3?15:18,g=n>3?5:6,hole=')); });
test('the character fits inside the innermost ring', () => {
  const midW = new Function('RBIG', I.slice(I.indexOf('function midW('), I.indexOf('function perch(')) + ';return midW')(4);
  for (const n of [1, 2, 3, 4, 8]) { const k = Math.min(4, n), W = k > 3 ? 15 : 18, hole = 2 * (118 - W - (k - 1) * (W + (k > 3 ? 5 : 6))); assert.ok(midW(n) / 100 * 260 <= hole, String(n)); }
});
test('it stays still with Reduce Motion on, and never moves under an open bubble', () => {
  const f = I.slice(I.indexOf('function idle(){'), I.indexOf('idle();\n')); assert.ok(f.includes('REDM()') && f.includes('SAYB') && f.includes('document.hidden'));
});
