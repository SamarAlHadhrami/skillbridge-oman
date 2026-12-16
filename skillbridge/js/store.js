var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};
if (typeof require !== 'undefined' && !SB.data) SB.data = require('./data.js');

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

  SB.store = { KEY: KEY, setStorage: setStorage, seedState: seedState, load: load, save: save, reset: reset, newId: newId, isBlocked: isBlocked };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.store;
