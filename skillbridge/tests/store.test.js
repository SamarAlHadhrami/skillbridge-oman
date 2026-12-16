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

function codes(r) { return r.errors.map(function (e) { return e.code; }); }
test('upsertSkill adds, then updates same key (no duplicate)', function () {
  var st = { skills: [] };
  eq(store.upsertSkill(st, '  Power   BI ', 'Beginner').action, 'added');
  eq(store.upsertSkill(st, 'power bi', 'Advanced').action, 'updated');
  eq(st.skills, [{ name: 'Power BI', level: 'Advanced' }]);
});
test('upsertSkill validates name, length and level', function () {
  var st = { skills: [] };
  eq(codes(store.upsertSkill(st, '   ', 'Beginner')), ['skill_name_required']);
  eq(codes(store.upsertSkill(st, new Array(43).join('a'), 'Beginner')), ['text_too_long']);
  eq(codes(store.upsertSkill(st, 'X', 'Guru')), ['enum_invalid']);
  eq(st.skills.length, 0);
});
test('removeSkill removes by key', function () {
  var st = { skills: [{ name: 'SQL', level: 'Beginner' }, { name: 'Excel', level: 'Beginner' }] };
  store.removeSkill(st, ' sql '); eq(st.skills.map(function (s) { return s.name; }), ['Excel']);
});
test('addStudent validates, adds with 0 skills, becomes active', function () {
  var state = store.seedState();
  eq(codes(store.addStudent(state, '', 'M')), ['name_required']);
  eq(state.students.length, 3);
  var r = store.addStudent(state, ' New  Person ', 'Physics');
  eq([r.ok, state.students.length, state.activeStudentId === r.student.id, r.student.name, r.student.skills], [true, 4, true, 'New Person', []]);
});
test('updateStudent validates', function () {
  var st = { name: 'A', major: 'B', skills: [] };
  eq(codes(store.updateStudent(st, '', 'M')), ['name_required']); eq(st.name, 'A');
  store.updateStudent(st, 'C', 'D'); eq([st.name, st.major], ['C', 'D']);
});
test('addListing validates and adds scored-ready listing; nothing saved on error', function () {
  var state = store.seedState();
  eq(store.addListing(state, { title: '' }).ok, false); eq(state.listings.length, 7);
  var r = store.addListing(state, { title: ' Data  Clerk ', sector: 'Retail', location: 'Nizwa', type: 'Job', skills: [{ name: ' python ', need: 'Essential', minLevel: 'Beginner' }] });
  eq([r.ok, state.listings.length, r.listing.title, r.listing.skills[0].name], [true, 8, 'Data Clerk', 'python']);
});

test('export then import round trip', function () {
  var a = store.seedState(), b = store.seedState(); b.lang = 'ar'; b.students = b.students.slice(0, 1); b.listings = [];
  var r = store.importData(b, store.exportData(a));
  eq([r.ok, b.students.length, b.listings.length, b.lang, b.activeStudentId], [true, 3, 7, 'ar', 's1']);
  eq(b.listings[0].ar.title, 'محلل بيانات مبتدئ');
});
test('import invalid changes nothing', function () {
  var s = store.seedState(), before = JSON.stringify(s);
  eq(codes(store.importData(s, '{bad')), ['json_invalid']);
  eq(codes(store.importData(s, '{"students":[]}')), ['shape_invalid']);
  eq(codes(store.importData(s, { students: [], listings: [] })), ['shape_invalid']);
  var r = store.importData(s, { students: [{ name: 'A', major: 'B', skills: [{ name: 'x', level: 'Expert' }] }], listings: [] });
  eq(r.ok, false); eq(JSON.stringify(s), before);
});
test('import generates missing ids, dedupes ids and skills', function () {
  var s = store.seedState();
  var r = store.importData(s, { students: [{ name: 'A', major: 'B', skills: [{ name: 'SQL', level: 'Beginner' }, { name: ' sql ', level: 'Advanced' }] }, { id: 'q', name: 'C', major: 'D', skills: [] }, { id: 'q', name: 'E', major: 'F', skills: [] }],
    listings: [{ title: 'T', sector: 'S', location: 'L', type: 'Job', skills: [{ name: 'X', need: 'Essential', minLevel: 'Beginner' }] }] });
  eq(r.ok, true);
  eq(s.students[0].skills, [{ name: 'SQL', level: 'Advanced' }]);
  eq(new Set(s.students.map(function (x) { return x.id; })).size, 3);
  eq(typeof s.listings[0].id, 'string');
});

test('omanisation field: addListing, export, import (missing = false)', function () {
  var state = store.seedState();
  var mk = function (o) { return { title: 'T' + o, sector: 'S', location: 'L', type: 'Job', omanisation: o, skills: [{ name: 'X', need: 'Essential', minLevel: 'Beginner' }] }; };
  var a = store.addListing(state, mk(true)), b = store.addListing(state, mk(false)), c = store.addListing(state, Object.assign(mk(true), { omanisation: undefined }));
  eq([a.listing.omanisation, b.listing.omanisation, c.listing.omanisation], [true, false, false]);
  var out = JSON.parse(store.exportData(state));
  eq(out.listings.map(function (l) { return l.omanisation; }), [false, false, false, false, false, false, false, true, false, false]);
  var other = store.seedState(); eq(store.importData(other, JSON.stringify(out)).ok, true);
  eq(other.listings.map(function (l) { return l.omanisation; }), out.listings.map(function (l) { return l.omanisation; }));
  var noField = { students: out.students, listings: [{ title: 'Old', sector: 'S', location: 'L', type: 'Job', skills: [{ name: 'X', need: 'Essential', minLevel: 'Beginner' }] }] };
  var third = store.seedState(); store.importData(third, noField); eq(third.listings[0].omanisation, false);
  eq(store.importData(store.seedState(), { students: out.students, listings: [Object.assign({}, noField.listings[0], { omanisation: 'yes' })] }).ok, false);
});

console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
