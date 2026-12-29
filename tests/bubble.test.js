const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
test('one speech bubble: the old bottom popup is gone', () => {
  assert.ok(!/class(Name)?=['"]guide|\.guide\b/.test(I)); assert.ok(!I.includes('fxDaily')); assert.ok(I.includes("g.className='sayb'"));
});
test('the bubble closes on any tap, scroll, Escape and page change', () => {
  const f = I.slice(I.indexOf('let SAYB=null'), I.indexOf('let HEADS='));
  for (const s of ["addEventListener('click'", "addEventListener('scroll'", "'Escape'", "addEventListener('hashchange',sayOff)"]) assert.ok(f.includes(s), s);
});
test('every bubble points at something that was tapped', () => {
  assert.ok(!/,null,'(thinking|cheer|sleep|worried|happy)'/.test(I), 'old-style message call'); assert.equal((I.match(/\$\('wzPred'\)\)/g) || []).length, 3);
  assert.ok(!/setTimeout\([^\n]{0,40}[^a-zA-Z]say\(/.test(I));
});
