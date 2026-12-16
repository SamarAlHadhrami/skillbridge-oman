var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};
if (typeof require !== 'undefined' && !SB.data) SB.data = require('./data.js');
if (typeof require !== 'undefined' && !SB.scoring) SB.scoring = require('./scoring.js');

(function () {
  var KEY = 'skillbridge.v1', counter = 0, storage = null, blocked = false;

  // Pick the real localStorage (or null if the browser blocks it)
  function realStorage() {
    try { if (typeof localStorage !== 'undefined') return localStorage; } catch (e) { /* blocked */ }
    return null;
  }

  // Use a given storage object (tests inject a mock)
  function setStorage(s) { storage = s; blocked = false; }

  // Return the storage in use, defaulting to localStorage
  function getStorage() { if (storage === null) storage = realStorage(); return storage; }

  // Deep copy of plain JSON data
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  // Fresh state built from the seed data
  function seedState(lang) {
    return { version: 1, lang: lang || 'en', activeStudentId: SB.data.seedStudents[0].id,
      students: clone(SB.data.seedStudents), listings: clone(SB.data.seedListings) };
  }

  // Check the loaded object has the expected shape
  function validShape(s) {
    if (!s || s.version !== 1 || (s.lang !== 'en' && s.lang !== 'ar')) return false;
    if (!Array.isArray(s.students) || s.students.length === 0 || !Array.isArray(s.listings)) return false;
    var okS = s.students.every(function (x) { return x && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.skills); });
    var okL = s.listings.every(function (x) { return x && typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.skills); });
    return okS && okL && s.students.some(function (x) { return x.id === s.activeStudentId; });
  }

  // Load saved state; on missing/bad data fall back to the seed (bad value kept under .bad)
  function load() {
    var st = getStorage(), raw = null;
    try { raw = st ? st.getItem(KEY) : null; } catch (e) { blocked = true; return seedState(); }
    if (raw === null || raw === undefined) return seedState();
    try {
      var obj = JSON.parse(raw);
      if (validShape(obj)) return obj;
    } catch (e) { /* fall through */ }
    try { st.setItem(KEY + '.bad', raw); } catch (e) { /* ignore */ }
    return seedState();
  }

  // Save state; returns false (and flags blocked) if storage throws
  function save(state) {
    var st = getStorage();
    if (!st) { blocked = true; return false; }
    try { st.setItem(KEY, JSON.stringify(state)); blocked = false; return true; } catch (e) { blocked = true; return false; }
  }

  // Reset to seed data, keeping the language, and save
  function reset(state) {
    var fresh = seedState(state && state.lang);
    save(fresh);
    return fresh;
  }

  // New unique id for students/listings
  function newId() { counter++; return 'u' + Date.now().toString(36) + counter; }

  // True when the last storage access failed
  function isBlocked() { if (getStorage() === null) blocked = true; return blocked; }

  // Trim and collapse inner spaces of a text value
  function clean(v) { return String(v == null ? '' : v).trim().replace(/\s+/g, ' '); }

  // Add a skill or update its level (same key = same skill, no duplicates)
  function upsertSkill(student, name, level) {
    var v = SB.scoring.validateStudent({ name: 'x', major: 'x', skills: [{ name: name }] });
    if (!v.ok) return v;
    if (SB.scoring.LEVELS.indexOf(level) < 0) return { ok: false, errors: [{ code: 'enum_invalid' }] };
    var key = SB.scoring.skillKey(name), hit = student.skills.filter(function (s) { return SB.scoring.skillKey(s.name) === key; })[0];
    if (hit) { hit.level = level; return { ok: true, errors: [], action: 'updated' }; }
    student.skills.push({ name: clean(name), level: level });
    return { ok: true, errors: [], action: 'added' };
  }

  // Remove a skill by key
  function removeSkill(student, name) {
    var key = SB.scoring.skillKey(name);
    student.skills = student.skills.filter(function (s) { return SB.scoring.skillKey(s.name) !== key; });
  }

  // Rename a student / change major (validated; nothing changes on error)
  function updateStudent(student, name, major) {
    var v = SB.scoring.validateStudent({ name: name, major: major });
    if (!v.ok) return v;
    student.name = clean(name); student.major = clean(major);
    return v;
  }

  // Add a new student with no skills and make them active
  function addStudent(state, name, major) {
    var v = SB.scoring.validateStudent({ name: name, major: major });
    if (!v.ok) return v;
    var st = { id: newId(), name: clean(name), major: clean(major), skills: [] };
    state.students.push(st); state.activeStudentId = st.id;
    return { ok: true, errors: [], student: st };
  }

  // Validate and add a listing; returns {ok, errors, listing}
  function addListing(state, input) {
    var v = SB.scoring.validateListing(input);
    if (!v.ok) return v;
    var l = { id: newId(), title: clean(input.title), sector: clean(input.sector), location: clean(input.location), type: input.type,
      omanisation: input.omanisation === true,
      skills: input.skills.map(function (s) { return { name: clean(s.name), need: s.need, minLevel: s.minLevel }; }) };
    state.listings.push(l);
    return { ok: true, errors: [], listing: l };
  }

  // Export students and listings as pretty JSON text
  function exportData(state) { return JSON.stringify({ students: state.students, listings: state.listings }, null, 2); }

  // Import text/object after full validation; on any error change nothing. Keeps lang, activates first student
  function importData(state, input) {
    var obj = input;
    if (typeof input === 'string') { try { obj = JSON.parse(input); } catch (e) { return { ok: false, errors: [{ code: 'json_invalid' }] }; } }
    var v = SB.scoring.validateImport(obj);
    if (!v.ok) return v;
    var used = {};
    function uid(id) { if (typeof id !== 'string' || !id || used[id]) id = newId(); used[id] = true; return id; }
    var students = obj.students.map(function (s) {
      var st = { id: uid(s.id), name: clean(s.name), major: clean(s.major), skills: [] };
      (s.skills || []).forEach(function (k) { var key = SB.scoring.skillKey(k.name), hit = st.skills.filter(function (x) { return SB.scoring.skillKey(x.name) === key; })[0];
        if (!hit) st.skills.push({ name: clean(k.name), level: k.level });
        else if (SB.scoring.levelRank(k.level) > SB.scoring.levelRank(hit.level)) hit.level = k.level; });
      return st;
    });
    var listings = obj.listings.map(function (l) {
      var out = { id: uid(l.id), title: clean(l.title), sector: clean(l.sector), location: clean(l.location), type: l.type, omanisation: l.omanisation === true,
        skills: l.skills.map(function (k) { return { name: clean(k.name), need: k.need, minLevel: k.minLevel }; }) };
      if (l.ar && typeof l.ar.title === 'string') out.ar = { title: l.ar.title };
      return out;
    });
    state.students = students; state.listings = listings; state.activeStudentId = students[0].id;
    return { ok: true, errors: [] };
  }

  SB.store = { exportData: exportData, importData: importData, upsertSkill: upsertSkill, removeSkill: removeSkill, updateStudent: updateStudent, addStudent: addStudent, addListing: addListing, KEY: KEY, setStorage: setStorage, seedState: seedState, load: load, save: save, reset: reset, newId: newId, isBlocked: isBlocked };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.store;
