// Style names shared by two parts of the page broke the Your path bar and the lump sum chart (fixed in v2.84.1)
const test = require('node:test'), assert = require('node:assert/strict'), I = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8');
test('the progress bar, link button and card link styles do not share a name', () => {
  assert.equal((I.match(/\.phb\{/g) || []).length, 2); assert.ok(!/\.phb\{all:unset/.test(I)); assert.ok(I.includes('.lkb{all:unset')); assert.ok(!/<button[^>]*class="phb"/.test(I));
  assert.ok(!/classList\.add\('go'\)/.test(I)); assert.ok(I.includes('.stack.grown i'));
});
