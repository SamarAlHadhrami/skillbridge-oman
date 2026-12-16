var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};
if (typeof require !== 'undefined' && !SB.data) SB.data = require('./data.js');

(function () {
  var dict = {
    en: {
      'app.title': 'SkillBridge Oman', 'app.tagline': 'What-If Lab',
      'tab.matches': 'Matches', 'tab.profile': 'Profile', 'tab.whatif': 'What-If', 'tab.top3': 'Top 3', 'tab.employer': 'Employer',
      'tab.placeholder': 'This tab is coming soon.', 'tabs.label': 'Sections',
      'header.student': 'Student', 'header.lang': 'Language', 'header.langBtn': 'ع', 'header.data': 'Data',
      'data.title': 'Data', 'data.reset': 'Reset to seed', 'data.close': 'Close',
      'confirm.reset': 'Reset all data to the starting data? Your changes will be lost.',
      'confirm.yes': 'Yes, reset', 'confirm.no': 'Cancel',
      'toast.reset': 'Data reset to the starting data.',
      'banner.blocked': 'Data will not be saved in this browser session.',
      'matches.title': 'Job matches', 'matches.count': '{n} listings', 'matches.rank': 'Rank {n}',
      'matches.points': '{earned} / {total} pts', 'matches.empty': 'No listings match your filters.',
      'matches.noStudent': 'Pick a student to see matches.',
      'type.Job': 'Job', 'type.Internship': 'Internship',
      'level.Beginner': 'Beginner', 'level.Intermediate': 'Intermediate', 'level.Advanced': 'Advanced',
      'need.Essential': 'Essential', 'need.Desirable': 'Desirable',
      'status.met': 'Met', 'status.below': 'Below level', 'status.missing': 'Missing'
    },
    ar: {
      'app.title': 'جسر المهارات عُمان', 'app.tagline': 'مختبر ماذا لو',
      'tab.matches': 'المطابقات', 'tab.profile': 'الملف الشخصي', 'tab.whatif': 'ماذا لو', 'tab.top3': 'أفضل 3', 'tab.employer': 'صاحب العمل',
      'tab.placeholder': 'هذا القسم قادم قريبًا.', 'tabs.label': 'الأقسام',
      'header.student': 'الطالب', 'header.lang': 'اللغة', 'header.langBtn': 'EN', 'header.data': 'البيانات',
      'data.title': 'البيانات', 'data.reset': 'إعادة إلى البيانات الأولية', 'data.close': 'إغلاق',
      'confirm.reset': 'هل تريد إعادة كل البيانات إلى البيانات الأولية؟ ستفقد تغييراتك.',
      'confirm.yes': 'نعم، أعد الضبط', 'confirm.no': 'إلغاء',
      'toast.reset': 'تمت إعادة البيانات إلى البيانات الأولية.',
      'banner.blocked': 'لن يتم حفظ البيانات في جلسة المتصفح هذه.',
      'matches.title': 'مطابقات الوظائف', 'matches.count': '{n} فرص', 'matches.rank': 'المرتبة {n}',
      'matches.points': '{earned} / {total} نقطة', 'matches.empty': 'لا توجد فرص مطابقة للمرشحات.',
      'matches.noStudent': 'اختر طالبًا لعرض المطابقات.',
      'type.Job': 'وظيفة', 'type.Internship': 'تدريب',
      'level.Beginner': 'مبتدئ', 'level.Intermediate': 'متوسط', 'level.Advanced': 'متقدم',
      'need.Essential': 'أساسية', 'need.Desirable': 'مرغوبة',
      'status.met': 'مستوفاة', 'status.below': 'أقل من المطلوب', 'status.missing': 'مفقودة'
    }
  };
  var lang = 'en';

  // Translate a key (falls back to English, then the key); {x} params are filled in
  function t(key, params) {
    var s = (dict[lang] && dict[lang][key]) || dict.en[key] || key;
    if (params) Object.keys(params).forEach(function (p) { s = s.split('{' + p + '}').join(params[p]); });
    return s;
  }

  // Switch language; sets <html lang dir> when a document exists
  function setLang(l) {
    lang = l === 'ar' ? 'ar' : 'en';
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
    return lang;
  }

  // Translate a data value (sector/location/skill); unknown values stay as typed
  function label(kind, value) {
    if (lang !== 'ar' || !SB.data) return value;
    if (kind === 'skill') {
      var k = String(value).trim().replace(/\s+/g, ' ').toLowerCase();
      var hit = SB.data.skills.filter(function (s) { return s.name.toLowerCase() === k; })[0];
      return hit ? hit.ar : value;
    }
    var map = SB.data.labels[kind];
    return (map && map[value]) || value;
  }

  // Listing title in the current language (seed listings have ar.title)
  function listingTitle(l) { return (lang === 'ar' && l.ar && l.ar.title) || l.title; }

  SB.i18n = { dict: dict, t: t, setLang: setLang, label: label, listingTitle: listingTitle, getLang: function () { return lang; } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.i18n;
