// Run: node tests/courses.test.js
var C = require('../js/courses.js');
var D = require('../js/data.js');
var S = require('../js/scoring.js');
var fails = 0;
function test(name, fn) { try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + e.message); } }
function eq(a, b) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

test('every course has title, provider, https link, skills, known price', function () {
  eq(C.list.length > 30, true);
  C.list.forEach(function (c) {
    if (!c.title || !c.provider || !/^https:\/\//.test(c.link) || !c.skills.length) throw new Error('bad course ' + c.title);
    if (['free', 'free_to_audit', 'paid'].indexOf(c.price) < 0) throw new Error('price ' + c.title);
  });
});
test('forSkill matches by skill key (case, spaces) and returns at most 2', function () {
  eq(C.forSkill('  PYTHON ').length, 2);
  eq(C.forSkill('problem   solving').map(function (c) { return c.title; }), ['Soft Skills: Master the Top 10 Soft Skills for the Workplace']);
  eq(C.forSkill('Communication', 5).length > 2, true);
  eq(C.forSkill('Communication').length, 2);
});
test('free first, then free to audit, then paid', function () {
  var order = { free: 0, free_to_audit: 1, paid: 2 };
  ['Python', 'English', 'Accounting', 'Arabic', 'Communication'].forEach(function (n) {
    var p = C.forSkill(n, 10).map(function (c) { return order[c.price]; });
    eq(p, p.slice().sort());
  });
  eq(C.forSkill('Arabic', 10)[0].price, 'free');
});
test('unknown skill gives no courses; no invented matches', function () {
  eq(C.forSkill('Underwater Basket Weaving'), []);
  eq(C.forSkill(''), []);
  eq(C.forSkill('Data Analysis'), []);
});
test('catalogue skills with a course', function () {
  var have = D.skills.map(function (s) { return s.name; }).filter(function (n) { return C.forSkill(n).length; });
  eq(have, ['Python', 'SQL', 'Excel', 'JavaScript', 'Communication', 'Customer Service', 'English', 'Accounting', 'Networking', 'Teamwork', 'Problem Solving']);
});
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
