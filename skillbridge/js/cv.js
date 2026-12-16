var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

// CV helpers: pure functions that run in the browser only. The CV text is never stored or sent anywhere by these.
(function () {
  var data = SB.data || (typeof require !== 'undefined' ? require('./data.js') : { skills: [] });
  var courses = SB.courses || (typeof require !== 'undefined' ? require('./courses.js') : { list: [] });

  // A few common ways people write a skill -> the skill name used in listings
  var SYNONYMS = {
    'ms excel': 'Excel', 'microsoft excel': 'Excel', 'excel spreadsheets': 'Excel', 'spreadsheets': 'Excel',
    'js': 'JavaScript', 'java script': 'JavaScript', 'ecmascript': 'JavaScript',
    'customer support': 'Customer Service', 'customer care': 'Customer Service', 'client service': 'Customer Service',
    'team work': 'Teamwork', 'team player': 'Teamwork', 'collaboration': 'Teamwork',
    'problem-solving': 'Problem Solving', 'troubleshooting': 'Problem Solving',
    'hse': 'Safety (HSE)', 'health and safety': 'Safety (HSE)', 'health & safety': 'Safety (HSE)',
    'power bi': 'Power BI', 'powerbi': 'Power BI', 'data analytics': 'Data Analysis', 'data analyst': 'Data Analysis',
    'bookkeeping': 'Accounting', 'supply-chain': 'Supply Chain', 'logistics management': 'Supply Chain',
    'communication skills': 'Communication', 'verbal communication': 'Communication', 'written communication': 'Communication',
    'python3': 'Python', 'postgres': 'SQL', 'mysql': 'SQL', 'postgresql': 'SQL', 'sql server': 'SQL',
    'digital marketing': 'Digital Marketing', 'social media marketing': 'Digital Marketing',
    'english language': 'English', 'arabic writing': 'Arabic Writing', 'cyber security': 'Cybersecurity', 'information security': 'Cybersecurity'
  };

  function normalize(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // Whole-word, case-insensitive search: not glued to a letter, digit, + or #, and not after a dot ("node.js" is not "js")
  function hasWord(textLower, term) {
    var re = new RegExp('(^|[^a-z0-9+#.])' + escapeRe(term) + '($|[^a-z0-9+#])', 'i');
    return re.test(textLower);
  }

  // Build the list of known skills: catalogue, listing skills, course skills, synonyms (canonical spelling wins from listings/catalogue)
  function vocabulary(extraNames) {
    var canon = {}, order = [];
    function add(name) { var k = normalize(name); if (k.length < 2 || canon[k]) return; canon[k] = String(name).trim(); order.push(k); }
    (data.skills || []).forEach(function (s) { add(s.name); });
    (extraNames || []).forEach(add);
    (courses.list || []).forEach(function (c) { c.skills.forEach(add); });
    var terms = order.map(function (k) { return { term: k, name: canon[k] }; });
    Object.keys(SYNONYMS).forEach(function (syn) { var target = canon[normalize(SYNONYMS[syn])] || SYNONYMS[syn]; terms.push({ term: syn, name: target }); });
    return terms;
  }

  // Skills mentioned in the text. extraNames: skill names from the current listings. Unique by skill name, first-found order.
  function extractSkills(text, extraNames) {
    var lower = String(text == null ? '' : text).toLowerCase();
    if (!lower.trim()) return [];
    var seen = {}, out = [];
    vocabulary(extraNames).forEach(function (v) {
      var k = normalize(v.name);
      if (seen[k] || !hasWord(lower, v.term)) return;
      seen[k] = true; out.push({ name: v.name });
    });
    return out;
  }

  function lines(text) { return String(text == null ? '' : text).split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean); }
  function tidy(s) { return s.replace(/\s+/g, ' ').replace(/^[\s:,\-–]+|[\s,;.\-–]+$/g, '').slice(0, 80); }

  // A suggestion for the student's name: "Name: ..." or a short first line made of 2-4 words
  function guessName(text) {
    var ls = lines(text), i, m;
    for (i = 0; i < ls.length; i++) {
      m = /^(?:full\s+name|name)\s*[:\-]\s*(.+)$/i.exec(ls[i]);
      if (m) { var n = tidy(m[1].split(/\s{2,}|\||,/)[0]); if (n) return n; }
    }
    var first = ls[0] || '';
    if (/@|\d|curriculum|resume|résumé|\bcv\b/i.test(first)) return '';
    var words = first.split(' ');
    if (words.length >= 2 && words.length <= 4 && words.every(function (w) { return /^[A-Za-z'’.\-]+$/.test(w) && w.length > 1; })) return tidy(first);
    return '';
  }

  // A suggestion for the major: "Major: ...", "Bachelor of Science in ...", "BSc in ...", "Diploma in ..."
  function guessMajor(text) {
    var ls = lines(text), i, m, v;
    var stop = /\s+(?:from|at|with|university|college|institute|school|gpa|graduated|expected)\b|[,;|(\n]|\s[-–—]\s|\.\s|\.$/i;
    for (i = 0; i < ls.length; i++) {
      m = /^(?:major|field\s+of\s+study|specialization|specialisation|program|programme)\s*[:\-]\s*(.+)$/i.exec(ls[i]);
      if (m) { v = tidy(m[1].split(stop)[0]); if (v) return v; }
    }
    for (i = 0; i < ls.length; i++) {
      m = /\b(?:bachelor(?:'s|’s)?|master(?:'s|’s)?|bsc|b\.sc|ba|b\.a|msc|m\.sc|ma|diploma|associate(?:'s|’s)?(?:\s+degree)?)(?:\s+(?:degree|of\s+(?:science|arts|engineering|business(?:\s+administration)?)))?\s+in\s+([A-Za-z][A-Za-z &/'’\-]+)/i.exec(ls[i]);
      if (m) { v = tidy(m[1].split(stop)[0]); if (v) return v; }
    }
    return '';
  }

  SB.cv = { extractSkills: extractSkills, guessName: guessName, guessMajor: guessMajor, SYNONYMS: SYNONYMS };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.cv;
