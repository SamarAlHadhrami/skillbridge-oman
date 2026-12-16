var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

// Course suggestions: verified free/low-cost courses with their real links, matched to skills by skill key
(function () {
  var list = [
    { title: "CS50P: Introduction to Programming with Python", provider: "Harvard (CS50)", link: "https://cs50.harvard.edu/python/", skills: ["Python"], level: null, language: "en", price: "free" },
    { title: "CS50 SQL: Introduction to Databases with SQL", provider: "Harvard (CS50)", link: "https://cs50.harvard.edu/sql/", skills: ["SQL"], level: null, language: "en", price: "free" },
    { title: "CS50W: Web Programming with Python and JavaScript", provider: "Harvard (CS50)", link: "https://cs50.harvard.edu/web/", skills: ["JavaScript", "HTML", "CSS", "Git"], level: null, language: "en", price: "free" },
    { title: "freeCodeCamp curriculum", provider: "freeCodeCamp", link: "https://www.freecodecamp.org/learn", skills: ["HTML", "CSS", "JavaScript", "Python"], level: null, language: "en", price: "free" },
    { title: "The Odin Project", provider: "The Odin Project", link: "https://www.theodinproject.com/paths", skills: ["HTML", "CSS", "JavaScript", "Git"], level: null, language: "en", price: "free" },
    { title: "Skills for All (networking, cybersecurity, IT)", provider: "Cisco Networking Academy", link: "https://skillsforall.com/", skills: ["Networking"], level: null, language: "en", price: "free" },
    { title: "LearnEnglish", provider: "British Council", link: "https://learnenglish.britishcouncil.org/", skills: ["English"], level: null, language: "en", price: "free" },
    { title: "Microsoft Word Training for Beginners", provider: "Alison", link: "https://alison.com/course/microsoft-word-training-for-beginners", skills: ["Microsoft Word"], level: "beginner", language: "en", price: "free" },
    { title: "Basics of Touch Typing", provider: "Alison", link: "https://alison.com/course/basics-of-touch-typing", skills: ["Typing"], level: null, language: "en", price: "free" },
    { title: "Introduction to Medical Terminology", provider: "Alison", link: "https://alison.com/course/introduction-to-medical-terminology", skills: ["Medical terminology"], level: "beginner", language: "en", price: "free" },
    { title: "Nursing Studies - Patient Care and Hygiene", provider: "Alison", link: "https://alison.com/course/nursing-studies-patient-care-and-hygiene-revised-2018", skills: ["Patient care"], level: "beginner", language: "en", price: "free" },
    { title: "Essential Bookkeeping Skills", provider: "Alison", link: "https://alison.com/course/essential-bookkeeping-skills", skills: ["Bookkeeping", "Record keeping"], level: null, language: "en", price: "free" },
    { title: "Introduction to Bookkeeping and Accounting Methods", provider: "Alison", link: "https://alison.com/course/introduction-to-bookkeeping-and-accounting-methods", skills: ["Accounting", "Record keeping"], level: null, language: "en", price: "free" },
    { title: "Group Communication, Teamwork and Leadership", provider: "Alison", link: "https://alison.com/course/group-communication-teamwork-and-leadership", skills: ["Teamwork", "Communication"], level: "beginner", language: "en", price: "free" },
    { title: "Soft Skills: Master the Top 10 Soft Skills for the Workplace", provider: "Alison", link: "https://alison.com/course/soft-skills-master-the-top-10-soft-skills-necessary-in-the-workplace", skills: ["Communication", "Teamwork", "Problem solving", "Time management"], level: null, language: "en", price: "free" },
    { title: "Essential Management Skills for the Workplace", provider: "Alison", link: "https://alison.com/course/essential-management-skills-for-the-workplace-revised", skills: ["Time management"], level: "beginner", language: "en", price: "free" },
    { title: "Microsoft Excel Training for Beginners", provider: "Alison", link: "https://alison.com/course/microsoft-excel-training-for-beginners", skills: ["Excel"], level: "beginner", language: "en", price: "free" },
    { title: "Customer Service Skills", provider: "Alison", link: "https://alison.com/course/customer-service-skills", skills: ["Customer service", "Phone etiquette"], level: null, language: "en", price: "free" },
    { title: "Payroll Essentials for Small Businesses", provider: "Alison", link: "https://alison.com/course/payroll-essentials-for-small-businesses", skills: ["Payroll"], level: "beginner", language: "en", price: "free" },
    { title: "Diploma in Effective Bookkeeping and Payroll", provider: "Alison", link: "https://alison.com/course/effective-bookkeeping-and-payroll", skills: ["Budgeting", "Payroll", "Bookkeeping"], level: null, language: "en", price: "free" },
    { title: "Welding Basics Theory and Safety Precautions", provider: "Alison", link: "https://alison.com/course/welding-basics-and-safety-precautions", skills: ["Welding", "Safety procedures"], level: "beginner", language: "en", price: "free" },
    { title: "Introduction to the Electrical Trade", provider: "Alison", link: "https://alison.com/course/introduction-to-the-electrical-trade-revised", skills: ["Electrical wiring", "Safety procedures"], level: "beginner", language: "en", price: "free" },
    { title: "AutoCAD: Beginner to Professional Training", provider: "Alison", link: "https://alison.com/course/autocad-beginner-to-professional-training", skills: ["AutoCAD"], level: "beginner", language: "en", price: "free" },
    { title: "Infection Control in Health Care", provider: "Alison", link: "https://alison.com/course/infection-control-in-health-care", skills: ["Infection control"], level: "intermediate", language: "en", price: "free" },
    { title: "Workplace Health and Risk Assessment", provider: "Alison", link: "https://alison.com/course/principles-of-healthcare-and-risk-assessment", skills: ["Safety procedures"], level: "advanced", language: "en", price: "free" },
    { title: "Learn to Read and Write in Arabic", provider: "Alison", link: "https://alison.com/course/learn-to-read-and-write-in-arabic", skills: ["Arabic"], level: null, language: "en", price: "free" },
    { title: "Linux Crash Course for Beginners", provider: "Alison", link: "https://alison.com/course/linux-crash-course-for-beginners", skills: ["Linux"], level: "beginner", language: "en", price: "free" },
    { title: "Writing Better E-Mails", provider: "Alison", link: "https://alison.com/course/writing-better-e-mails", skills: ["Email writing"], level: null, language: "en", price: "free" },
    { title: "Maintenance and Troubleshooting for Electronic and Electrical Devices", provider: "Alison", link: "https://alison.com/course/maintenance-and-troubleshooting-for-electronic-and-electrical-devices", skills: ["Troubleshooting", "Equipment maintenance"], level: "beginner", language: "en", price: "free" },
    { title: "Administrative Assistant Training", provider: "Alison", link: "https://alison.com/course/administrative-assistant-training", skills: ["Filing", "Phone etiquette", "Scheduling"], level: null, language: "en", price: "free" },
    { title: "Executive Assistant Mastery", provider: "Alison", link: "https://alison.com/course/executive-assistant-mastery", skills: ["Scheduling", "Filing"], level: null, language: "en", price: "free" },
    { title: "Accounts Receivable Management", provider: "Alison", link: "https://alison.com/course/accounts-receivable-management", skills: ["Invoicing", "Reconciliation"], level: null, language: "en", price: "free" },
    { title: "Professional Bookkeeping and Accounting 2: Bank and Petty Cash", provider: "Alison", link: "https://alison.com/course/professional-bookkeeping-and-accounting-2-bank-and-petty-cash", skills: ["Reconciliation"], level: null, language: "en", price: "free" },
    { title: "Trade Essentials: Reading, Sketching, and Interpreting Drawings", provider: "Alison", link: "https://alison.com/course/trade-essentials-reading-sketching-and-interpreting-drawings", skills: ["Blueprint reading"], level: "beginner", language: "en", price: "free" },
    { title: "Basics of Architectural Construction Drawing and Reading", provider: "Alison", link: "https://alison.com/course/basics-of-architectural-construction-drawing-and-reading", skills: ["Blueprint reading"], level: "advanced", language: "en", price: "free" },
    { title: "Basics of Proofreading", provider: "Alison", link: "https://alison.com/course/basics-of-proofreading", skills: ["Attention to detail"], level: null, language: "en", price: "free" },
    { title: "Git, Github and Version Control", provider: "Alison", link: "https://alison.com/course/git-github-and-version-control", skills: ["Git"], level: "beginner", language: "en", price: "free" },
    { title: "IT Support Technician Foundations", provider: "Alison", link: "https://alison.com/course/it-support-technician-foundations", skills: ["Troubleshooting"], level: null, language: "en", price: "free" },
    { title: "Introduction to Business English", provider: "Alison", link: "https://alison.com/course/introduction-to-business-english", skills: ["English"], level: "intermediate", language: "en", price: "free" },
    { title: "Workplace Communication", provider: "Alison", link: "https://alison.com/course/workplace-communication", skills: ["Communication"], level: null, language: "en", price: "free" },
    { title: "Introduction to bookkeeping and accounting", provider: "OpenLearn (The Open University)", link: "https://www.open.edu/openlearn/money-business/introduction-bookkeeping-and-accounting/content-section-0", skills: ["Accounting", "Bookkeeping", "Record keeping"], level: "beginner", language: "en", price: "free" },
    { title: "Arabic for Beginners: Arabic Alphabet and Phonology", provider: "Coursera (Khalifa University)", link: "https://www.coursera.org/learn/arabic-for-beginners-1-arabic-alphabet-and-phonology", skills: ["Arabic"], level: "beginner", language: "en", price: "free_to_audit" },
    { title: "Learn Arabic online", provider: "Busuu", link: "https://www.busuu.com/en/course/learn-arabic-online", skills: ["Arabic"], level: null, language: "en", price: "free_to_audit" }
  ];
  var PRICE_ORDER = { free: 0, free_to_audit: 1, paid: 2 };

  // Same normalisation as SB.scoring.skillKey (looked up when called, so load order does not matter)
  function key(name) {
    var sc = SB.scoring || (typeof require !== 'undefined' ? require('./scoring.js') : null);
    return sc.skillKey(name);
  }

  // Up to max courses for a skill, free first, then free-to-audit, then paid (list order breaks ties)
  function forSkill(skillName, max) {
    var k = key(skillName);
    return list.map(function (c, i) { return { c: c, i: i }; })
      .filter(function (x) { return x.c.skills.some(function (s) { return key(s) === k; }); })
      .sort(function (a, b) { return (PRICE_ORDER[a.c.price] - PRICE_ORDER[b.c.price]) || (a.i - b.i); })
      .slice(0, max == null ? 2 : max).map(function (x) { return x.c; });
  }

  SB.courses = { list: list, forSkill: forSkill };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.courses;
