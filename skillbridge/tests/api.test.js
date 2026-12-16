// Run: node --test tests/api.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { createServer } = require('../server.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-api-'));
let n = 0;
// Start a server on a random port with its own database file
async function start(file) {
  const dbFile = file || path.join(tmp, 'db' + (++n) + '.db');
  const server = createServer({ dbFile, demo: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const client = () => {
    let cookie = '';
    return async (method, url, body, headers) => {
      const res = await fetch(base + url, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}, headers || {}), body: body === undefined ? undefined : JSON.stringify(body) });
      const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
      let json = null; try { json = await res.json(); } catch (e) { /* no body */ }
      return { status: res.status, json, headers: res.headers };
    };
  };
  return { server, base, dbFile, client, close: () => new Promise(r => { server.closeAllConnections(); server.close(() => { server.db.close(); r(); }); }) };
}
const good = { title: 'API Job', sector: 'Retail', location: 'Muscat', type: 'Job', skills: [{ name: 'Excel', need: 'Essential', minLevel: 'Beginner' }] };

test('seed: 3 students, 7 listings, 3 Omanisation roles, demo logins work', async () => {
  const s = await start(); const c = s.client();
  assert.equal((await c('GET', '/api/me')).json.user, null);
  const l = await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  assert.equal(l.status, 200); assert.equal(l.json.user.role, 'student'); assert.equal(l.json.user.name, 'Aisha Al Balushi');
  const st = (await c('GET', '/api/students')).json.students; assert.deepEqual(st.map(x => x.name), ['Aisha Al Balushi', 'Khalid Al Harthi', 'Maryam Al Hinai']);
  assert.equal(st[0].skills.length, 7);
  const ls = (await c('GET', '/api/listings')).json.listings; assert.equal(ls.length, 7);
  assert.deepEqual(ls.filter(x => x.omanisation).map(x => x.title).sort(), ['Customer Experience Intern', 'Junior Accountant', 'Logistics Coordinator']);
  assert.equal(ls.find(x => x.title === 'Junior Data Analyst').skills.length, 5);
  const e = s.client(); assert.equal((await e('POST', '/api/login', { email: 'employer@demo.om', password: 'demo1234' })).json.user.role, 'employer');
  await s.close();
});

test('register student and employer, then login/logout', async () => {
  const s = await start(); const c = s.client();
  let r = await c('POST', '/api/register', { role: 'student', email: 'New.User@Example.com', password: 'longenough1', name: 'New User', major: 'Physics' });
  assert.equal(r.status, 201); assert.equal(r.json.user.email, 'new.user@example.com');
  assert.match(r.headers.get('set-cookie'), /HttpOnly/); assert.match(r.headers.get('set-cookie'), /SameSite=Lax/);
  assert.equal((await c('GET', '/api/me')).json.user.name, 'New User');
  const sid = r.json.user.studentId;
  assert.deepEqual((await c('GET', '/api/students/' + sid)).json.student.skills, []);
  await c('POST', '/api/logout'); assert.equal((await c('GET', '/api/me')).json.user, null);
  assert.equal((await c('POST', '/api/login', { email: 'NEW.user@example.com', password: 'longenough1' })).status, 200);
  const e = s.client();
  r = await e('POST', '/api/register', { role: 'employer', email: 'hr@firm.om', password: 'longenough1', name: 'Firm LLC' });
  assert.equal(r.status, 201); assert.equal(r.json.user.company, 'Firm LLC');
  await s.close();
});

test('register validation and duplicate email', async () => {
  const s = await start(); const c = s.client();
  const codes = r => r.json.error.errors.map(e => e.code);
  assert.deepEqual(codes(await c('POST', '/api/register', {})), ['role_invalid', 'email_invalid', 'password_short', 'name_required']);
  assert.deepEqual(codes(await c('POST', '/api/register', { role: 'student', email: 'a@b.co', password: 'longenough1', name: 'A' })), ['major_required']);
  assert.deepEqual(codes(await c('POST', '/api/register', { role: 'employer', email: 'a@b.co', password: 'longenough1', name: ' ' })), ['company_required']);
  assert.deepEqual(codes(await c('POST', '/api/register', { role: 'student', email: 'a@b.co', password: 'longenough1', name: 'x'.repeat(61), major: 'M' })), ['text_too_long']);
  assert.equal((await c('POST', '/api/register', { role: 'student', email: 'dup@b.co', password: 'longenough1', name: 'A', major: 'M' })).status, 201);
  const d = await c('POST', '/api/register', { role: 'employer', email: 'DUP@b.co', password: 'longenough1', name: 'B' });
  assert.equal(d.status, 409); assert.equal(d.json.error.code, 'email_taken');
  await s.close();
});

