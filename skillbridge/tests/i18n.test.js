// Run: node tests/i18n.test.js
var i18n = require('../js/i18n.js');
var fails = 0;
function test(name, fn) { try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + e.message); } }
function eq(a, b) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

test('en and ar have identical key sets', function () {
  var en = Object.keys(i18n.dict.en).sort(), ar = Object.keys(i18n.dict.ar).sort();
  eq(en, ar);
});
test('no empty translations', function () {
  ['en', 'ar'].forEach(function (l) {
    Object.keys(i18n.dict[l]).forEach(function (k) { if (!i18n.dict[l][k].trim()) throw new Error(l + ' ' + k + ' empty'); });
  });
});
test('t() fills params and falls back to key', function () {
  i18n.setLang('en');
  eq(i18n.t('top3.gain', { pts: 4.5, n: 2 }), '+4.5 pts across 2 listings');
  eq(i18n.t('no.such.key'), 'no.such.key');
});
test('setLang ar switches text and labels; unknown stays as typed', function () {
  i18n.setLang('ar');
  eq(i18n.t('tab.matches'), 'المطابقات');
  eq(i18n.label('sectors', 'Energy'), 'الطاقة');
  eq(i18n.label('skill', ' power  bi '), 'باور بي آي');
  eq(i18n.label('locations', 'Nizwa'), 'Nizwa');
  eq(i18n.listingTitle({ title: 'X', ar: { title: 'ص' } }), 'ص');
  eq(i18n.listingTitle({ title: 'Custom' }), 'Custom');
  i18n.setLang('en');
  eq(i18n.label('sectors', 'Energy'), 'Energy');
});

console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
