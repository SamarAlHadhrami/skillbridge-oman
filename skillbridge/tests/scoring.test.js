// Run: node tests/scoring.test.js
var S = require('../js/scoring.js');
var D = require('../js/data.js');
var fails = 0;
function test(name, fn) {
  try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + e.message); }
}
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a));
}
var L = D.seedListings, ST = {}; D.seedStudents.forEach(function (s) { ST[s.id] = s; });
function summary(id) {
  return S.rankListings(L, ST[id]).map(function (r) { return r.listing.title + ' ' + r.score.earnedHp / 2 + '/' + r.score.totalHp / 2 + ' = ' + r.score.pct + '%'; });
}
function req(name, need, minLevel) { return { name: name, need: need, minLevel: minLevel }; }

test('PRD A: 2/5 = 40%', function () {
  var job = { id: 'x', title: 'A', skills: [req('Python', 'Essential', 'Advanced'), req('SQL', 'Essential', 'Intermediate'), req('Excel', 'Desirable', 'Beginner')] };
  var r = S.scoreListing(job, { skills: [{ name: 'Python', level: 'Intermediate' }, { name: 'SQL', level: 'Beginner' }] });
  eq([r.earnedHp, r.totalHp, r.pct], [4, 10, 40]);
  eq(r.rows.map(function (x) { return x.status; }), ['below', 'below', 'missing']);
});
test('PRD B: 46/80 hp = 58%', function () { eq(S.pctOf(46, 80), 58); });
test('PRD C: 3/8 pts = 38%', function () { eq(S.pctOf(6, 16), 38); });
test('zero total gives 0, not NaN', function () {
  eq(S.pctOf(0, 0), 0);
  eq(S.scoreListing({ skills: [] }, { skills: [] }).pct, 0);
});
test('golden s1 Aisha', function () {
  eq(summary('s1'), ['Software Developer Intern 8/8 = 100%', 'Junior Data Analyst 4/8 = 50%', 'Junior Accountant 3/6 = 50%',
    'Network Support Technician 3/7 = 43%', 'Guest Services Trainee 3/8 = 38%', 'Logistics Coordinator 3/8 = 38%', 'Customer Experience Intern 1/6 = 17%']);
});
test('golden s2 Khalid', function () {
  eq(summary('s2'), ['Logistics Coordinator 8/8 = 100%', 'Guest Services Trainee 4/8 = 50%', 'Customer Experience Intern 2/6 = 33%',
    'Junior Accountant 2/6 = 33%', 'Network Support Technician 2/7 = 29%', 'Junior Data Analyst 2/8 = 25%', 'Software Developer Intern 1/8 = 13%']);
});
test('golden s3 Maryam', function () {
  eq(summary('s3'), ['Junior Accountant 6/6 = 100%', 'Customer Experience Intern 5/6 = 83%', 'Guest Services Trainee 5/8 = 63%',
    'Junior Data Analyst 5/8 = 63%', 'Logistics Coordinator 5/8 = 63%', 'Network Support Technician 1/7 = 14%', 'Software Developer Intern 0/8 = 0%']);
});
test('ranks start at 1 and are sequential', function () {
  eq(S.rankListings(L, ST.s1).map(function (r) { return r.rank; }), [1, 2, 3, 4, 5, 6, 7]);
});
function top(id) { return S.topSkills(L, ST[id]).map(function (t) { return t.name + ' +' + t.gainHp / 2 + ' (' + t.listingCount + ', ' + t.targetLevel + ')'; }); }
test('golden Top 3 s1', function () { eq(top('s1'), ['Communication +5 (3, Advanced)', 'Customer Service +4 (2, Intermediate)', 'Data Analysis +3 (2, Beginner)']); });
test('golden Top 3 s2 (key A-Z tie)', function () { eq(top('s2'), ['Customer Service +4 (2, Intermediate)', 'Problem Solving +4 (2, Intermediate)', 'Data Analysis +3 (2, Beginner)']); });
test('golden Top 3 s3', function () { eq(top('s3'), ['Problem Solving +4 (2, Intermediate)', 'SQL +3 (2, Intermediate)', 'Safety (HSE) +2 (2, Beginner)']); });
test('topSkills skips zero gain and respects n', function () {
  var all = S.topSkills(L, ST.s1, 100);
  if (all.some(function (t) { return t.gainHp <= 0; })) throw new Error('zero gain present');
  eq(S.topSkills(L, ST.s1, 1).length, 1);
});
test('tie: pct equal -> earned desc; then title A-Z', function () {
  var a = { id: 'a', title: 'Beta', skills: [req('X', 'Essential', 'Beginner'), req('Y', 'Essential', 'Beginner')] };
  var b = { id: 'b', title: 'Alpha', skills: [req('X', 'Essential', 'Beginner'), req('Y', 'Essential', 'Beginner')] };
  var c = { id: 'c', title: 'Gamma', skills: [req('X', 'Essential', 'Beginner')] };
  var s = { skills: [{ name: 'x', level: 'Beginner' }] };
  // a,b: 4/8 = 50%; c: 4/4 = 100%
  eq(S.rankListings([a, b, c], s).map(function (r) { return r.listing.id; }), ['c', 'b', 'a']);
  // same pct (50%) with different earned: 4/8 vs 2/4... earned 4 > 2
  var d = { id: 'd', title: 'Zed', skills: [req('X', 'Desirable', 'Intermediate'), req('Q', 'Desirable', 'Beginner')] }; // earned 1 of 4 pt? x below=1hp, total 4hp -> 25%
  var e = { id: 'e', title: 'Eee', skills: [req('X', 'Essential', 'Beginner'), req('Y', 'Essential', 'Beginner')] };
  eq(S.rankListings([d, e], s).map(function (r) { return r.listing.id; }), ['e', 'd']);
});
test('key normalisation', function () {
  eq(S.skillKey('  Power   BI '), 'power bi');
  var r = S.scoreListing({ skills: [req('power bi', 'Essential', 'Beginner')] }, { skills: [{ name: '  POWER  Bi ', level: 'Advanced' }] });
  eq(r.pct, 100);
});
test('duplicate student key keeps higher level', function () {
  var r = S.scoreListing({ skills: [req('SQL', 'Essential', 'Advanced')] }, { skills: [{ name: 'sql', level: 'Beginner' }, { name: 'SQL', level: 'Advanced' }] });
  eq(r.pct, 100);
});
test('applyDraft replaces, adds, removes without mutation', function () {
  var d = [{ name: 'SQL', level: 'Beginner' }];
  eq(S.applyDraft(d, ' sql ', 'Advanced'), [{ name: 'sql', level: 'Advanced' }]);
  eq(S.applyDraft(d, 'Python', 'Beginner').length, 2);
  eq(S.applyDraft(d, 'SQL', null), []);
  eq(d, [{ name: 'SQL', level: 'Beginner' }]);
});
test('whatIf does not mutate input and reports moves', function () {
  var st = JSON.parse(JSON.stringify(ST.s2)), ls = JSON.parse(JSON.stringify(L));
  var before = JSON.stringify([st, ls]);
  var draft = S.applyDraft(st.skills, 'Problem Solving', 'Intermediate');
  var w = S.whatIf(ls, st, draft);
  eq(JSON.stringify([st, ls]), before, 'input changed');
  eq(w.moves.l2.basePct, 13); eq(w.moves.l2.nextPct > 13, true);
  eq(w.base.length, 7); eq(w.next.length, 7);
  eq([w.baseOver70, w.nextOver70], [1, 1]);
});
test('student with 0 skills: all 0%, Top 3 present', function () {
  var e = { skills: [] };
  eq(S.rankListings(L, e).every(function (r) { return r.score.pct === 0; }), true);
  eq(S.topSkills(L, e).length, 3);
});
test('skillOptions dedupes by key and sorts', function () {
  var o = S.skillOptions({ catalogue: ['Python', 'sql'], listings: [{ skills: [{ name: ' SQL ' }, { name: 'Zed' }] }], students: [{ skills: [{ name: 'python' }, { name: 'Alpha' }] }] });
  eq(o, ['Alpha', 'Python', 'sql', 'Zed']);
});
test('matchesFilter', function () {
  var l = L[0];
  eq(S.matchesFilter(l, { q: 'power bi' }), true);
  eq(S.matchesFilter(l, { q: 'MUSCAT' }), true);
  eq(S.matchesFilter(l, { q: 'محلل' }), true);
  eq(S.matchesFilter(l, { sector: 'Retail' }), false);
  eq(S.matchesFilter(l, { type: 'Job', sector: 'Energy', q: '' }), true);
  eq(S.matchesFilter(l, { q: 'zzz' }), false);
});
function codes(r) { return r.errors.map(function (e) { return e.code + (e.row != null ? '@' + e.row : ''); }); }
test('validateListing codes', function () {
  eq(codes(S.validateListing({})), ['title_required', 'sector_required', 'location_required', 'type_required', 'skills_required']);
  var ok = { title: 'T', sector: 'S', location: 'L', type: 'Job' };
  eq(codes(S.validateListing(Object.assign({}, ok, { skills: [{ name: 'A', need: 'Desirable', minLevel: 'Beginner' }] }))), ['essential_required']);
  eq(codes(S.validateListing(Object.assign({}, ok, { skills: [{ name: 'A', need: 'Essential', minLevel: 'Beginner' }, { name: ' a ', need: 'Desirable', minLevel: 'Beginner' }] }))), ['duplicate_skill@1']);
  eq(codes(S.validateListing(Object.assign({}, ok, { skills: [{ name: 'A', need: 'Essential', minLevel: 'Beginner' }, { name: '', need: 'Desirable', minLevel: 'Beginner' }] }))), ['skill_incomplete@1']);
  var many = []; for (var i = 0; i < 16; i++) many.push({ name: 'S' + i, need: 'Essential', minLevel: 'Beginner' });
  eq(codes(S.validateListing(Object.assign({}, ok, { skills: many }))), ['too_many_skills']);
  eq(codes(S.validateListing(Object.assign({}, ok, { title: new Array(62).join('a'), skills: [{ name: 'A', need: 'Essential', minLevel: 'Beginner' }] }))), ['text_too_long']);
  eq(S.validateListing(Object.assign({}, ok, { skills: [{ name: 'A', need: 'Essential', minLevel: 'Beginner' }] })).ok, true);
});
test('validateStudent codes', function () {
  eq(codes(S.validateStudent({ name: ' ', major: '' })), ['name_required', 'major_required']);
  eq(codes(S.validateStudent({ name: new Array(62).join('a'), major: 'M' })), ['text_too_long']);
  eq(codes(S.validateStudent({ name: 'N', major: 'M', skills: [{ name: '', level: 'Beginner' }] })), ['skill_name_required@0']);
  eq(S.validateStudent({ name: 'N', major: 'M' }).ok, true);
});
test('validateImport codes', function () {
  eq(codes(S.validateImport('{bad')), ['json_invalid']);
  eq(codes(S.validateImport({ students: [] })), ['shape_invalid']);
  eq(S.validateImport({ students: D.seedStudents, listings: L }).ok, true);
  var bad = { students: [{ name: 'N', major: 'M', skills: [{ name: 'A', level: 'Expert' }] }], listings: [{ title: '' }] };
  var r = S.validateImport(bad);
  eq(r.ok, false);
  eq(r.errors[0], { code: 'enum_invalid', row: undefined, item: 'students[0]' });
  eq(r.errors.some(function (e) { return e.code === 'title_required' && e.item === 'listings[0]'; }), true);
});
test('seed data shape', function () { eq([D.seedStudents.length, D.seedListings.length, D.skills.length], [3, 7, 20]); });