test('wrong password and unknown email give the same error; passwords are hashed', async () => {
  const s = await start(); const c = s.client();
  const a = await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'wrong-password' });
  const b = await c('POST', '/api/login', { email: 'nobody@demo.om', password: 'wrong-password' });
  assert.equal(a.status, 401); assert.deepEqual(a.json, b.json); assert.equal(a.json.error.code, 'bad_credentials');
  assert.equal((await c('GET', '/api/me')).json.user, null);
  const row = s.server.db.prepare('SELECT password_hash FROM users WHERE email = ?').get('aisha@demo.om');
  assert.match(row.password_hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/); assert.ok(!row.password_hash.includes('demo1234'));
  const salts = new Set(s.server.db.prepare('SELECT password_hash FROM users').all().map(r => r.password_hash.split('$')[1]));
  assert.equal(salts.size, 4, 'each password has its own salt');
  await s.close();
});

test('login is rate limited after repeated failures', async () => {
  const s = await start(); const c = s.client(); let last;
  for (let i = 0; i < 11; i++) last = await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'bad-bad-bad' });
  assert.equal(last.status, 429);
  await s.close();
});

test('role guards: anonymous 401, wrong role 403, own-profile only', async () => {
  const s = await start(); const anon = s.client(), stu = s.client(), emp = s.client();
  for (const [m, u] of [['GET', '/api/students'], ['GET', '/api/listings'], ['GET', '/api/students/1'], ['POST', '/api/listings'], ['PUT', '/api/students/1'], ['POST', '/api/import'], ['POST', '/api/reset']])
    assert.equal((await anon(m, u, m === 'GET' ? undefined : {})).status, 401, m + ' ' + u);
  await stu('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  await emp('POST', '/api/login', { email: 'employer@demo.om', password: 'demo1234' });
  assert.equal((await stu('POST', '/api/listings', good)).status, 403, 'student cannot create listings');
  const mine = (await stu('GET', '/api/me')).json.user.studentId;
  assert.equal((await emp('PUT', '/api/students/' + mine, { name: 'X', major: 'Y', skills: [] })).status, 403, 'employer cannot edit students');
  const other = mine === '1' ? '2' : '1';
  assert.equal((await stu('PUT', '/api/students/' + other, { name: 'Hacked', major: 'Y', skills: [] })).status, 403, 'student cannot edit another student');
  assert.equal((await stu('GET', '/api/students/' + other)).json.student.name !== 'Hacked', true);
  assert.equal((await emp('POST', '/api/listings', good)).status, 201);
  await s.close();
});

test('listing validation uses the same rules as the app', async () => {
  const s = await start(); const c = s.client(); await c('POST', '/api/login', { email: 'employer@demo.om', password: 'demo1234' });
  const codes = r => r.json.error.errors.map(e => e.code + (e.row != null ? '@' + e.row : ''));
  assert.deepEqual(codes(await c('POST', '/api/listings', {})), ['title_required', 'sector_required', 'location_required', 'type_required', 'skills_required']);
  assert.deepEqual(codes(await c('POST', '/api/listings', Object.assign({}, good, { skills: [{ name: 'A', need: 'Desirable', minLevel: 'Beginner' }] }))), ['essential_required']);
  assert.deepEqual(codes(await c('POST', '/api/listings', Object.assign({}, good, { skills: [{ name: 'A', need: 'Essential', minLevel: 'Beginner' }, { name: ' a ', need: 'Desirable', minLevel: 'Beginner' }] }))), ['duplicate_skill@1']);
  assert.deepEqual(codes(await c('POST', '/api/listings', Object.assign({}, good, { skills: [{ name: 'A', need: 'Essential', minLevel: 'Beginner' }, { name: '', need: 'Desirable', minLevel: 'Beginner' }] }))), ['skill_incomplete@1']);
  assert.deepEqual(codes(await c('POST', '/api/listings', Object.assign({}, good, { title: 'x'.repeat(61) }))), ['text_too_long']);
  assert.equal((await c('POST', '/api/listings', Object.assign({}, good, { omanisation: 'yes' }))).status, 400);
  const many = []; for (let i = 0; i < 16; i++) many.push({ name: 'S' + i, need: 'Essential', minLevel: 'Beginner' });
  assert.deepEqual(codes(await c('POST', '/api/listings', Object.assign({}, good, { skills: many }))), ['too_many_skills']);
  assert.equal((await c('GET', '/api/listings')).json.listings.length, 7, 'nothing saved on error');
  const ok = await c('POST', '/api/listings', Object.assign({}, good, { title: '  Spaced   Title ', omanisation: true, skills: [{ name: ' python ', need: 'Essential', minLevel: 'Beginner' }] }));
  assert.equal(ok.status, 201); assert.equal(ok.json.listing.title, 'Spaced Title'); assert.equal(ok.json.listing.omanisation, true); assert.equal(ok.json.listing.skills[0].name, 'python');
  assert.equal((await c('GET', '/api/listings')).json.listings.length, 8);
  await s.close();
});

test('student profile update: validation, dedupe by key, persists', async () => {
  const s = await start(); const c = s.client(); const r = await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  const id = r.json.user.studentId;
  assert.equal((await c('PUT', '/api/students/' + id, { name: '', major: 'M', skills: [] })).status, 400);
  assert.equal((await c('PUT', '/api/students/' + id, { name: 'A', major: 'M', skills: [{ name: 'X', level: 'Guru' }] })).status, 400);
  assert.equal((await c('PUT', '/api/students/' + id, { name: 'A', major: 'M', skills: [{ name: '', level: 'Beginner' }] })).status, 400);
  const ok = await c('PUT', '/api/students/' + id, { name: ' Aisha  B ', major: 'CS', skills: [{ name: 'Python', level: 'Beginner' }, { name: ' python ', level: 'Advanced' }, { name: 'SQL', level: 'Intermediate' }] });
  assert.equal(ok.status, 200); assert.deepEqual(ok.json.student.skills, [{ name: 'python', level: 'Advanced' }, { name: 'SQL', level: 'Intermediate' }]); assert.equal(ok.json.student.name, 'Aisha B');
  await s.close();
});

test('data survives a server restart (same database file)', async () => {
  const s1 = await start(); const c = s1.client(); await c('POST', '/api/register', { role: 'student', email: 'keep@me.om', password: 'longenough1', name: 'Keeper', major: 'Math' });
  const id = (await c('GET', '/api/me')).json.user.studentId;
  await c('PUT', '/api/students/' + id, { name: 'Keeper', major: 'Math', skills: [{ name: 'Welding', level: 'Beginner' }] });
  const e = s1.client(); await e('POST', '/api/login', { email: 'employer@demo.om', password: 'demo1234' }); await e('POST', '/api/listings', good);
  await s1.close();
  const s2 = await start(s1.dbFile); const d = s2.client();
  assert.equal((await d('POST', '/api/login', { email: 'keep@me.om', password: 'longenough1' })).status, 200);
  assert.deepEqual((await d('GET', '/api/students/' + id)).json.student.skills, [{ name: 'Welding', level: 'Beginner' }]);
  const ls = (await d('GET', '/api/listings')).json.listings; assert.equal(ls.length, 8); assert.equal(ls[7].title, 'API Job');
  assert.equal(s2.server.db.prepare('SELECT COUNT(*) n FROM listings').get().n, 8, 'seed was not applied twice');
  await s2.close();
});

test('SQL injection strings are plain data', async () => {
  const s = await start(); const c = s.client();
  const evil = "'; DROP TABLE users; --";
  assert.equal((await c('POST', '/api/login', { email: "' OR 1=1 --", password: evil })).status, 401);
  assert.equal((await c('POST', '/api/login', { email: "aisha@demo.om' --", password: 'x' })).status, 401);
  const r = await c('POST', '/api/register', { role: 'student', email: 'sql@inj.om', password: 'longenough1', name: evil, major: "Robert'); DROP TABLE students;--" });
  assert.equal(r.status, 201);
  const id = r.json.user.studentId;
  await c('PUT', '/api/students/' + id, { name: evil, major: 'M', skills: [{ name: "x' OR '1'='1", level: 'Beginner' }] });
  const e = s.client(); await e('POST', '/api/login', { email: 'employer@demo.om', password: 'demo1234' });
  assert.equal((await e('POST', '/api/listings', Object.assign({}, good, { title: evil, sector: "' OR 1=1", skills: [{ name: "a'); DELETE FROM listings;--", need: 'Essential', minLevel: 'Beginner' }] }))).status, 201);
  assert.equal((await c('GET', '/api/students/' + id)).json.student.name, evil);
  assert.equal((await c('GET', '/api/listings')).json.listings.length, 8);
  assert.equal(s.server.db.prepare('SELECT COUNT(*) n FROM users').get().n, 5);
  assert.equal((await c('GET', '/api/students/1%20OR%201=1')).status, 404);
  await s.close();
});

test('XSS strings are stored as text and returned as JSON with safe headers', async () => {
  const s = await start(); const c = s.client();
  const xss = '<script>alert(1)</script><img src=x onerror=alert(2)>';
  const r = await c('POST', '/api/register', { role: 'student', email: 'xss@x.om', password: 'longenough1', name: xss, major: '"><svg onload=alert(3)>' });
  assert.equal(r.status, 201); assert.equal(r.json.user.name, xss);
  assert.match(r.headers.get('content-type'), /^application\/json/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  const res = await fetch(s.base + '/api/students'); assert.equal(res.status, 401);
  const idx = await fetch(s.base + '/'); assert.match(idx.headers.get('content-type'), /text\/html/); assert.equal(idx.headers.get('x-frame-options'), 'DENY');
  await s.close();
});

test('static files: only index.html, js, css, assets; no path traversal', async () => {
  const s = await start();
  for (const p of ['/server.js', '/server/db.js', '/data/skillbridge.db', '/package.json', '/tests/api.test.js', '/../server.js', '/js/../server.js', '/%2e%2e/server.js', '/js/%2e%2e/server.js', '/.git/config'])
    assert.notEqual((await fetch(s.base + p)).status, 200, p);
  assert.equal((await fetch(s.base + '/js/scoring.js')).status, 200); assert.equal((await fetch(s.base + '/css/style.css')).status, 200);
  await s.close();
});

test('CSRF: cross-origin and non-JSON writes are refused', async () => {
  const s = await start(); const c = s.client();
  const cross = await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' }, { origin: 'http://evil.example' });
  assert.equal(cross.status, 403);
  const form = await fetch(s.base + '/api/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=aisha@demo.om&password=demo1234' });
  assert.equal(form.status, 415);
  const bad = await fetch(s.base + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(bad.status, 400);
  await s.close();
});

test('import adds students and listings (validated); bad data changes nothing; reset restores the seed', async () => {
  const s = await start(); const c = s.client(); await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  const bad = await c('POST', '/api/import', { students: [{ name: 'A', major: 'B', skills: [{ name: 'x', level: 'Expert' }] }], listings: [] });
  assert.equal(bad.status, 400); assert.equal((await c('GET', '/api/students')).json.students.length, 3);
  const ok = await c('POST', '/api/import', { students: [{ name: 'Judge S', major: 'M', skills: [{ name: 'Python', level: 'Beginner' }] }], listings: [Object.assign({}, good, { title: 'Judge Job', omanisation: true })] });
  assert.equal(ok.status, 201);
  assert.equal((await c('GET', '/api/students')).json.students.length, 4); assert.equal((await c('GET', '/api/listings')).json.listings.length, 8);
  assert.equal((await c('POST', '/api/reset', {})).status, 200);
  assert.equal(s.server.db.prepare('SELECT COUNT(*) n FROM listings').get().n, 7); assert.equal(s.server.db.prepare('SELECT COUNT(*) n FROM students').get().n, 3);
  assert.equal((await c('GET', '/api/me')).json.user, null, 'sessions are cleared by reset');
  await s.close();
});

// ---- CV text extraction ----
const { makePdf, makeDocx } = require('./helpers/files.js');
const b64 = b => Buffer.from(b).toString('base64');
function filesIn(dir) { let n = 0; for (const f of fs.readdirSync(dir, { withFileTypes: true })) n += f.isDirectory() ? filesIn(path.join(dir, f.name)) : 1; return n; }

test('cv extract: anonymous 401, employer 403, student gets text from txt, real pdf and real docx', async () => {
  const s = await start(); const c = s.client();
  const body = { filename: 'cv.txt', data: b64('Skills: Python, Excel') };
  assert.equal((await c('POST', '/api/cv/extract', body)).status, 401);
  const e = s.client(); await e('POST', '/api/login', { email: 'employer@demo.om', password: 'demo1234' });
  assert.equal((await e('POST', '/api/cv/extract', body)).status, 403);
  await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  let r = await c('POST', '/api/cv/extract', body); assert.equal(r.status, 200); assert.equal(r.json.text, 'Skills: Python, Excel');
  r = await c('POST', '/api/cv/extract', { filename: 'My CV.PDF', data: b64(makePdf('Name: Salim Al Busaidi. Python and SQL (Muscat)')) });
  assert.equal(r.status, 200); assert.match(r.json.text, /Salim Al Busaidi\. Python and SQL/); assert.doesNotMatch(r.json.text, /of 1 --/);
  r = await c('POST', '/api/cv/extract', { filename: 'cv.docx', data: b64(await makeDocx('Major: Finance\nExcel & Teamwork')) });
  assert.equal(r.status, 200); assert.match(r.json.text, /Major: Finance/); assert.match(r.json.text, /Excel & Teamwork/);
  await s.close();
});

test('cv extract: wrong type, fake files, empty, scanned pdf, too large, bad json', async () => {
  const s = await start(); const c = s.client(); await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  const post = (filename, buf) => c('POST', '/api/cv/extract', { filename, data: b64(buf) });
  assert.equal((await post('cv.exe', 'MZ....')).status, 415);
  assert.equal((await post('cv', 'hello')).status, 415);
  assert.equal((await post('cv.pdf', 'this is not a pdf')).status, 400);
  assert.equal((await post('cv.docx', 'this is not a zip')).status, 400);
  assert.equal((await post('cv.txt', Buffer.from([0x80, 0, 1, 2]))).status, 400, 'binary renamed to .txt');
  assert.equal((await post('cv.pdf', Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('garbage not a real pdf')]))).status, 400, 'right magic bytes, broken body');
  assert.equal((await c('POST', '/api/cv/extract', { filename: 'cv.txt', data: '' })).status, 400);
  assert.equal((await c('POST', '/api/cv/extract', { filename: 'cv.txt' })).status, 400);
  assert.equal((await c('POST', '/api/cv/extract', { filename: 'cv.txt', data: '!!notbase64!!' })).status, 400);
  assert.equal((await post('cv.pdf', makePdf(''))).status, 422, 'a pdf with no text asks the student to paste it');
  assert.equal((await post('cv.txt', '   \n  ')).status, 422);
  assert.equal((await post('cv.txt', Buffer.alloc(2 * 1024 * 1024 + 1, 97))).status, 413);
  assert.equal((await post('cv.txt', Buffer.alloc(2 * 1024 * 1024, 97))).status, 200, 'exactly 2 MB is accepted');
  assert.equal((await c('POST', '/api/cv/extract', { filename: 'cv.txt', data: 'x'.repeat(4 * 1024 * 1024) })).status, 413, 'body over the route limit');
  const raw = await fetch(s.base + '/api/cv/extract', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' }); assert.equal(raw.status, 415);
  await s.close();
});

test('cv extract: stores nothing (no rows, no files written)', async () => {
  const s = await start(); const c = s.client(); await c('POST', '/api/login', { email: 'aisha@demo.om', password: 'demo1234' });
  const before = filesIn(tmp), tablesBefore = JSON.stringify(s.server.db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all());
  const marker = 'UNIQUE-CV-MARKER-12345';
  await c('POST', '/api/cv/extract', { filename: 'cv.pdf', data: b64(makePdf(marker)) });
  await c('POST', '/api/cv/extract', { filename: 'cv.docx', data: b64(await makeDocx(marker)) });
  assert.equal(filesIn(tmp), before, 'no temp file created');
  assert.equal(JSON.stringify(s.server.db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all()), tablesBefore);
  const dump = s.server.db.prepare('SELECT name FROM students').all().concat(s.server.db.prepare('SELECT skey FROM student_skills').all());
  assert.ok(!JSON.stringify(dump).includes(marker));
  await s.close();
  assert.ok(!fs.readFileSync(s.dbFile).includes(marker), 'text not in the database file');
});

// ---- hiring flow: apply, shortlist, accept ----
async function login(s, email) { const c = s.client(); const r = await c('POST', '/api/login', { email, password: 'demo1234' }); assert.equal(r.status, 200); return c; }
async function otherEmployer(s) { const c = s.client(); const r = await c('POST', '/api/register', { role: 'employer', email: 'other@firm.om', password: 'longenough1', name: 'Other Firm' }); assert.equal(r.status, 201); return c; }
const jobIdOf = async (c, title) => (await c('GET', '/api/listings')).json.listings.find(l => l.title === title).id;

test('hiring: seed has applications and every seeded listing belongs to the demo employer', async () => {
  const s = await start(); const e = await login(s, 'employer@demo.om');
  const jobs = (await e('GET', '/api/employer/jobs')).json.jobs;
  assert.equal(jobs.length, 7); assert.ok(jobs.every(j => j.listing.status === 'open'));
  const counts = Object.fromEntries(jobs.map(j => [j.listing.title, j.applicants]));
  assert.deepEqual([counts['Junior Data Analyst'], counts['Software Developer Intern'], counts['Logistics Coordinator'], counts['Junior Accountant']], [3, 2, 2, 0]);
  assert.equal(s.server.db.prepare('SELECT COUNT(*) n FROM listings WHERE employer_id IS NULL').get().n, 0);
  await s.close();
});

test('hiring: a student applies once only; the status is returned; roles are guarded', async () => {
  const s = await start(); const c = await login(s, 'aisha@demo.om');
  const id = await jobIdOf(c, 'Junior Accountant');
  assert.equal((await s.client()('POST', '/api/listings/' + id + '/apply', {})).status, 401);
  assert.equal((await (await login(s, 'employer@demo.om'))('POST', '/api/listings/' + id + '/apply', {})).status, 403);
  let r = await c('POST', '/api/listings/' + id + '/apply', {}); assert.equal(r.status, 201); assert.equal(r.json.application.status, 'applied');
  r = await c('POST', '/api/listings/' + id + '/apply', {}); assert.equal(r.status, 409); assert.equal(r.json.error.code, 'already_applied');
  assert.equal(s.server.db.prepare('SELECT COUNT(*) n FROM applications WHERE job_id = ?').get(Number(id)).n, 1);
  assert.equal((await c('POST', '/api/listings/9999/apply', {})).status, 404);
  const mine = (await c('GET', '/api/applications')).json.applications; assert.ok(mine.some(a => a.jobId === id && a.status === 'applied'));
  await s.close();
});

test('hiring: students cannot call employer routes', async () => {
  const s = await start(); const c = await login(s, 'aisha@demo.om');
  for (const [m, u] of [['GET', '/api/employer/jobs'], ['GET', '/api/employer/jobs/1/applicants'], ['GET', '/api/employer/shortlisted'], ['POST', '/api/employer/applications/1/shortlist'], ['POST', '/api/employer/applications/1/accept']]) {
    assert.equal((await c(m, u, m === 'POST' ? {} : undefined)).status, 403, m + ' ' + u);
    assert.equal((await s.client()(m, u, m === 'POST' ? {} : undefined)).status, 401, 'anonymous ' + u);
  }
  assert.equal((await c('GET', '/api/applications')).status, 200);
  await s.close();
});

test('hiring: shortlist, accept closes the job and rejects the others, no reopening, closed jobs are hidden', async () => {
  const s = await start(); const e = await login(s, 'employer@demo.om'); const st = await login(s, 'aisha@demo.om');
  const id = await jobIdOf(e, 'Junior Data Analyst');
  const apps = (await e('GET', '/api/employer/jobs/' + id + '/applicants')).json.applicants;
  assert.equal(apps.length, 3); assert.ok(apps.every(a => a.status === 'applied' && a.student.skills));
  const [a1, a2] = apps;
  assert.equal((await e('POST', '/api/employer/applications/' + a1.applicationId + '/accept', {})).status, 409, 'must be shortlisted first');
  assert.equal((await e('POST', '/api/employer/applications/' + a1.applicationId + '/shortlist', {})).status, 200);
  assert.equal((await e('POST', '/api/employer/applications/' + a1.applicationId + '/shortlist', {})).status, 409, 'cannot shortlist twice');
  await e('POST', '/api/employer/applications/' + a2.applicationId + '/shortlist', {});
  const sl = (await e('GET', '/api/employer/shortlisted')).json.groups; assert.equal(sl.length, 1); assert.equal(sl[0].applicants.length, 2);
  const r = await e('POST', '/api/employer/applications/' + a1.applicationId + '/accept', {}); assert.equal(r.status, 200); assert.equal(r.json.jobStatus, 'closed');
  const after = (await e('GET', '/api/employer/jobs/' + id + '/applicants')).json.applicants;
  assert.deepEqual(after.map(a => a.status).sort(), ['accepted', 'rejected', 'rejected']); assert.equal(after.find(a => a.applicationId === a1.applicationId).status, 'accepted');
  assert.equal((await e('GET', '/api/employer/shortlisted')).json.groups.length, 0);
  const job = (await e('GET', '/api/employer/jobs')).json.jobs.find(j => j.listing.id === id); assert.equal(job.listing.status, 'closed'); assert.equal(job.accepted.name, after.find(a => a.status === 'accepted').student.name);
  assert.equal((await e('POST', '/api/employer/applications/' + a2.applicationId + '/accept', {})).status, 409, 'closed job cannot accept again');
  assert.equal((await e('POST', '/api/employer/applications/' + a2.applicationId + '/shortlist', {})).status, 409);
  assert.ok(!(await st('GET', '/api/listings')).json.listings.some(l => l.id === id), 'closed job hidden from students');
  assert.equal((await st('POST', '/api/listings/' + id + '/apply', {})).status, 404, 'cannot apply to a closed job');
  assert.equal((await st('GET', '/api/listings')).json.listings.length, 6);
  await s.close();
});

test('hiring: another employer is refused (jobs, applicants, shortlist, accept)', async () => {
  const s = await start(); const owner = await login(s, 'employer@demo.om'); const other = await otherEmployer(s);
  const id = await jobIdOf(owner, 'Junior Data Analyst');
  const app = (await owner('GET', '/api/employer/jobs/' + id + '/applicants')).json.applicants[0];
  assert.equal((await other('GET', '/api/employer/jobs')).json.jobs.length, 0, 'sees none of the demo employer jobs');
  assert.equal((await other('GET', '/api/employer/jobs/' + id + '/applicants')).status, 404);
  assert.equal((await other('POST', '/api/employer/applications/' + app.applicationId + '/shortlist', {})).status, 404);
  assert.equal((await other('POST', '/api/employer/applications/' + app.applicationId + '/accept', {})).status, 404);
  assert.equal(s.server.db.prepare('SELECT status FROM applications WHERE id = ?').get(Number(app.applicationId)).status, 'applied', 'nothing changed');
  await s.close();
});

test('hiring: an employer-created listing starts open and applications survive a restart', async () => {
  const s = await start(); const other = await otherEmployer(s);
  const made = await other('POST', '/api/listings', good); assert.equal(made.status, 201); assert.equal(made.json.listing.status, 'open');
  const st = await login(s, 'khalid@demo.om'); assert.equal((await st('POST', '/api/listings/' + made.json.listing.id + '/apply', {})).status, 201);
  const file = s.dbFile; await s.close();
  const s2 = await start(file); const o2 = s2.client(); await o2('POST', '/api/login', { email: 'other@firm.om', password: 'longenough1' });
  const jobs = (await o2('GET', '/api/employer/jobs')).json.jobs; assert.equal(jobs.length, 1); assert.equal(jobs[0].applicants, 1);
  await s2.close();
});

test('migration: an older database keeps its data, gains status and the applications table, and unowned listings go to the demo employer', async () => {
  const { DatabaseSync } = require('node:sqlite'); const dbm = require('../server/db.js');
  const file = path.join(tmp, 'old.db'); const seeded = dbm.open(file); dbm.seedIfEmpty(seeded);
  seeded.exec('DROP TABLE applications; ALTER TABLE listings DROP COLUMN status;'); seeded.exec("UPDATE listings SET employer_id = NULL WHERE title = 'Junior Accountant'"); seeded.close();
  const s = await start(file); const e = await login(s, 'employer@demo.om');
  const jobs = (await e('GET', '/api/employer/jobs')).json.jobs; assert.equal(jobs.length, 7, 'unowned listing assigned'); assert.ok(jobs.every(j => j.listing.status === 'open'));
  assert.equal((await e('GET', '/api/students')).json.students.length, 3);
  assert.equal(s.server.db.prepare('SELECT COUNT(*) n FROM applications').get().n, 0);
  await s.close();
});

test('my applications: list with job summary, withdraw own application only, re-apply after withdrawing', async () => {
  const s = await start(); const a = await login(s, 'aisha@demo.om'); const k = await login(s, 'khalid@demo.om');
  const list = (await a('GET', '/api/applications')).json.applications; assert.equal(list.length, 2);
  assert.deepEqual(list.map(x => x.job.title).sort(), ['Junior Data Analyst', 'Software Developer Intern']); assert.ok(list.every(x => x.status === 'applied' && x.job.status === 'open' && x.id && x.job.company === 'Gulf Talent Demo Co.'));
  const mine = list[0];
  assert.equal((await s.client()('POST', '/api/applications/' + mine.id + '/withdraw', {})).status, 401);
  assert.equal((await (await login(s, 'employer@demo.om'))('POST', '/api/applications/' + mine.id + '/withdraw', {})).status, 403);
  assert.equal((await k('POST', '/api/applications/' + mine.id + '/withdraw', {})).status, 404, 'cannot withdraw someone else\'s application');
  assert.equal((await a('POST', '/api/applications/' + mine.id + '/withdraw', {})).status, 200);
  assert.equal((await a('GET', '/api/applications')).json.applications.length, 1);
  assert.equal((await a('POST', '/api/applications/' + mine.id + '/withdraw', {})).status, 404, 'already gone');
  assert.equal((await a('POST', '/api/listings/' + mine.jobId + '/apply', {})).status, 201, 'can apply again after withdrawing');
  await s.close();
});

test('my applications: accepted, rejected and closed-job applications cannot be withdrawn', async () => {
  const s = await start(); const e = await login(s, 'employer@demo.om'); const a = await login(s, 'aisha@demo.om');
  const id = await jobIdOf(e, 'Junior Data Analyst'); const apps = (await e('GET', '/api/employer/jobs/' + id + '/applicants')).json.applicants;
  const aisha = apps.find(x => x.student.name === 'Aisha Al Balushi'), other = apps.find(x => x.student.name === 'Khalid Al Harthi');
  await e('POST', '/api/employer/applications/' + other.applicationId + '/shortlist', {}); await e('POST', '/api/employer/applications/' + other.applicationId + '/accept', {});
  const mine = (await a('GET', '/api/applications')).json.applications.find(x => x.jobId === id);
  assert.equal(mine.status, 'rejected'); assert.equal(mine.job.status, 'closed');
  assert.equal((await a('POST', '/api/applications/' + mine.id + '/withdraw', {})).status, 409);
  assert.ok(aisha);
  await s.close();
});
