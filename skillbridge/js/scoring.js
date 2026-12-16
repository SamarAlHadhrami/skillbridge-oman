var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

(function () {
  var LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
  var NEEDS = ['Essential', 'Desirable'];
  var TYPES = ['Job', 'Internship'];

  // Normalise a skill name: trim, collapse spaces, lowercase
  function skillKey(name) { return String(name == null ? '' : name).trim().replace(/\s+/g, ' ').toLowerCase(); }

  // Level name -> rank 1..3 (0 if unknown)
  function levelRank(level) { return LEVELS.indexOf(level) + 1; }

  // Full points of a requirement in half-points: Essential 4, Desirable 2
  function fullHp(need) { return need === 'Essential' ? 4 : 2; }

  // Score one requirement against a student rank (0 = no skill)
  function skillResult(req, studentRank) {
    var full = fullHp(req.need), minRank = levelRank(req.minLevel);
    if (studentRank >= minRank && studentRank > 0) return { status: 'met', earnedHp: full, fullHp: full };
    if (studentRank > 0) return { status: 'below', earnedHp: full / 2, fullHp: full };
    return { status: 'missing', earnedHp: 0, fullHp: full };
  }

  // Integer percent, .5 rounds up, 0 when total is 0
  function pctOf(earnedHp, totalHp) {
    return totalHp === 0 ? 0 : Math.floor((200 * earnedHp + totalHp) / (2 * totalHp));
  }

  // True when the exact percent ends in exactly .5 (integer test, no floats)
  function isHalfPct(earnedHp, totalHp) { return totalHp > 0 && (200 * earnedHp) % (2 * totalHp) === totalHp; }

  // Exact percent as text for the math drawer (up to 2 decimals, trailing zeros removed)
  function exactPctText(earnedHp, totalHp) {
    if (totalHp === 0) return '0';
    var hundredths = Math.round(10000 * earnedHp / totalHp);
    return String(hundredths / 100);
  }

  // Map of skill key -> highest level rank for a skills array
  function skillMap(skills) {
    var m = new Map();
    (skills || []).forEach(function (s) {
      var k = skillKey(s.name), r = levelRank(s.level);
      if (!m.has(k) || m.get(k).rank < r) m.set(k, { rank: r, level: s.level });
    });
    return m;
  }

  // Score one listing for one student
  function scoreListing(listing, student) {
    var map = skillMap(student && student.skills), earned = 0, total = 0;
    var rows = listing.skills.map(function (req) {
      var have = map.get(skillKey(req.name));
      var r = skillResult(req, have ? have.rank : 0);
      earned += r.earnedHp; total += r.fullHp;
      return { name: req.name, need: req.need, minLevel: req.minLevel, studentLevel: have ? have.level : null,
        status: r.status, earnedHp: r.earnedHp, fullHp: r.fullHp };
    });
    return { earnedHp: earned, totalHp: total, pct: pctOf(earned, total), rows: rows };
  }

  // Score and sort all listings: pct desc, earned desc, English title A-Z
  function rankListings(listings, student) {
    var list = listings.map(function (l) { return { listing: l, score: scoreListing(l, student), rank: 0 }; });
    list.sort(function (a, b) {
      return (b.score.pct - a.score.pct) || (b.score.earnedHp - a.score.earnedHp) ||
        a.listing.title.localeCompare(b.listing.title, 'en');
    });
    list.forEach(function (x, i) { x.rank = i + 1; });
    return list;
  }

  // Top n skills to learn across ALL listings by total point gain
  function topSkills(listings, student, n) {
    var groups = new Map();
    listings.forEach(function (l) {
      scoreListing(l, student).rows.forEach(function (row) {
        var gain = row.fullHp - row.earnedHp, k = skillKey(row.name);
        var g = groups.get(k);
        if (!g) { g = { key: k, name: row.name, gainHp: 0, listingCount: 0, targetLevel: null }; groups.set(k, g); }
        if (gain > 0) {
          g.gainHp += gain; g.listingCount++;
          if (!g.targetLevel || levelRank(row.minLevel) > levelRank(g.targetLevel)) g.targetLevel = row.minLevel;
        }
      });
    });
    var out = Array.from(groups.values()).filter(function (g) { return g.gainHp > 0; });
    out.sort(function (a, b) {
      return (b.gainHp - a.gainHp) || (b.listingCount - a.listingCount) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    });
    return out.slice(0, n == null ? 3 : n);
  }

  // New skills array with a skill set to a level (null level removes it)
  function applyDraft(draftSkills, name, levelOrNull) {
    var key = skillKey(name);
    var next = (draftSkills || []).filter(function (s) { return skillKey(s.name) !== key; })
      .map(function (s) { return { name: s.name, level: s.level }; });
    if (levelOrNull) next.push({ name: String(name).trim().replace(/\s+/g, ' '), level: levelOrNull });
    return next;
  }

  // Count listings with pct >= 70
  function countOver70(ranked) { return ranked.filter(function (x) { return x.score.pct >= 70; }).length; }

  // Compare real student with a draft copy; never mutates inputs
  function whatIf(listings, student, draftSkills) {
    var copy = { id: student.id, name: student.name, major: student.major,
      skills: (draftSkills || []).map(function (s) { return { name: s.name, level: s.level }; }) };
    var base = rankListings(listings, student), next = rankListings(listings, copy), moves = {};
    base.forEach(function (b) { moves[b.listing.id] = { baseRank: b.rank, nextRank: 0, basePct: b.score.pct, nextPct: 0 }; });
    next.forEach(function (x) { moves[x.listing.id].nextRank = x.rank; moves[x.listing.id].nextPct = x.score.pct; });
    return { base: base, next: next, baseOver70: countOver70(base), nextOver70: countOver70(next), moves: moves };
  }

  // Unique skill display names from catalogue, listings and students, sorted A-Z
  function skillOptions(state) {
    var seen = new Map();
    function add(n) { var k = skillKey(n); if (k && !seen.has(k)) seen.set(k, String(n).trim().replace(/\s+/g, ' ')); }
    (state.catalogue || (SB.data ? SB.data.skills.map(function (s) { return s.name; }) : [])).forEach(add);
    (state.listings || []).forEach(function (l) { l.skills.forEach(function (s) { add(s.name); }); });
    (state.students || []).forEach(function (st) { st.skills.forEach(function (s) { add(s.name); }); });
    return Array.from(seen.values()).sort(function (a, b) { return a.localeCompare(b, 'en'); });
  }

  function blank(v) { return typeof v !== 'string' || v.trim() === ''; }
  function tooLong(v, max) { return typeof v === 'string' && v.trim().length > max; }

  // Validate a listing form/input
  function validateListing(input) {
    var errors = [], i = input || {}, skills = Array.isArray(i.skills) ? i.skills : [];
    if (blank(i.title)) errors.push({ code: 'title_required' });
    if (blank(i.sector)) errors.push({ code: 'sector_required' });
    if (blank(i.location)) errors.push({ code: 'location_required' });
    if (TYPES.indexOf(i.type) < 0) errors.push({ code: 'type_required' });
    if (tooLong(i.title, 60) || tooLong(i.sector, 60) || tooLong(i.location, 60)) errors.push({ code: 'text_too_long' });
    if (skills.length === 0) errors.push({ code: 'skills_required' });
    if (skills.length > 15) errors.push({ code: 'too_many_skills' });
    var seen = {}, hasEssential = false, long = false;
    skills.forEach(function (s, idx) {
      if (blank(s && s.name) || NEEDS.indexOf(s.need) < 0 || LEVELS.indexOf(s.minLevel) < 0) {
        errors.push({ code: 'skill_incomplete', row: idx }); return;
      }
      if (tooLong(s.name, 40)) long = true;
      var k = skillKey(s.name);
      if (seen[k]) errors.push({ code: 'duplicate_skill', row: idx }); else seen[k] = true;
      if (s.need === 'Essential') hasEssential = true;
    });
    if (long && !errors.some(function (e) { return e.code === 'text_too_long'; })) errors.push({ code: 'text_too_long' });
    if (skills.length > 0 && !hasEssential) errors.push({ code: 'essential_required' });
    return { ok: errors.length === 0, errors: errors };
  }

  // Validate a student form/input
  function validateStudent(input) {
    var errors = [], i = input || {};
    if (blank(i.name)) errors.push({ code: 'name_required' });
    if (blank(i.major)) errors.push({ code: 'major_required' });
    if (tooLong(i.name, 60) || tooLong(i.major, 60)) errors.push({ code: 'text_too_long' });
    (Array.isArray(i.skills) ? i.skills : []).forEach(function (s, idx) {
      if (blank(s && s.name)) errors.push({ code: 'skill_name_required', row: idx });
      else if (tooLong(s.name, 40)) errors.push({ code: 'text_too_long', row: idx });
    });
    return { ok: errors.length === 0, errors: errors };
  }

  // Validate an import object (or JSON string): { students, listings }
  function validateImport(obj) {
    var errors = [];
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj); } catch (e) { return { ok: false, errors: [{ code: 'json_invalid' }] }; }
    }
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.students) || !Array.isArray(obj.listings)) {
      return { ok: false, errors: [{ code: 'shape_invalid' }] };
    }
    function add(list, item) { list.forEach(function (e) { errors.push({ code: e.code, row: e.row, item: item }); }); }
    if (obj.students.length === 0) return { ok: false, errors: [{ code: 'shape_invalid' }] };
    obj.students.forEach(function (s, idx) {
      var item = 'students[' + idx + ']';
      if (!s || typeof s !== 'object') { errors.push({ code: 'shape_invalid', item: item }); return; }
      add(validateStudent(s).errors, item);
      (Array.isArray(s.skills) ? s.skills : []).forEach(function (k) {
        if (k && LEVELS.indexOf(k.level) < 0) errors.push({ code: 'enum_invalid', item: item });
      });
    });
    obj.listings.forEach(function (l, idx) {
      var item = 'listings[' + idx + ']';
      if (!l || typeof l !== 'object') { errors.push({ code: 'shape_invalid', item: item }); return; }
      add(validateListing(l).errors, item);
      if (l.omanisation !== undefined && typeof l.omanisation !== 'boolean') errors.push({ code: 'enum_invalid', item: item });
    });
    return { ok: errors.length === 0, errors: errors };
  }

  // Keyword + sector + type filter. arOf(kind, value) is optional: returns the Arabic label so Arabic keywords match
  function matchesFilter(listing, f, arOf) {
    f = f || {};
    if (f.sector && listing.sector !== f.sector) return false;
    if (f.type && listing.type !== f.type) return false;
    if (f.omanisation && listing.omanisation !== true) return false;
    var q = String(f.q || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!q) return true;
    var hay = [listing.title, listing.sector, listing.location, listing.type, listing.ar && listing.ar.title];
    if (arOf) { hay.push(arOf('sectors', listing.sector), arOf('locations', listing.location), arOf('types', listing.type)); }
    listing.skills.forEach(function (s) { hay.push(s.name); if (s.ar) hay.push(s.ar); if (arOf) hay.push(arOf('skill', s.name)); });
    return hay.some(function (h) { return h && String(h).toLowerCase().indexOf(q) >= 0; });
  }

  SB.scoring = {
    LEVELS: LEVELS, NEEDS: NEEDS, skillKey: skillKey, levelRank: levelRank, fullHp: fullHp, pctOf: pctOf,
    skillResult: skillResult, isHalfPct: isHalfPct, exactPctText: exactPctText, scoreListing: scoreListing, rankListings: rankListings, topSkills: topSkills,
    whatIf: whatIf, applyDraft: applyDraft, skillOptions: skillOptions, validateListing: validateListing,
    validateStudent: validateStudent, validateImport: validateImport, matchesFilter: matchesFilter
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.scoring;
