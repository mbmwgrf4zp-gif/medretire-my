// Style names shared by two parts of the page broke the Your path bar and the lump sum chart (fixed in v2.84.1)
const test = require('node:test'), assert = require('node:assert/strict'), I = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8');
test('the progress bar, link button and card link styles do not share a name', () => {
  assert.equal((I.match(/\.phb\{/g) || []).length, 2); assert.ok(!/\.phb\{all:unset/.test(I)); assert.ok(I.includes('.lkb{all:unset')); assert.ok(!/<button[^>]*class="phb"/.test(I));
  assert.ok(!/classList\.add\('go'\)/.test(I)); assert.ok(I.includes('.stack.grown i'));
});
test('eight rings at most, four of them big, everywhere the big ones are drawn', () => {
  assert.ok(I.includes('const RBIG=4,RMAX=8;')); assert.ok(I.includes('c.slice(0,RMAX)')); assert.ok(I.includes('arcs(R.slice(0,RBIG))')); assert.ok(I.includes('const R=lastRings.slice(0,RBIG),c=document')); assert.ok(I.includes('k>=RBIG)return'));
});
test('light and dark: set before drawing, a button in the header, and a way back to the phone setting', () => {
  assert.ok(I.indexOf('medretire-theme') < I.indexOf('<style')); assert.ok(I.includes('id="thB"')); assert.ok(I.includes("['auto','Same as phone']")); assert.ok(!/@media[^{]*prefers-color-scheme/.test(I));
});
test('the iPhone clock strip is re-read after every light or dark change', () => {
  const f = I.slice(I.indexOf('function themePaint()'), I.indexOf('function themeSet(')); assert.ok(f.includes('barNudge()'));
  assert.ok(/position:fixed;top:0;left:0;right:0;height:16px/.test(I)); assert.ok(I.includes('html{background-color:var(--bg)}'));
});