test('isHalfPct / exactPctText', function () {
  eq(S.isHalfPct(6, 16), true); eq(S.isHalfPct(8, 16), false); eq(S.isHalfPct(0, 0), false);
  eq(S.isHalfPct(46, 80), true);
  eq(S.exactPctText(6, 16), '37.5'); eq(S.exactPctText(8, 16), '50'); eq(S.exactPctText(6, 14), '42.86');
});

test('matchesFilter finds Arabic labels via arOf (skill, sector, location, type)', function () {
  var I = require('../js/i18n.js');
  var f = function (q) { return S.matchesFilter(L[0], { q: q }, I.arLabel); };
  eq(f('إكسل'), true);        // skill Excel
  eq(f('الطاقة'), true);      // sector Energy
  eq(f('مسقط'), true);        // location Muscat
  eq(f('وظيفة'), true);       // type Job
  eq(f('الضيافة'), false);    // Hospitality skill is not in l1
  eq(S.matchesFilter(L[0], { q: 'إكسل' }), false, 'without arOf Arabic skill must not match');
  eq(I.getLang(), 'en', 'arLabel must not change the language');
});

test('Omanisation tag changes no score, order, Top 3 or What-If', function () {
  ['s1', 's2', 's3'].forEach(function (id) {
    var tagged = JSON.parse(JSON.stringify(L));
    tagged.forEach(function (l, i) { l.omanisation = i % 2 === 0; });
    var allTrue = JSON.parse(JSON.stringify(L)); allTrue.forEach(function (l) { l.omanisation = true; });
    [tagged, allTrue].forEach(function (ls) {
      eq(S.rankListings(ls, ST[id]).map(function (r) { return [r.listing.id, r.score.pct, r.score.earnedHp, r.rank]; }),
        S.rankListings(L, ST[id]).map(function (r) { return [r.listing.id, r.score.pct, r.score.earnedHp, r.rank]; }));
      eq(S.topSkills(ls, ST[id], 3), S.topSkills(L, ST[id], 3));
      var d = S.applyDraft(ST[id].skills, 'Communication', 'Advanced');
      eq(S.whatIf(ls, ST[id], d).moves, S.whatIf(L, ST[id], d).moves);
    });
  });
});
test('seed listings are not tagged (no title exactly matches a reserved profession)', function () {
  eq(L.every(function (l) { return l.omanisation === false; }), true);
});
test('Omanisation filter works and combines with others', function () {
  var ls = JSON.parse(JSON.stringify(L)); ls[0].omanisation = true; ls[2].omanisation = true;
  var ids = function (f) { return ls.filter(function (l) { return S.matchesFilter(l, f); }).map(function (l) { return l.id; }); };
  eq(ids({ omanisation: true }), ['l1', 'l3']);
  eq(ids({ omanisation: false }).length, 7);
  eq(ids({ omanisation: true, sector: 'Logistics' }), ['l3']);
  eq(ids({ omanisation: true, q: 'power bi' }), ['l1']);
  eq(ids({ omanisation: true, type: 'Internship' }), []);
  eq(S.matchesFilter(L[0], { omanisation: true }), false, 'missing field counts as false');
});
test('validateImport: omanisation must be boolean when present, may be missing', function () {
  var base = function (v) { var l = JSON.parse(JSON.stringify(L[0])); if (v === 'missing') delete l.omanisation; else l.omanisation = v; return { students: D.seedStudents, listings: [l] }; };
  eq(S.validateImport(base('missing')).ok, true); eq(S.validateImport(base(true)).ok, true); eq(S.validateImport(base(false)).ok, true);
  eq(S.validateImport(base('yes')).errors[0], { code: 'enum_invalid', row: undefined, item: 'listings[0]' });
});

console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
