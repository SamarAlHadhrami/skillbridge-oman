// Run: node tests/cv.test.js
var CV = require('../js/cv.js');
var fails = 0;
function test(name, fn) { try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + e.message); } }
function eq(a, b) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function names(t, x) { return CV.extractSkills(t, x).map(function (s) { return s.name; }).sort(); }

test('finds catalogue skills, case-insensitive', function () { eq(names('I know PYTHON, sql and excel.'), ['Excel', 'Python', 'SQL']); });
test('synonyms map to the listing skill name', function () {
  eq(names('MS Excel and js'), ['Excel', 'JavaScript']);
  eq(names('Worked in customer support'), ['Customer Service']);
  eq(names('Strong team work, HSE trained'), ['Safety (HSE)', 'Teamwork']);
});
test('whole words only: no partial matches', function () {
  eq(names('JavaScripting and Pythonista, excellent, mysqlx, sqlite'), []);
  eq(names('Java developer'), []);
  eq(names('Built with node.js'), []);
});
test('duplicates and synonyms of the same skill give one entry', function () { eq(names('Excel, ms excel, EXCEL, Microsoft Excel'), ['Excel']); });
test('empty, null and whitespace text give no skills', function () { eq(names(''), []); eq(names(null), []); eq(names('  \n '), []); });
test('extra listing skills (custom names) are found with their own spelling', function () { eq(names('Skilled in Welding and Power BI', ['Welding']), ['Power BI', 'Welding']); });
test('skills with punctuation in the name', function () { eq(names('NEBOSH, Safety (HSE) officer'), ['Safety (HSE)']); });
test('Arabic-only text finds nothing and does not crash', function () { eq(names('أجيد بايثون وإكسل'), []); });
test('guessName: Name: line, first line, and no guess', function () {
  eq(CV.guessName('Name: Salim Al Busaidi\nMajor: Finance'), 'Salim Al Busaidi');
  eq(CV.guessName('Aisha Al Balushi\naisha@x.om\nPython'), 'Aisha Al Balushi');
  eq(CV.guessName('CURRICULUM VITAE\nPython'), '');
  eq(CV.guessName('salim@x.om\nPython'), '');
  eq(CV.guessName(''), '');
});
test('guessMajor: Major:, Bachelor in, BSc in, Diploma in, none', function () {
  eq(CV.guessMajor('Major: Computer Science\nPython'), 'Computer Science');
  eq(CV.guessMajor('Bachelor of Science in Business Administration, Sultan Qaboos University, 2025'), 'Business Administration');
  eq(CV.guessMajor('BSc in Logistics and Supply Chain from GUtech'), 'Logistics and Supply Chain');
  eq(CV.guessMajor("Bachelor's degree in Finance"), 'Finance');
  eq(CV.guessMajor('Diploma in Accounting (2024)'), 'Accounting');
  eq(CV.guessMajor('I like football'), '');
  eq(CV.guessMajor(''), '');
});
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
