// Run: node tests/store.test.js
var store = require('../js/store.js');
var fails = 0;
function test(name, fn) { try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function mock() { var d = {}; return { d: d, getItem: function (k) { return k in d ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); } }; }

test('empty storage loads seed', function () {
  store.setStorage(mock());
  var s = store.load();
  eq([s.version, s.lang, s.activeStudentId, s.students.length, s.listings.length], [1, 'en', 's1', 3, 7]);
});
test('save/load round trip', function () {
  var m = mock(); store.setStorage(m);
  var s = store.load(); s.students[0].name = 'Changed'; s.lang = 'ar'; s.activeStudentId = 's2';
  eq(store.save(s), true);
  eq(store.load(), s);
});
test('bad JSON falls back to seed and keeps .bad copy', function () {
  var m = mock(); m.d['skillbridge.v1'] = '{oops'; store.setStorage(m);
  eq(store.load().students.length, 3);
  eq(m.d['skillbridge.v1.bad'], '{oops');
});
test('bad shape falls back to seed', function () {
  var m = mock(); m.d['skillbridge.v1'] = JSON.stringify({ version: 2, students: [] }); store.setStorage(m);
  eq(store.load().listings.length, 7);
  eq('skillbridge.v1.bad' in m.d, true);
});
test('unknown active student falls back to seed', function () {
  var m = mock(); store.setStorage(m);
  var s = store.seedState(); s.activeStudentId = 'zzz'; m.d['skillbridge.v1'] = JSON.stringify(s);
  eq(store.load().activeStudentId, 's1');
});
test('reset restores seed, keeps language, saves', function () {
  var m = mock(); store.setStorage(m);
  var s = store.load(); s.lang = 'ar'; s.students.pop(); s.listings = [];
  var r = store.reset(s);
  eq([r.lang, r.students.length, r.listings.length], ['ar', 3, 7]);
  eq(JSON.parse(m.d['skillbridge.v1']).listings.length, 7);
});
test('seed copies are independent of data.js', function () {
  var a = store.seedState(); a.students[0].skills.pop();
  eq(store.seedState().students[0].skills.length, 7);
});
test('blocked storage (setItem throws): save false, flag set, no crash', function () {
  store.setStorage({ getItem: function () { return null; }, setItem: function () { throw new Error('denied'); } });
  eq(store.save(store.seedState()), false);
  eq(store.isBlocked(), true);
});
test('blocked storage (getItem throws): load gives seed', function () {
  store.setStorage({ getItem: function () { throw new Error('denied'); }, setItem: function () {} });
  eq(store.load().students.length, 3);
  eq(store.isBlocked(), true);
});
test('newId is unique', function () { eq(store.newId() !== store.newId(), true); });

console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
