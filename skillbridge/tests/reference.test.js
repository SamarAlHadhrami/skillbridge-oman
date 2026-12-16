// Run: node tests/reference.test.js
// Independent reference: exact rational math with BigInt fractions (no half-point units, no shared code with scoring.js).
var S = require('../js/scoring.js');
var fails = 0;

// Simple seeded random generator so failures are reproducible
var seed = 12345;
function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }

var LV = { Beginner: 1, Intermediate: 2, Advanced: 3 };
var NAMES = ['Python', 'SQL', 'Excel', 'Power BI', 'Data Analysis', 'English', 'Teamwork', 'Safety (HSE)', 'Networking', 'Accounting'];
function messy(n) { return pick(['', ' ', '  ']) + (rnd() < 0.5 ? n.toUpperCase() : n.toLowerCase()).replace(/ /g, pick([' ', '  '])) + pick(['', ' ']); }

// Reference score: points as fractions num/den, percent = floor(100*earned/total + 1/2) using exact integers
function refScore(listing, student) {
  var level = {};
  student.skills.forEach(function (s) {
    var k = s.name.trim().split(/\s+/).join(' ').toLowerCase();
    level[k] = Math.max(level[k] || 0, LV[s.level]);
  });
  var earnedTimes2 = 0, totalTimes2 = 0; // points * 2, so halves are integers
  listing.skills.forEach(function (r) {
    var w = r.need === 'Essential' ? 2 : 1;
    var have = level[r.name.trim().split(/\s+/).join(' ').toLowerCase()] || 0;
    var got = have === 0 ? 0 : have >= LV[r.minLevel] ? w * 2 : w; // full = w pts, half = w/2 pts -> *2
    earnedTimes2 += got; totalTimes2 += w * 2;
  });
  if (totalTimes2 === 0) return { pct: 0, earned: 0, total: 0 };
  // pct = round-half-up(100 * e / t): integer quotient and remainder, bump when remainder >= half of t
  var e = BigInt(earnedTimes2), t = BigInt(totalTimes2);
  var q = (100n * e) / t, rem = 100n * e - q * t;
  var pct = Number(2n * rem >= t ? q + 1n : q);
  return { pct: pct, earned: earnedTimes2 / 2, total: totalTimes2 / 2 };
}

function randStudent() {
  var n = Math.floor(rnd() * 8), skills = [];
  for (var i = 0; i < n; i++) skills.push({ name: messy(pick(NAMES)), level: pick(Object.keys(LV)) });
  return { skills: skills };
}
function randListing(i) {
  var n = Math.floor(rnd() * 7), skills = [];
  for (var j = 0; j < n; j++) skills.push({ name: messy(pick(NAMES)), need: pick(['Essential', 'Desirable']), minLevel: pick(Object.keys(LV)) });
  return { id: 'r' + i, title: 'T' + Math.floor(rnd() * 5), skills: skills }; // duplicate titles on purpose
}

var mismatches = 0, halves = 0, zeros = 0;
for (var i = 0; i < 2000; i++) {
  var st = randStudent(), ls = [];
  for (var k = 0; k < 6; k++) ls.push(randListing(k));
  ls.forEach(function (l) {
    var a = S.scoreListing(l, st), b = refScore(l, st);
    if (b.total === 0) zeros++;
    if ((200 * a.earnedHp) % (2 * a.totalHp || 1) === a.totalHp && a.totalHp) halves++;
    if (a.pct !== b.pct || a.earnedHp / 2 !== b.earned || a.totalHp / 2 !== b.total || Number.isNaN(a.pct)) {
      mismatches++; if (mismatches < 5) console.log('MISMATCH', JSON.stringify({ l: l, st: st, a: a.pct, b: b.pct }));
    }
  });
  // sort order must follow the rule: pct desc, earned desc, title A-Z
  var r = S.rankListings(ls, st).map(function (x) { return x.listing; });
  var ref = ls.slice().sort(function (x, y) {
    var a = refScore(x, st), b = refScore(y, st);
    return (b.pct - a.pct) || (b.earned - a.earned) || (x.title < y.title ? -1 : x.title > y.title ? 1 : 0) || (ls.indexOf(x) - ls.indexOf(y));
  });
  if (r.map(function (x) { return x.id; }).join() !== ref.map(function (x) { return x.id; }).join()) { mismatches++; if (mismatches < 5) console.log('ORDER MISMATCH', i); }
  // Top 3 reference: gain per skill key by brute force
  var gain = {};
  ls.forEach(function (l) {
    var level = {}; st.skills.forEach(function (s) { var k = s.name.trim().split(/\s+/).join(' ').toLowerCase(); level[k] = Math.max(level[k] || 0, LV[s.level]); });
    l.skills.forEach(function (q) {
      var k = q.name.trim().split(/\s+/).join(' ').toLowerCase(), w = q.need === 'Essential' ? 2 : 1, have = level[k] || 0;
      var g = have >= LV[q.minLevel] ? 0 : have === 0 ? w : w / 2;
      if (!gain[k]) gain[k] = { g: 0, n: 0 };
      if (g > 0) { gain[k].g += g; gain[k].n++; }
    });
  });
  var refTop = Object.keys(gain).filter(function (k) { return gain[k].g > 0; }).sort(function (a, b) { return (gain[b].g - gain[a].g) || (gain[b].n - gain[a].n) || (a < b ? -1 : 1); }).slice(0, 3);
  var mine = S.topSkills(ls, st, 3);
  if (mine.map(function (x) { return x.key; }).join() !== refTop.join() || mine.some(function (x) { return x.gainHp / 2 !== gain[x.key].g; })) { mismatches++; if (mismatches < 5) console.log('TOP3 MISMATCH', i, mine.map(function (x) { return x.key; }), refTop); }
}
console.log((mismatches ? 'FAIL' : 'PASS') + ' reference: 12000 listing scores + 2000 sort orders + 2000 Top 3 compared, ' + halves + ' exact-.5 cases, ' + zeros + ' zero-total cases, ' + mismatches + ' mismatches');
// the float bug the formula avoids
console.log((Math.round(23 / 40 * 100) === 57 ? 'PASS' : 'FAIL') + ' sanity: Math.round(23/40*100) really is 57 (the bug); app gives ' + S.pctOf(46, 80));
process.exit(mismatches ? 1 : 0);
