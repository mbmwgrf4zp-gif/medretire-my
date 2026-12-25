// Short hospital names in Your path (v2.84.2)
const test = require('node:test'), assert = require('node:assert/strict'), I = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8');
const src = [/const facN=.*\n/, /const FSH=.*\n/, /function facShort[\s\S]*?\n(?=function facFind)/].map(r => r.exec(I)[0]).join(''), facShort = new Function(src + 'return facShort')();
test('short forms', () => {
  for (const [n, s] of [['Hospital Universiti Sains Malaysia', 'HUSM'], ['Hospital Sultanah Nur Zahirah, Kuala Terengganu', 'HSNZ'], ['Hospital Raja Perempuan Zainab II, Kota Bharu', 'HRPZ II'], ['Hospital Selayang', 'Hosp. Selayang'], ['Hospital Kuala Lumpur', 'HKL'], ['Hospital Queen Elizabeth II', 'HQE II'], ['Hospital Sultan Abdul Aziz Shah (HSAAS)', 'HSAAS'], ["Hospital Tuanku Ja'afar, Seremban", 'HTJ'], ['Klinik Kesihatan Bangi', 'KK Bangi'], ['My clinic', 'My clinic'], ['', '']]) assert.equal(facShort(n), s);
});
