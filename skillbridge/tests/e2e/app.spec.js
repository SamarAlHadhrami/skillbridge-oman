// Run: node app.spec.js [filter]   (needs: npm install + npx playwright install chromium in this folder)
const fs = require('fs');
const path = require('path');
const { run, startServer, openPage, ok, eq, SHOTS } = require('./harness.js');

const tests = [];
function test(req, name, fn) { tests.push({ req, name, fn }); }

// ---------- helpers ----------
const api = (p, url) => p.evaluate(u => fetch(u).then(r => r.json()), url);
const cards = p => p.$$eval('.job', els => els.map(e => ({ id: e.dataset.id, title: e.querySelector('.job-title').textContent, pct: e.querySelector('.pct').textContent, pts: e.querySelector('p.small').textContent.trim() })));
const titles = p => p.$$eval('.job .job-title', e => e.map(x => x.textContent));
const toasts = p => p.$$eval('.toast', els => els.map(e => e.textContent));
const summary = p => p.textContent('[role=status]:not(.toast)');
async function demoStudent(p) { await p.goto(p.base + '/#/login'); await p.click('#demo-student'); await p.waitForSelector('.job'); }
async function demoEmployer(p) { await p.goto(p.base + '/#/login'); await p.click('#demo-employer'); await p.waitForSelector('.card input[list="dl-sectors"]'); }
async function loginAs(p, email, pw) { await p.goto(p.base + '/#/login'); await p.fill('#au-email', email); await p.fill('#au-password', pw || 'demo1234'); await p.click('#login-submit'); }
async function logout(p) { await p.click('#logout'); await p.waitForSelector('.hero'); }
async function goTab(p, k, sel) { await p.click('#tab-' + k); await p.waitForSelector(sel || 'main h2'); }
async function switchTo(p, name) { await p.selectOption('#student-switch', { label: name }); }
async function register(p, role, o) {
  await registerRaw(p, role, o);
  if (role === 'student') { await p.waitForSelector('#cv-skip'); await p.click('#cv-skip'); }   // new students land on the CV page first
}
async function registerRaw(p, role, o) {
  await p.goto(p.base + '/#/register'); await p.click('#role-' + role);
  await p.fill('#au-name', o.name); if (role === 'student') await p.fill('#au-major', o.major);
  await p.fill('#au-email', o.email); await p.fill('#au-password', o.password || 'longenough1'); await p.click('#register-submit');
}
async function toggleLang(p) { await p.click('.lang-btn'); }
const NAMES = ['Aisha Al Balushi', 'Khalid Al Harthi', 'Maryam Al Hinai'];
async function addListing(p, o) {
  const L = o.ar ? { t: 'المسمى', add: 'إضافة الفرصة', addSkill: 'إضافة مهارة' } : { t: 'Title', add: 'Add listing', addSkill: 'Add skill' };
  await p.locator(`.card label:has-text("${L.t}") input`).first().fill(o.title);
  await p.locator('.card input[list="dl-sectors"]').fill(o.sector || 'Retail'); await p.locator('.card input[list="dl-locations"]').fill(o.location || 'Muscat');
  await p.locator('.card select').first().selectOption(o.type || 'Job');
  if (o.oman) await p.check('#emp-oman');
  const rows = o.skills;
  for (let i = 0; i < rows.length; i++) {
    if (i > 0) await p.click(`button:has-text("${L.addSkill}") >> nth=-1`);
    const row = p.locator('.skill-form-row').nth(i);
    await row.locator('input').fill(rows[i][0]); await row.locator('select').nth(0).selectOption(rows[i][1]); await row.locator('select').nth(1).selectOption(rows[i][2]);
  }
  await p.click(`button:has-text("${L.add}")`);
}

// independent reference (integer remainder rounding, separate from the app)
function key(n) { return n.trim().split(/\s+/).join(' ').toLowerCase(); }
const LV = { Beginner: 1, Intermediate: 2, Advanced: 3 };
function refPct(l, st) {
  const have = {}; st.skills.forEach(s => { have[key(s.name)] = Math.max(have[key(s.name)] || 0, LV[s.level]); });
  let e = 0, t = 0;
  l.skills.forEach(r => { const w = r.need === 'Essential' ? 2 : 1, h = have[key(r.name)] || 0; t += 2 * w; e += h === 0 ? 0 : h >= LV[r.minLevel] ? 2 * w : w; });
  if (!t) return 0; const q = Math.floor(100 * e / t), rem = 100 * e - q * t; return 2 * rem >= t ? q + 1 : q;
}
function refTop(listings, st) {
  const have = {}; st.skills.forEach(s => { have[key(s.name)] = Math.max(have[key(s.name)] || 0, LV[s.level]); });
  const g = {};
  listings.forEach(l => l.skills.forEach(r => { const k = key(r.name), w = r.need === 'Essential' ? 2 : 1, h = have[k] || 0, x = h >= LV[r.minLevel] ? 0 : h === 0 ? w : w / 2; g[k] = g[k] || { g: 0, n: 0 }; if (x > 0) { g[k].g += x; g[k].n++; } }));
  return Object.keys(g).filter(k => g[k].g > 0).sort((a, b) => g[b].g - g[a].g || g[b].n - g[a].n || (a < b ? -1 : 1)).slice(0, 3);
}
const topCards = p => p.$$eval('.top-card', els => els.map(e => ({ skill: e.querySelector('h3').textContent, gain: e.querySelector('.chip').textContent, learn: e.querySelector('p').textContent, course: e.querySelector('.course').textContent })));

// ---------- landing, auth, guards ----------
test('Landing', 'landing page: hero, 3 steps, 6 features, Omanisation, Vision 2040, footer, buttons', async p => {
  await p.goto(p.base + '/'); await p.waitForSelector('.hero');
  ok((await p.textContent('.hero h1')).includes('Know exactly what to learn'));
  eq(await p.locator('.steps .step').count(), 3); eq(await p.locator('.features .feature').count(), 6);
  ok((await p.textContent('.band-oman')).includes('never changes a match percentage'));
  ok((await p.textContent('.vision')).includes('Vision 2040')); ok(await p.isVisible('.footer'));
  ok(await p.isVisible('.hero-art'), 'hero illustration');
  ok(await p.isVisible('#nav-login') && await p.isVisible('#nav-register'));
  await p.click('#nav-register'); await p.waitForSelector('#register-submit'); eq(new URL(p.url()).hash, '#/register');
  await p.goto(p.base + '/'); await p.click('text=Get started'); eq(new URL(p.url()).hash, '#/register');
  await p.goto(p.base + '/'); await p.click('#hero-demo'); await p.waitForSelector('.job'); eq(new URL(p.url()).hash, '#/student/matches');
});
test('Auth: register student', 'register student, lands in app with 0 skills (all 0%, no NaN); logout; login again', async p => {
  await register(p, 'student', { name: 'Noor Al Said', major: 'Biology', email: 'noor@test.om' });
  await p.waitForSelector('.job'); eq(new URL(p.url()).hash, '#/student/matches');
  eq(await p.$eval('#student-switch', s => s.selectedOptions[0].textContent), 'Noor Al Said');
  const c = await cards(p); eq(c.length, 7); ok(c.every(x => x.pct === '0%')); ok(!(await p.textContent('body')).includes('NaN'));
  ok((await toasts(p)).some(t => t.includes('Account created')));
  await logout(p);
  await loginAs(p, 'noor@test.om', 'longenough1'); await p.waitForSelector('.job'); eq((await cards(p)).length, 7);
});
test('Auth: register employer', 'register employer lands in the employer area with the company name', async p => {
  await register(p, 'employer', { name: 'Blue Dune Co.', email: 'hr@bluedune.om' });
  await p.waitForSelector('.card input[list="dl-sectors"]'); eq(new URL(p.url()).hash, '#/employer');
  ok((await p.textContent('main')).includes('Blue Dune Co.')); ok(await p.isVisible('#emp-oman'));
  eq(await p.locator('#tab-matches').count(), 0, 'employers have no student tabs');
});
test('Auth: register errors', 'empty form, bad email, short password and duplicate email each show a clear error', async p => {
  await p.goto(p.base + '/#/register'); await p.click('#register-submit'); await p.waitForSelector('.errors li');
  let e = await p.$$eval('.errors li', l => l.map(x => x.textContent)); ok(e.length >= 3, 'empty: ' + e);
  ok(await p.locator('.invalid').count() >= 3, 'invalid highlight');
  await p.fill('#au-name', 'A B'); await p.fill('#au-major', 'M'); await p.fill('#au-email', 'not-an-email'); await p.fill('#au-password', 'short'); await p.click('#register-submit'); await p.waitForFunction(() => /8 characters/.test((document.querySelector('.errors') || {}).textContent || ''));
  e = await p.$$eval('.errors li', l => l.map(x => x.textContent)); ok(e.some(x => x.includes('valid email')) && e.some(x => x.includes('8 characters')), e.join('|'));
  await p.fill('#au-email', 'aisha@demo.om'); await p.fill('#au-password', 'longenough1'); await p.click('#register-submit');
  await p.waitForFunction(() => /already registered/.test((document.querySelector('.errors') || {}).textContent || ''));
  eq(new URL(p.url()).hash, '#/register');
});
test('Auth: login errors, logout', 'wrong password stays on login with an error; correct login works; logout returns to landing and kills the session', async p => {
  await loginAs(p, 'aisha@demo.om', 'wrong-pass-1'); await p.waitForSelector('.errors');
  ok((await p.textContent('.errors')).includes('Wrong email or password')); eq(new URL(p.url()).hash, '#/login');
  eq((await api(p, '/api/me')).user, null);
  await p.fill('#au-password', 'demo1234'); await p.click('#login-submit'); await p.waitForSelector('.job');
  eq((await api(p, '/api/me')).user.name, 'Aisha Al Balushi');
  await logout(p); eq(new URL(p.url()).hash, '#/'); eq((await api(p, '/api/me')).user, null);
  await p.goBack().catch(() => {}); await p.waitForTimeout(300);
  ok(!(await p.locator('.job').count()), 'app content visible after logout');
  const cookies = await p.ctx.cookies(); ok(!cookies.some(c => c.name === 'sb_session' && c.value), 'cookie cleared');
});
test('Auth: cookie flags', 'session cookie is HttpOnly and SameSite=Lax; not readable from JS', async p => {
  await demoStudent(p);
  const c = (await p.ctx.cookies()).find(x => x.name === 'sb_session'); ok(c, 'cookie'); eq([c.httpOnly, c.sameSite], [true, 'Lax']);
  eq(await p.evaluate(() => document.cookie), '');
});
test('Auth: route guards', 'anonymous and wrong-role visitors are redirected; login page redirects when logged in; unknown routes show 404', async p => {
  for (const h of ['#/student/matches', '#/student/profile', '#/student/whatif', '#/student/top3', '#/employer']) {
    await p.goto(p.base + '/' + h); await p.waitForSelector('#login-submit'); eq(new URL(p.url()).hash, '#/login', h);
  }
  await demoStudent(p);
  await p.goto(p.base + '/#/employer'); await p.waitForSelector('.job'); eq(new URL(p.url()).hash, '#/student/matches', 'student -> employer redirect');
  await p.evaluate(() => { location.hash = '#/login'; }); await p.waitForSelector('.job'); eq(new URL(p.url()).hash, '#/student/matches');
  await p.evaluate(() => { location.hash = '#/register'; }); await p.waitForSelector('.job');
  await logout(p); await demoEmployer(p);
  await p.evaluate(() => { location.hash = '#/student/top3'; }); await p.waitForSelector('.card input[list="dl-sectors"]'); eq(new URL(p.url()).hash, '#/employer', 'employer -> student redirect');
  for (const h of ['#/nope', '#/student/xyz', '#/student/matches/extra', '#/employer/x']) {
    await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector('text=Page not found'); ok(await p.isVisible('text=Go to home'), h);
  }
  await p.click('text=Go to home'); await p.waitForSelector('.hero');
  eq((await p.evaluate(() => fetch('/api/students').then(r => r.status))), 200, 'still logged in as employer after navigation');
});
test('Auth: Enter key + demo employer', 'Enter submits the login form; demo employer button works', async p => {
  await p.goto(p.base + '/#/login'); await p.fill('#au-email', 'khalid@demo.om'); await p.fill('#au-password', 'demo1234'); await p.press('#au-password', 'Enter');
  await p.waitForSelector('.job'); eq((await api(p, '/api/me')).user.name, 'Khalid Al Harthi');
  await logout(p); await demoEmployer(p); eq((await api(p, '/api/me')).user.role, 'employer');
});

// ---------- student area: challenge checklist ----------
test('Challenge: seed + sort + switcher', '3 students, 7 listings in 7 sectors, sorted high to low, student switcher gives golden numbers', async p => {
  await demoStudent(p);
  const c = await cards(p);
  eq(c.map(x => x.pct), ['100%', '50%', '50%', '43%', '38%', '38%', '17%']); eq(c[0].title, 'Software Developer Intern');
  eq(c.map(x => x.pts), ['8 / 8 pts', '4 / 8 pts', '3 / 6 pts', '3 / 7 pts', '3 / 8 pts', '3 / 8 pts', '1 / 6 pts']);
  eq(await p.$$eval('#student-switch option', o => o.map(x => x.textContent)), NAMES);
  const ls = (await api(p, '/api/listings')).listings; eq(ls.length, 7); eq(new Set(ls.map(l => l.sector)).size, 7);
  await switchTo(p, 'Khalid Al Harthi'); eq((await cards(p)).map(x => x.pct), ['100%', '50%', '33%', '33%', '29%', '25%', '13%']);
  await switchTo(p, 'Maryam Al Hinai'); eq((await cards(p)).map(x => x.pct), ['100%', '83%', '63%', '63%', '63%', '14%', '0%']);
  eq((await summary(p)).trim(), '7 listings - 2 at 70% or more');
  ok(await p.isVisible('.badge-demo'), 'Demo mode label');
});
test('Challenge: scoring rules end to end', 'Essential=2, Desirable=1; full/half/zero; PRD examples A (40%) and C (37.5 -> 38%) via employer listing and student profile', async p => {
  await register(p, 'student', { name: 'Rule Checker', major: 'X', email: 'rules@test.om' }); await p.waitForSelector('.job');
  await goTab(p, 'profile', '#pf-skill');
  for (const [n, l] of [['Python', 'Intermediate'], ['SQL', 'Beginner']]) { await p.fill('#pf-skill', n); await p.selectOption('.card:has(#pf-skill) .row select', l); await p.click('button:has-text("Add skill")'); await p.waitForSelector(`button[aria-label="Remove ${n}"]`); }
  await logout(p); await demoEmployer(p);
  await addListing(p, { title: 'A Example', skills: [['Python', 'Essential', 'Advanced'], ['SQL', 'Essential', 'Intermediate'], ['Excel', 'Desirable', 'Beginner']] });
  await p.waitForSelector('.scored');
  await addListing(p, { title: 'C Example', skills: [['Python', 'Essential', 'Advanced'], ['SQL', 'Essential', 'Beginner'], ['Excel', 'Essential', 'Beginner'], ['Power BI', 'Desirable', 'Beginner'], ['Teamwork', 'Desirable', 'Beginner']] });
  await logout(p); await loginAs(p, 'rules@test.om', 'longenough1'); await p.waitForSelector('.job');
  const c = await cards(p);
  eq(c.find(x => x.title === 'A Example').pct, '40%'); eq(c.find(x => x.title === 'A Example').pts, '2 / 5 pts');
  eq(c.find(x => x.title === 'C Example').pct, '38%'); eq(c.find(x => x.title === 'C Example').pts, '3 / 8 pts');
  await p.locator('.job', { hasText: 'A Example' }).locator('button:has-text("Show math")').click();
  const txt = await p.textContent('.job:has-text("A Example") .drawer'); ok(txt.includes('1 / 2') && txt.includes('0 / 1') && txt.includes('Earned 2 / Total 5'), txt);
  await p.locator('.job', { hasText: 'C Example' }).locator('button:has-text("Show math")').click();
  const line = await p.textContent('.job:has-text("C Example") .math-total'); ok(line.includes('37.5') && line.includes('(.5 rounds up)') && line.includes('38%'), line);
});
test('M4: gap report + math drawer', 'gap report shows Met / Below (current vs required) / Missing; math total equals card %; .5 note only when exact', async p => {
  await demoStudent(p);
  await p.locator('.job', { hasText: 'Junior Data Analyst' }).locator('button:has-text("Gap report")').click();
  const txt = await p.textContent('.dialog'); ok(/Met/.test(txt) && /Below level/.test(txt) && /Missing/.test(txt));
  ok(txt.includes('Beginner -> needs Intermediate'), txt); ok(/Excel/.test(txt) && /Data Analysis/.test(txt) && /Power BI/.test(txt));
  await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 0); eq(await p.evaluate(() => document.activeElement.textContent), 'Gap report', 'focus returns');
  for (const c of await cards(p)) {
    await p.locator(`.job[data-id="${c.id}"] button:has-text("Show math")`).click();
    const line = await p.textContent(`.job[data-id="${c.id}"] .math-total`);
    ok(line.includes('-> ' + c.pct), line + ' vs ' + c.pct);
    eq(line.includes('(.5 rounds up)'), /= [\d.]*\.5 ->/.test(line), line);
  }
});
test('M1: profile persists', 'add skill (dup case = update, no duplicate), change level, remove, edit name/major; all survive reload', async p => {
  await demoStudent(p); await goTab(p, 'profile', '#pf-skill');
  const n0 = await p.locator('.skill-row').count();
  await p.fill('#pf-skill', '  Power   BI '); await p.click('button:has-text("Add skill")'); await p.waitForSelector('button[aria-label="Remove Power BI"]');
  eq(await p.locator('.skill-row').count(), n0 + 1);
  for (const v of ['POWER bi', ' power  bi']) { await p.fill('#pf-skill', v); await p.selectOption('.card:has(#pf-skill) .row select', 'Advanced'); await p.click('button:has-text("Add skill")'); }
  await p.waitForTimeout(300); eq(await p.locator('.skill-row').count(), n0 + 1, 'duplicate created'); ok((await toasts(p)).some(t => t.includes('Updated')));
  await p.fill('#pf-name', 'Aisha Edited'); await p.press('#pf-name', 'Tab'); await p.fill('#pf-major', 'Data Science'); await p.press('#pf-major', 'Tab'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('#pf-name');
  eq(await p.inputValue('#pf-name'), 'Aisha Edited'); eq(await p.inputValue('#pf-major'), 'Data Science');
  const me = (await api(p, '/api/students')).students.find(s => s.name === 'Aisha Edited'); eq(me.skills.filter(s => s.name.toLowerCase() === 'power bi').length, 1);
  eq(me.skills.find(s => s.name.toLowerCase() === 'power bi').level, 'Advanced');
  await p.click('button[aria-label="Remove Power BI"]'); await p.waitForTimeout(300); await p.reload(); await p.waitForSelector('#pf-skill'); eq(await p.locator('.skill-row').count(), n0);
  await p.fill('#pf-name', '   '); await p.press('#pf-name', 'Tab'); ok(await p.isVisible('.errors')); eq((await api(p, '/api/students')).students[0].name, 'Aisha Edited');
});
test('Demo mode: read-only others', 'viewing another student: profile inputs disabled, note shown, What-If Save disabled, own data untouched', async p => {
  await demoStudent(p); await switchTo(p, 'Khalid Al Harthi'); await goTab(p, 'profile', '#pf-skill');
  ok(await p.isDisabled('#pf-name') && await p.isDisabled('#pf-skill')); ok((await p.textContent('.note')).includes('Khalid Al Harthi'));
  await p.click('.note button'); eq(await p.$eval('#student-switch', s => s.selectedOptions[0].textContent), 'Aisha Al Balushi'); ok(!(await p.isDisabled('#pf-name')));
  await switchTo(p, 'Maryam Al Hinai'); await goTab(p, 'whatif', '#wi-skill');
  await p.fill('#wi-skill', 'Python'); await p.click('button:has-text("Apply change")'); ok(await p.isDisabled('button:has-text("Save to profile")'));
  const r = await p.evaluate(async () => (await fetch('/api/students/3', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Hacked', major: 'x', skills: [] }) })).status);
  eq(r, 403, 'server refuses editing another student');
});
test('M5: Top 3 + courses', 'Top 3 equals golden for each student, courses (<=2, free first, new tab) with fallback, filters do not apply, reacts to profile', async p => {
  await demoStudent(p); await goTab(p, 'top3', '.top-card');
  let t = await topCards(p);
  eq(t.map(x => x.skill), ['Communication', 'Customer Service', 'Data Analysis']);
  eq(t.map(x => x.gain), ['+5 pts across 3 listings', '+4 pts across 2 listings', '+3 pts across 2 listings']);
  eq(t.map(x => x.learn), ['Learn to: Advanced', 'Learn to: Intermediate', 'Learn to: Beginner']);
  const links = await p.$$eval('.top-card', cs => cs.map(c => [...c.querySelectorAll('a.course-link')].map(a => ({ href: a.href, target: a.target, rel: a.rel }))));
  eq(links.map(l => l.length), [2, 1, 0]); for (const l of links.flat()) { ok(l.href.startsWith('https://') && l.target === '_blank' && l.rel.includes('noopener')); }
  ok(t[2].course.includes('Data Analysis with Python'), 'old suggestion kept');
  await switchTo(p, 'Khalid Al Harthi'); eq((await topCards(p)).map(x => x.skill), ['Customer Service', 'Problem Solving', 'Data Analysis']);
  await switchTo(p, 'Maryam Al Hinai'); t = await topCards(p); eq(t.map(x => x.skill), ['Problem Solving', 'SQL', 'Safety (HSE)']);
  ok(t[1].course.includes('CS50 SQL')); ok(t[2].course.includes('Search for a Safety (HSE) course'));
  ok((await p.textContent('main')).includes('filters do not apply'));
  await switchTo(p, 'Aisha Al Balushi'); const before = await topCards(p);
  await goTab(p, 'matches', '.job'); await p.selectOption('select[aria-label="Sector"]', 'Retail'); await p.check('#f-oman');
  await goTab(p, 'top3', '.top-card'); eq(await topCards(p), before, 'Top 3 changed by filters');
  await goTab(p, 'profile', '#pf-skill'); await p.fill('#pf-skill', 'Data Analysis'); await p.selectOption('.card:has(#pf-skill) .row select', 'Beginner'); await p.click('button:has-text("Add skill")'); await p.waitForTimeout(300);
  await goTab(p, 'top3', '.top-card'); ok(!(await topCards(p)).some(x => x.skill === 'Data Analysis'), 'Top 3 did not change after adding a skill');
});
test('M9: filters + search', 'keyword, sector, type, combined, Omanisation-only, Clear, empty state, summary counts', async p => {
  await demoStudent(p);
  await p.fill('input[type=search]', '  POWER   bi '); eq(await titles(p), ['Junior Data Analyst']);
  await p.fill('input[type=search]', 'duqm'); eq(await titles(p), ['Network Support Technician']);
  await p.fill('input[type=search]', 'zzzz'); ok((await p.textContent('main')).includes('No listings match your filters.')); eq((await summary(p)).trim(), '0 listings - 0 at 70% or more');
  await p.click('button:has-text("Clear")'); eq((await titles(p)).length, 7);
  await p.selectOption('select[aria-label="Sector"]', 'Retail'); eq(await titles(p), ['Customer Experience Intern']);
  await p.selectOption('select[aria-label="Sector"]', ''); await p.selectOption('select[aria-label="Type"]', 'Internship'); eq((await titles(p)).length, 3);
  await p.selectOption('select[aria-label="Type"]', ''); await p.check('#f-oman'); eq((await titles(p)).sort(), ['Customer Experience Intern', 'Junior Accountant', 'Logistics Coordinator']);
  await p.selectOption('select[aria-label="Type"]', 'Internship'); eq(await titles(p), ['Customer Experience Intern']); eq((await summary(p)).trim(), '1 listings - 0 at 70% or more');
  await p.click('button:has-text("Clear")'); eq(await p.locator('#f-oman').isChecked(), false);
});
test('M10: What-If', 'preview changes %/rank/counter without touching the database; Clear discards; Save persists and updates Matches; switching clears', async p => {
  await demoStudent(p); await goTab(p, 'whatif', '#wi-skill');
  const before = JSON.stringify(await api(p, '/api/students'));
  await p.fill('#wi-skill', 'Communication'); await p.selectOption('.card:has(#wi-skill) .row select', 'Advanced'); await p.click('button:has-text("Apply change")');
  const rows = await p.$$eval('.table-wide tbody tr', r => r.map(x => ({ t: x.cells[0].textContent, pct: x.cells[1].textContent.replace(/\s+/g, ' ').trim(), rank: x.cells[2].textContent.replace(/\s+/g, ' ').trim() })));
  const lc = rows.find(x => x.t === 'Logistics Coordinator'); ok(lc.pct.startsWith('38% -> 63%'), lc.pct); ok(/up \d/.test(lc.rank), lc.rank);
  ok((await p.textContent('.counter')).includes('1 -> 1'));
  eq(JSON.stringify(await api(p, '/api/students')), before, 'DB changed by preview');
  await goTab(p, 'matches', '.job'); eq((await cards(p)).map(x => x.pct), ['100%', '50%', '50%', '43%', '38%', '38%', '17%']);
  await goTab(p, 'whatif', '#wi-skill'); await p.click('button:has-text("Clear")'); eq(await p.locator('.skill-list li').count(), 0); eq(JSON.stringify(await api(p, '/api/students')), before);
  await p.fill('#wi-skill', 'Communication'); await p.selectOption('.card:has(#wi-skill) .row select', 'Advanced'); await p.click('button:has-text("Apply change")');
  await switchTo(p, 'Khalid Al Harthi'); eq(await p.locator('.skill-list li').count(), 0, 'draft not cleared on switch'); await switchTo(p, 'Aisha Al Balushi');
  await p.fill('#wi-skill', 'Communication'); await p.selectOption('.card:has(#wi-skill) .row select', 'Advanced'); await p.click('button:has-text("Apply change")');
  await p.click('button:has-text("Save to profile")'); await p.waitForFunction(() => document.querySelectorAll('.skill-list li').length === 0); ok((await toasts(p)).includes('Saved to profile.'));
  await p.reload(); await p.waitForSelector('#wi-skill');
  ok((await api(p, '/api/students')).students[0].skills.some(s => s.name === 'Communication' && s.level === 'Advanced'));
  await goTab(p, 'matches', '.job'); eq((await cards(p)).find(x => x.title === 'Logistics Coordinator').pct, '63%');
  await goTab(p, 'top3', '.top-card'); ok(!(await topCards(p)).some(x => x.skill === 'Communication'));
});
test('Omanisation', 'exactly the 3 declared seed roles carry the single Omanisation badge (no Vision badge); tag changes no percentage or order', async p => {
  await demoStudent(p);
  eq((await p.$$eval('.job', e => e.filter(x => x.querySelector('.badge-oman')).map(x => x.querySelector('.job-title').textContent))).sort(), ['Customer Experience Intern', 'Junior Accountant', 'Logistics Coordinator']);
  eq(await p.locator('.badge-vision').count(), 0, 'old Vision badge must be gone'); eq(await p.locator('.job .badge-oman').count(), 3, 'one badge per tagged job');
  ok((await p.locator('.badge-oman').first().getAttribute('title')).includes('never changes the match score'));
  eq((await cards(p)).map(x => x.pct), ['100%', '50%', '50%', '43%', '38%', '38%', '17%'], 'golden order changed by tag');
  await logout(p); await demoEmployer(p);
  const sk = [['Excel', 'Essential', 'Intermediate'], ['SQL', 'Desirable', 'Beginner']];
  await addListing(p, { title: 'Twin Tagged', oman: true, skills: sk }); await p.waitForSelector('.scored');
  await addListing(p, { title: 'Twin Plain', skills: sk }); await p.waitForSelector('.scored-row');
  const rows = await p.$$eval('.scored-row', r => r.map(x => x.textContent)); eq(rows.length, 3);
  await p.click('#etab-jobs'); await p.waitForFunction(() => document.querySelectorAll('.my-listing').length === 9);
  await logout(p); await demoStudent(p);
  const c = await cards(p), a = c.find(x => x.title === 'Twin Tagged'), b = c.find(x => x.title === 'Twin Plain'); eq([a.pct, a.pts], [b.pct, b.pts]);
  ok(c.indexOf(b) < c.indexOf(a), 'equal score: order falls back to title A-Z, tag has no effect');
  eq(await p.locator('.job:has-text("Twin Tagged") .badge-oman').count(), 1); eq(await p.locator('.job:has-text("Twin Plain") .badge-oman').count(), 0);
});

// ---------- employer ----------
test('M6: employer validation', 'empty form, no Essential, duplicate skill, blank row each show an error and save nothing', async p => {
  await demoEmployer(p);
  const count = async () => (await api(p, '/api/listings')).listings.length;
  await p.click('button:has-text("Add listing")');
  let e = await p.$$eval('.errors li', l => l.map(x => x.textContent)); ok(e.length >= 5, 'empty: ' + e); eq(await count(), 7);
  await p.locator('.card label:has-text("Title") input').fill('Test Job'); await p.locator('.card input[list="dl-sectors"]').fill('Retail'); await p.locator('.card input[list="dl-locations"]').fill('Muscat');
  await p.locator('.card select').first().selectOption('Job');
  await p.locator('.skill-form-row input').nth(0).fill('Python'); await p.locator('.skill-form-row select').nth(0).selectOption('Desirable');
  await p.click('button:has-text("Add listing")'); e = await p.$$eval('.errors li', l => l.map(x => x.textContent)); ok(e.some(x => x.includes('Essential')), e.join('|'));
  await p.click('button:has-text("Add skill") >> nth=-1'); await p.locator('.skill-form-row input').nth(1).fill(' PYTHON ');
  await p.click('button:has-text("Add listing")'); e = await p.$$eval('.errors li', l => l.map(x => x.textContent)); ok(e.some(x => x.includes('already')), e.join('|'));
  await p.locator('.skill-form-row input').nth(1).fill(''); await p.click('button:has-text("Add listing")'); e = await p.$$eval('.errors li', l => l.map(x => x.textContent)); ok(e.some(x => x.includes('Row 2')), e.join('|'));
  ok(await p.locator('.invalid').count() > 0); eq(await count(), 7, 'saved despite errors'); eq(await p.locator('.card label:has-text("Title") input').first().inputValue(), 'Test Job', 'draft lost');
  await p.fill('.card label:has-text("Title") input', 'x'.repeat(61)); await p.locator('.skill-form-row input').nth(1).fill('SQL');
  await p.locator('.skill-form-row select').nth(0).selectOption('Essential'); await p.click('button:has-text("Add listing")'); ok((await p.textContent('.errors')).includes('too long')); eq(await count(), 7);
});
test('M6: employer success + scored panel', 'new listing: toast, "Scored for 3 students" with each % equal to the reference, My listings, visible to every student at once, survives reload', async p => {
  await demoEmployer(p);
  const skills = [[' python ', 'Essential', 'Beginner'], ['Problem   Solving', 'Essential', 'Intermediate'], ['Welding', 'Desirable', 'Beginner']];
  await addListing(p, { title: '  Data   Clerk ', sector: 'Tourism', location: 'Nizwa', type: 'Internship', oman: true, skills });
  await p.waitForSelector('.scored'); ok((await toasts(p)).some(t => t.includes('Listing added and scored for 3 students')), String(await toasts(p)));
  ok((await p.textContent('.scored h2')).includes('Scored for 3 students'));
  const st = (await api(p, '/api/students')).students, l = (await api(p, '/api/listings')).listings.find(x => x.title === 'Data Clerk'); ok(l, 'saved in DB'); eq(l.omanisation, true); eq(l.skills[0].name, 'python');
  const rows = await p.$$eval('.scored-row', r => r.map(x => [x.querySelector('.scored-name').textContent, x.querySelector('.scored-pct').textContent]));
  eq(rows, st.map(s => [s.name, refPct(l, s) + '%']));
  eq(await p.locator('.card input[list="dl-sectors"]').inputValue(), '', 'form cleared');
  await p.click('#etab-jobs'); await p.waitForSelector('.my-listing'); ok(await p.isVisible('.my-listing:has-text("Data Clerk") .badge-oman'));
  await p.reload(); await p.waitForSelector('.my-listing'); eq(await p.locator('.my-listing').count(), 8);
  await logout(p); await demoStudent(p); const mine = (await cards(p)).find(x => x.title === 'Data Clerk'); ok(mine, 'new listing visible in Matches immediately');
  eq(mine.pct, refPct(l, st[0]) + '%');
  await switchTo(p, 'Khalid Al Harthi'); eq((await cards(p)).find(x => x.title === 'Data Clerk').pct, refPct(l, st[1]) + '%');
  await switchTo(p, 'Maryam Al Hinai'); eq((await cards(p)).find(x => x.title === 'Data Clerk').pct, refPct(l, st[2]) + '%');
  eq((await summary(p)).trim().startsWith('8 listings'), true);
});
test('Persistence: server restart', 'accounts, profile, listings and sessions survive stopping and restarting the server', async (p, env) => {
  await register(p, 'student', { name: 'Restart Rita', major: 'Art', email: 'rita@test.om' }); await p.waitForSelector('.job');
  await goTab(p, 'profile', '#pf-skill'); await p.fill('#pf-skill', 'Welding'); await p.click('button:has-text("Add skill")'); await p.waitForSelector('button[aria-label="Remove Welding"]');
  await logout(p); await demoEmployer(p); await addListing(p, { title: 'Survivor Job', skills: [['Welding', 'Essential', 'Beginner']] }); await p.waitForSelector('.scored');
  await env.srv.stop();
  const s2 = await startServer(env.srv.file);
  try {
    await p.goto(s2.base + '/#/employer/jobs'); await p.waitForSelector('.my-listing'); ok((await p.textContent('main')).includes('Survivor Job'), 'listing lost; session should also survive');
    await logout(p); await p.goto(s2.base + '/#/login'); await p.fill('#au-email', 'rita@test.om'); await p.fill('#au-password', 'longenough1'); await p.click('#login-submit'); await p.waitForSelector('.job');
    const c = await p.$$eval('.job', e => e.map(x => [x.querySelector('.job-title').textContent, x.querySelector('.pct').textContent])); eq(c[0], ['Survivor Job', '100%']); eq(c.length, 8);
    await goTab(p, 'profile', '#pf-skill'); ok(await p.isVisible('button[aria-label="Remove Welding"]'));
    eq((await p.evaluate(() => fetch('/api/listings').then(r => r.json()))).listings.length, 8, 'seed applied twice');
  } finally { await s2.stop(); }
});

// ---------- security and edge cases ----------
test('Security: XSS strings', 'script/HTML strings in names, company, titles and skills are shown as text and never run', async p => {
  await p.ctx.addInitScript(() => { window.__x = 0; });
  const bad = '<img src=x onerror="window.__x=1">';
  await register(p, 'student', { name: bad, major: '"><svg onload="window.__x=3">', email: 'xss@test.om' }); await p.waitForSelector('.job');
  await goTab(p, 'profile', '#pf-skill'); await p.fill('#pf-skill', '<b>skill</b><i onmouseover=x>'); await p.click('button:has-text("Add skill")'); await p.waitForSelector('.skill-row:has-text("<b>skill</b>")');
  ok((await p.textContent('.skill-row:has-text("<b>skill</b>")')).includes('<b>skill</b>'));
  await logout(p);
  await register(p, 'employer', { name: '<u>Evil</u> Corp', email: 'evil@test.om' }); await p.waitForSelector('.card input[list="dl-sectors"]');
  await addListing(p, { title: '<b>bold</b> <img src=x onerror="window.__x=5">', sector: '<script>window.__x=6</script>', location: '<i>x</i>', skills: [['<u>skill</u>', 'Essential', 'Beginner']] }); await p.waitForSelector('.scored');
  ok((await p.textContent('.scored')).includes('<img src=x')); await p.click('#etab-jobs'); await p.waitForSelector('.my-listing'); ok((await p.textContent('.my-listing')).includes('<b>bold</b>'));
  eq(await p.locator('main b, main i, main u, main img, main svg[onload], main script').count(), 0, 'html injected in employer area');
  await logout(p); await loginAs(p, 'xss@test.om', 'longenough1'); await p.waitForSelector('.job');
  eq(await p.locator('main b, main i, main u, main img').count(), 0, 'html injected in student area');
  ok((await p.$$eval('.job .job-title', t => t.map(x => x.textContent))).some(x => x.includes('<b>bold</b>')), 'literal title in Matches');
  eq(await p.evaluate(() => window.__x), 0, 'script executed');
  eq(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'layout broke');
});
test('Security: SQL strings', 'SQL injection strings in login, register and listing fields are plain data; tables stay intact', async p => {
  await p.goto(p.base + '/#/login'); await p.fill('#au-email', "' OR 1=1 --"); await p.fill('#au-password', "' OR '1'='1"); await p.click('#login-submit'); await p.waitForSelector('.errors');
  ok((await p.textContent('.errors')).includes('Wrong email or password')); eq((await api(p, '/api/me')).user, null);
  await register(p, 'employer', { name: "Robert'); DROP TABLE users;--", email: 'bobby@test.om' }); await p.waitForSelector('.card input[list="dl-sectors"]');
  await addListing(p, { title: "'; DELETE FROM listings; --", sector: "x' OR '1'='1", skills: [["a'); DROP TABLE listing_skills;--", 'Essential', 'Beginner']] }); await p.waitForSelector('.scored');
  eq((await api(p, '/api/listings')).listings.length, 8); await logout(p); await demoStudent(p); eq((await cards(p)).length, 8);
  ok((await titles(p)).includes("'; DELETE FROM listings; --"));
});
test('Keyboard', 'Esc closes dialogs (nested too), Tab/Shift+Tab stay inside, focus returns; tabs work with the keyboard', async p => {
  await demoStudent(p);
  await p.click('header button:has-text("Data")'); const inside = () => p.evaluate(() => !!document.activeElement.closest('.dialog'));
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); ok(await inside(), 'escaped on tab ' + i); }
  for (let i = 0; i < 5; i++) { await p.keyboard.press('Shift+Tab'); ok(await inside(), 'escaped on shift-tab'); }
  await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 0); eq(await p.evaluate(() => document.activeElement.textContent.trim()), 'Data');
  await p.click('header button:has-text("Data")'); await p.click('button:has-text("Reset to seed")'); eq(await p.locator('.dialog').count(), 2);
  await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 1); await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 0);
  await p.focus('#tab-profile'); await p.keyboard.press('Enter'); await p.waitForSelector('#pf-skill'); eq(new URL(p.url()).hash, '#/student/profile');
  await p.focus('#tab-top3'); await p.keyboard.press('Enter'); await p.waitForSelector('.top-card');
  await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement !== document.body), 'focus lost');
});
test('Reference', 'every % shown for every student and listing (incl. registered users and new listings) equals the independent reference', async p => {
  await demoEmployer(p); await addListing(p, { title: 'Ref Job', skills: [['Excel', 'Essential', 'Advanced'], ['English', 'Desirable', 'Intermediate'], ['Teamwork', 'Desirable', 'Beginner'], ['Zzz Custom', 'Essential', 'Beginner']] }); await p.waitForSelector('.scored');
  await logout(p); await demoStudent(p);
  const st = (await api(p, '/api/students')).students, ls = (await api(p, '/api/listings')).listings;
  for (const s of st) { await switchTo(p, s.name); const shown = await cards(p); for (const l of ls) eq(shown.find(x => x.id === l.id).pct, refPct(l, s) + '%', s.name + ' / ' + l.title);
    const pcts = shown.map(x => parseInt(x.pct)); eq(pcts, pcts.slice().sort((a, b) => b - a), 'not sorted'); }
  await goTab(p, 'top3', '.top-card'); for (const s of st) { await switchTo(p, s.name); eq((await topCards(p)).map(x => key(x.skill)), refTop(ls, s)); }
});
test('Judge simulation', 'new student with 3 custom skills + new listing with messy custom skills: every % and Top 3 equals the reference', async (p, env) => {
  await register(p, 'student', { name: 'Judge Jane', major: 'Marine Biology', email: 'jane@test.om' }); await p.waitForSelector('.job'); await goTab(p, 'profile', '#pf-skill');
  for (const [n, l] of [['  Marine   Surveying ', 'Advanced'], ['pYtHoN', 'Beginner'], ['Drone Piloting', 'Intermediate']]) { await p.fill('#pf-skill', n); await p.selectOption('.card:has(#pf-skill) .row select', l); await p.click('button:has-text("Add skill")'); await p.waitForTimeout(250); }
  await logout(p); await demoEmployer(p);
  await addListing(p, { title: 'Reef Surveyor', sector: 'Tourism', location: 'Salalah', type: 'Internship', skills: [[' marine surveying', 'Essential', 'Intermediate'], ['PYTHON  ', 'Essential', 'Intermediate'], ['drone   piloting', 'Desirable', 'Advanced'], ['Boat Licence', 'Desirable', 'Beginner']] });
  await p.waitForSelector('.scored'); await logout(p); await loginAs(p, 'jane@test.om', 'longenough1'); await p.waitForSelector('.job');
  const st = (await api(p, '/api/students')).students, ls = (await api(p, '/api/listings')).listings, me = st.find(s => s.name === 'Judge Jane'); eq(me.skills.length, 3);
  const shown = await cards(p); eq(shown.length, 8); for (const l of ls) eq(shown.find(x => x.id === l.id).pct, refPct(l, me) + '%', l.title);
  await goTab(p, 'top3', '.top-card'); eq((await topCards(p)).map(x => key(x.skill)), refTop(ls, me));
});
test('N2: export/import', 'export downloads JSON; bad JSON/shape/enum show errors and change nothing; valid import adds a student and a listing; Reset restores the seed', async p => {
  await demoStudent(p); await p.click('header button:has-text("Data")');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Export JSON")')]); eq(dl.suggestedFilename(), 'skillbridge-data.json');
  const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); eq([j.students.length, j.listings.length], [3, 7]); eq(j.listings.filter(l => l.omanisation).length, 3);
  const before = JSON.stringify([await api(p, '/api/students'), await api(p, '/api/listings')]);
  for (const bad of ['{oops', '{"students":[]}', JSON.stringify({ students: [{ name: 'A', major: 'B', skills: [{ name: 'x', level: 'Expert' }] }], listings: [{ title: '' }] }), JSON.stringify({ students: j.students, listings: [Object.assign({}, j.listings[0], { omanisation: 'yes' })] })]) {
    await p.fill('#import-text', bad); await p.locator('.dialog >> button', { hasText: /^Import$/ }).click(); ok(await p.locator('.dialog .errors li').count() > 0, 'no errors for ' + bad); eq(await p.locator('.dialog').count(), 1);
  }
  eq(JSON.stringify([await api(p, '/api/students'), await api(p, '/api/listings')]), before, 'data changed by bad import');
  const data = { students: [{ name: 'Judge Student', major: 'Math', skills: [{ name: ' python ', level: 'Intermediate' }, { name: 'SQL', level: 'Beginner' }] }],
    listings: [{ title: 'Judge Job', sector: 'Energy', location: 'Muscat', type: 'Job', omanisation: true, skills: [{ name: 'Python', need: 'Essential', minLevel: 'Advanced' }, { name: 'SQL', need: 'Essential', minLevel: 'Intermediate' }, { name: 'Excel', need: 'Desirable', minLevel: 'Beginner' }] }] };
  await p.fill('#import-text', JSON.stringify(data)); await p.locator('.dialog >> button', { hasText: /^Import$/ }).click(); await p.click('button:has-text("Yes, import")');
  await p.waitForFunction(() => document.querySelectorAll('.job').length === 8);
  await switchTo(p, 'Judge Student'); eq((await cards(p)).find(x => x.title === 'Judge Job').pct, '40%', 'PRD example A via import');
  await p.click('header button:has-text("Data")'); await p.click('button:has-text("Reset to seed")'); await p.click('button:has-text("Yes, reset")'); await p.waitForSelector('.hero');
  await demoStudent(p); eq((await cards(p)).length, 7); eq((await api(p, '/api/students')).students.length, 3);
});

// ---------- Arabic / English ----------
test('M9: AR/EN + RTL', 'toggle flips dir/lang and labels on landing, login, register, every student tab and the employer area; choice survives reload and logout/login', async p => {
  await p.goto(p.base + '/'); await p.waitForSelector('.hero'); await toggleLang(p);
  eq(await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir]), ['ar', 'rtl']);
  ok((await p.textContent('.hero h1')).includes('اعرف بالضبط')); ok((await p.textContent('.band-oman')).includes('للتعمين')); ok((await p.textContent('.footer')).includes('جسر المهارات'));
  await p.click('#nav-login'); await p.waitForSelector('#login-submit'); ok((await p.textContent('#demo-student')).includes('طالب تجريبي'));
  await p.click('a:has-text("إنشاء حساب")'); await p.waitForSelector('#register-submit'); ok((await p.textContent('main')).includes('أنشئ حسابك')); await p.click('#register-submit'); ok((await p.textContent('.errors')).includes('أدخل'));
  await p.goto(p.base + '/#/login'); await p.click('#demo-student'); await p.waitForSelector('.job');
  eq((await titles(p))[0], 'متدرب مطور برمجيات'); ok((await p.textContent('.job')).includes('التقنية - مسقط')); ok(/^[0-9]+%$/.test((await p.textContent('.pct')).trim()), 'Latin digits');
  eq((await p.textContent('#tab-matches')).trim(), 'المطابقات');
  for (const [k, sel, txt] of [['profile', '#pf-skill', 'اسم المهارة'], ['whatif', '#wi-skill', 'معاينة فقط'], ['top3', '.top-card', 'تعلّم حتى']]) { await goTab(p, k, sel); ok((await p.textContent('main')).includes(txt), k); }
  await p.reload(); await p.waitForSelector('.top-card'); eq(await p.evaluate(() => document.documentElement.dir), 'rtl', 'dir after reload');
  await logout(p); eq(await p.evaluate(() => document.documentElement.dir), 'rtl'); await demoEmployer(p); ok((await p.textContent('main')).includes('منطقة صاحب العمل'));
  await p.click('button:has-text("إضافة الفرصة")'); ok((await p.textContent('.errors')).includes('أدخل المسمى'));
  await toggleLang(p); eq(await p.evaluate(() => document.documentElement.dir), 'ltr'); ok((await p.textContent('main')).includes('Employer area'));
});
test('M9: Arabic search + toast + input', 'Arabic keywords find listings; Arabic names/titles work; Arabic toast with exact wording', async p => {
  await demoStudent(p); await toggleLang(p);
  await p.fill('input[type=search]', 'إكسل'); eq((await titles(p)).length, 3); await p.fill('input[type=search]', 'الطاقة'); eq((await titles(p)).length, 1);
  await p.fill('input[type=search]', 'مسقط'); eq((await titles(p)).length, 4); await p.fill('input[type=search]', 'محاسب'); eq((await titles(p)).length, 1);
  await p.fill('input[type=search]', 'excel'); eq((await titles(p)).length, 3, 'English still works in AR');
  await logout(p); await register(p, 'employer', { name: 'شركة النخيل', email: 'nakheel@test.om' }); await p.waitForSelector('.card input[list="dl-sectors"]');
  await addListing(p, { ar: true, title: 'مهندس شبكات', sector: 'Telecom', location: 'نزوى', skills: [['برمجة', 'Essential', 'Beginner']] }); await p.waitForSelector('.scored');
  ok((await toasts(p)).some(t => t.includes('أُضيفت الفرصة وتم تقييمها لـ 3 طلاب')), String(await toasts(p))); await p.click('#etab-jobs'); await p.waitForSelector('.my-listing'); ok((await p.textContent('main')).includes('مهندس شبكات'));
  ok((await p.textContent('.header')).includes('شركة النخيل'));
});

// ---------- crawl, layout, motion, screenshots ----------
test('Crawler EN+AR', 'click every button and tab on every screen in EN and AR: no errors, no dead ends', async p => {
  for (const lang of ['en', 'ar']) {
    if (lang === 'ar') await toggleLang(p);
    await demoStudent(p);
    for (const k of ['matches', 'profile', 'whatif', 'top3']) {
      await goTab(p, k, 'main h2'); await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; })); const n = await p.locator('main button').count();
      for (let i = 0; i < n; i++) { const b = p.locator('main button').nth(i); try { if ((await b.count()) && await b.isVisible({ timeout: 2000 }) && await b.isEnabled({ timeout: 2000 }) && (await b.getAttribute('id', { timeout: 2000 })) !== 'cv-import') await b.click({ timeout: 4000 }); } catch (e) { if ((await b.count()) && !(await b.isDisabled().catch(() => true))) { try { await b.evaluate(x => x.click()); } catch (e2) { throw new Error('click failed on ' + k + ' #' + i + ': ' + e.message.split('\n')[0]); } } } while (await p.locator('.dialog').count()) await p.keyboard.press('Escape'); }
      ok(await p.locator('main').isVisible());
    }
    await p.click('header button:has(svg) >> nth=-2'); const nb = await p.locator('.dialog button').count();
    for (let i = 0; i < nb - 1; i++) { const b = p.locator('.dialog button').nth(i); const t = (await b.textContent()).trim(); if (/Reset|إعادة|Yes|نعم/.test(t)) continue; await b.click().catch(() => {}); while (await p.locator('.dialog').count() > 1) await p.keyboard.press('Escape'); if (!(await p.locator('.dialog').count())) await p.click('header button:has(svg) >> nth=-2'); }
    while (await p.locator('.dialog').count()) await p.keyboard.press('Escape');
    for (const o of await p.$$eval('#student-switch option', e => e.map(x => x.value))) await p.selectOption('#student-switch', o);
    await logout(p); await demoEmployer(p);
    const n2 = await p.locator('main button').count(); for (let i = 0; i < n2; i++) { const b = p.locator('main button').nth(i); if ((await b.count()) && await b.isVisible() && await b.isEnabled() && (await b.getAttribute('id')) !== 'cv-import') await b.click(); }
    await logout(p);
  }
});
test('Layout 390px', 'no horizontal overflow on any page in EN and AR; bottom tab bar fully reachable', async (p, env) => {
  const q = await env.newPage({ viewport: { width: 390, height: 800 } });
  for (const lang of ['en', 'ar']) {
    await q.goto(q.base + '/'); await q.waitForSelector('.hero'); if (lang === 'ar') await toggleLang(q);
    const fits = async (what) => eq(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, what + ' ' + lang + ' overflow');
    await fits('landing'); await q.goto(q.base + '/#/login'); await q.waitForSelector('#login-submit'); await fits('login');
    await q.goto(q.base + '/#/register'); await q.waitForSelector('#register-submit'); await fits('register'); await q.click('#role-employer'); await fits('register employer');
    await q.goto(q.base + '/#/login'); await q.click('#demo-student'); await q.waitForSelector('.job');
    for (const k of ['matches', 'profile', 'whatif', 'top3']) { await goTab(q, k, 'main h2'); await fits(k);
      const boxes = await q.$$eval('.tab', t => t.map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)]; }));
      ok(boxes.every(b => b[0] >= 0 && b[1] <= 390 && b[3] <= 800 && b[2] > 600), 'tab bar not reachable: ' + JSON.stringify(boxes)); }
    await goTab(q, 'matches', '.job'); await q.locator('.job').first().locator('button').nth(1).click(); await fits('math'); await q.keyboard.press('Escape');
    await logout(q); await demoEmployer(q); await fits('employer');
    await q.click('button:has-text("' + (lang === 'ar' ? 'إضافة الفرصة' : 'Add listing') + '")'); await fits('employer errors'); await logout(q);
    await q.evaluate(() => { location.hash = '#/nope'; }); await q.waitForSelector('.auth-card'); await fits('404');
  }
});
test('Motion', 'with motion on: percent counts up and ends on the exact value, bars fill, dialog opens and closes, toast leaves', async (p, env) => {
  const q = await env.newPage({ reducedMotion: 'no-preference' });
  await q.goto(q.base + '/#/login'); await q.click('#demo-student'); await q.waitForSelector('.job');
  await q.waitForFunction(() => [...document.querySelectorAll('.pct')].map(x => x.textContent).join() === '100%,50%,50%,43%,38%,38%,17%', null, { timeout: 3000 });
  eq(await q.$$eval('.bar-fill', e => e.map(x => x.style.width)), ['100%', '50%', '50%', '43%', '38%', '38%', '17%']);
  await q.click('header button:has-text("Data")'); await q.waitForSelector('.dialog'); await q.keyboard.press('Escape'); await q.waitForFunction(() => !document.querySelector('.dialog'), null, { timeout: 2000 });
  await q.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 6000 }); eq(q.errs, []);
});
test('Screenshots', 'screenshots of every page and key state, EN and AR, 1280 and 390', async (p, env) => {
  for (const w of [1280, 390]) for (const lang of ['en', 'ar']) {
    const q = await env.newPage({ viewport: { width: w, height: w === 1280 ? 900 : 800 } });
    await q.ctx.addInitScript(l => { try { localStorage.setItem('skillbridge.lang', l); } catch (e) { /* ignore */ } }, lang);
    const shot = (name, full) => q.screenshot({ path: path.join(SHOTS, `${name}-${lang}-${w}.png`), fullPage: !!full });
    await q.goto(q.base + '/'); await q.waitForSelector('.hero'); await shot('landing', true);
    await q.goto(q.base + '/#/login'); await q.waitForSelector('#login-submit'); await q.click('#login-submit'); await shot('login-error');
    await q.goto(q.base + '/#/register'); await q.waitForSelector('#register-submit'); await q.click('#register-submit'); await shot('register-errors', true);
    await q.goto(q.base + '/#/nope'); await q.waitForSelector('.auth-card'); await shot('404');
    await q.goto(q.base + '/#/login'); await q.click('#demo-student'); await q.waitForSelector('.job'); await q.waitForTimeout(150);
    await q.locator('.job').nth(4).locator('button').nth(1).click(); await shot('matches', true); await q.keyboard.press('End');
    await q.locator('.job').first().locator('button').first().click(); await shot('gap'); await q.keyboard.press('Escape');
    await goTab(q, 'profile', '#pf-skill'); await shot('profile', true);
    await goTab(q, 'whatif', '#wi-skill'); await q.fill('#wi-skill', 'Communication'); await q.click('.card:has(#wi-skill) .row button'); await shot('whatif', true);
    await goTab(q, 'top3', '.top-card'); await shot('top3', true);
    await q.click('header button:has-text("' + (lang === 'ar' ? 'البيانات' : 'Data') + '")'); await shot('data'); await q.keyboard.press('Escape');
    await switchTo(q, 'Khalid Al Harthi'); await goTab(q, 'profile', '#pf-skill'); await shot('profile-readonly', true);
    await logout(q); await q.goto(q.base + '/#/login'); await q.click('#demo-employer'); await q.waitForSelector('.card input[list="dl-sectors"]'); await shot('employer', true);
    await addListing(q, { ar: lang === 'ar', title: 'Reef Guide', sector: 'Tourism', location: 'Salalah', oman: true, skills: [['English', 'Essential', 'Intermediate'], ['Hospitality', 'Desirable', 'Beginner']] }); await q.waitForSelector('.scored'); await shot('employer-scored', true);
  }
});

// ---------- CV onboarding ----------
const { makePdf, makeDocx } = require('../helpers/files.js');
const CV_TEXT = 'Salim Al Busaidi\nBachelor of Science in Business Administration, Sultan Qaboos University\nSkills: Python, MS Excel, js, customer support, Welding';
const rows = p => p.$$eval('#cv-rows .skill-row', els => els.map(e => ({ name: e.querySelector('.skill-name').textContent, level: e.querySelector('select').value })));
const profileSkills = p => p.$$eval('.skill-list .skill-row', els => els.map(e => ({ name: e.querySelector('.skill-name').textContent, level: e.querySelector('select').value })));
// Match readiness bar: "X of Y skills" must agree with the bar percent, and never pass 100
async function readiness(p) {
  const t = await p.textContent('#strength'), m = t.match(/(\d+) (?:of|من) (\d+)/), now = Number(await p.getAttribute('#strength [role=progressbar]', 'aria-valuenow'));
  ok(m, 'no X of Y in: ' + t); const a = Number(m[1]), b = Number(m[2]);
  eq(now, Math.round(a / b * 100), 'bar agrees with the text'); ok(a <= b && now <= 100, 'never above 100%'); return { a, b, now, t };
}
test('CV: PDF upload', 'register -> onboarding -> upload a real PDF -> review form -> edit name/major/levels, remove, add -> Confirm -> profile and Matches % equal the reference; CV text is gone', async p => {
  await registerRaw(p, 'student', { name: 'Temp Name', major: 'Temp', email: 'cvpdf@test.om' });
  await p.waitForSelector('#cv-file', { state: 'attached' }); eq(await p.evaluate(() => location.hash), '#/student/onboarding');
  ok(!(await p.locator('.tabs').count()), 'no tab bar on the onboarding page');
  let sawRequest = null; p.on('request', r => { if (r.url().includes('/api/cv/extract')) sawRequest = r; });
  await p.setInputFiles('#cv-file', { name: 'cv.pdf', mimeType: 'application/pdf', buffer: makePdf(CV_TEXT) });
  await p.waitForSelector('#cv-confirm'); ok(sawRequest, 'pdf went through the local server');
  ok((await p.textContent('h2')).includes('Is it right')); eq(await p.inputValue('#cv-name'), 'Salim Al Busaidi', 'suggested from the first line'); eq(await p.inputValue('#cv-major'), 'Business Administration');
  eq((await rows(p)).map(r => r.name).sort(), ['JavaScript', 'Customer Service', 'Excel', 'Python', 'Welding'].sort());
  eq((await rows(p)).every(r => r.level === 'Beginner'), true, 'default level Beginner');
  ok(!(await profileApi(p)).skills.length, 'nothing saved before Confirm');
  await p.fill('#cv-name', 'Salim Al Busaidi Jr'); await p.fill('#cv-major', 'Business Admin');
  await p.locator('#cv-rows .skill-row', { hasText: 'Python' }).locator('select').selectOption('Intermediate');
  await p.locator('#cv-rows .skill-row', { hasText: 'Excel' }).locator('select').selectOption('Advanced');
  await p.locator('#cv-rows .skill-row', { hasText: 'Welding' }).locator('button').click();
  await p.locator('#cv-rows .skill-row', { hasText: 'Customer Service' }).locator('button').click();
  await p.fill('#cv-skill', 'SQL'); await p.click('#cv-add');
  eq((await rows(p)).map(r => r.name).sort(), ['Excel', 'JavaScript', 'Python', 'SQL']);
  ok(!(await profileApi(p)).skills.length, 'still nothing saved before Confirm');
  await p.click('#cv-confirm'); await p.waitForSelector('#pf-skill');
  eq(await p.evaluate(() => location.hash), '#/student/profile'); ok((await toasts(p)).some(t => t.includes('saved from your CV')));
  eq((await profileSkills(p)).map(r => r.name + ':' + r.level).sort(), ['Excel:Advanced', 'JavaScript:Beginner', 'Python:Intermediate', 'SQL:Beginner']);
  eq(await p.inputValue('#pf-name'), 'Salim Al Busaidi Jr'); eq(await p.inputValue('#pf-major'), 'Business Admin');
  const st = await profileApi(p), ls = (await api(p, '/api/listings')).listings;
  eq(st.skills.length, 4);
  await goTab(p, 'matches', '.job'); const shown = await cards(p);
  for (const l of ls) eq(shown.find(x => x.id === l.id).pct, refPct(l, st) + '%', l.title);
  ok(refPct(ls.find(l => l.title === 'Junior Data Analyst'), st) > 0);
  // the CV text and file are not kept anywhere in the page or the database
  await goTab(p, 'profile', '#cv-import'); await p.click('#cv-import'); await p.waitForSelector('#cv-text'); eq(await p.inputValue('#cv-text'), '', 'textarea is empty after saving');
  ok(!(await p.content()).includes('Welding'), 'cv text not in the page');
  const stored = await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  ok(!stored.includes('Busaidi') && !stored.includes('Welding'), 'nothing in browser storage');
});
async function profileApi(p) { const me = await api(p, '/api/me'); return (await api(p, '/api/students/' + me.user.studentId)).student; }
test('CV: DOCX upload and pasted text', 'a real DOCX is read; the name and major lines are suggested; pasted text works; nothing-found message lets the student add skills by hand', async p => {
  await registerRaw(p, 'student', { name: 'Temp Name', major: 'Temp', email: 'cvdocx@test.om' });
  await p.waitForSelector('#cv-file', { state: 'attached' });
  await p.setInputFiles('#cv-file', { name: 'cv.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: await makeDocx(CV_TEXT) });
  await p.waitForSelector('#cv-confirm'); eq(await p.inputValue('#cv-name'), 'Salim Al Busaidi'); eq(await p.inputValue('#cv-major'), 'Business Administration');
  eq((await rows(p)).length, 5);
  await p.click('#cv-back'); await p.waitForSelector('#cv-text'); eq(await p.inputValue('#cv-text'), '', 'text is not kept when going back');
  await p.fill('#cv-text', 'I enjoy hiking and football'); await p.click('#cv-find'); await p.waitForSelector('#cv-none');
  ok((await p.textContent('#cv-none')).includes('did not find any skills'));
  await p.fill('#cv-skill', 'Hiking Guide'); await p.click('#cv-add'); eq((await rows(p)).map(r => r.name), ['Hiking Guide']);
  await p.click('#cv-confirm'); await p.waitForSelector('#pf-skill'); eq((await profileSkills(p)).map(r => r.name), ['Hiking Guide']);
  // the readiness bar follows the best match, display only
  await readiness(p);
});
test('CV: txt, bad files and empty input', 'txt is read in the browser; wrong type, fake pdf, empty input and a scanned pdf show clear messages; Skip goes to Matches and saves nothing', async p => {
  await registerRaw(p, 'student', { name: 'Skip Sam', major: 'Art', email: 'cvtxt@test.om' });
  await p.waitForSelector('#cv-file', { state: 'attached' });
  const seen = []; p.on('request', r => { if (r.url().includes('/api/cv/')) seen.push(r.url()); });
  await p.setInputFiles('#cv-file', { name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('Python and SQL') }); await p.waitForSelector('#cv-confirm'); eq(seen.length, 0, 'txt never touches the server');
  await p.click('#cv-back');
  await p.setInputFiles('#cv-file', { name: 'cv.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }); await p.waitForSelector('.errors'); ok((await p.textContent('.errors')).includes('Only .pdf, .docx and .txt'));
  await p.setInputFiles('#cv-file', { name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') }); await p.waitForFunction(() => /could not be read/.test(document.querySelector('.errors') ? document.querySelector('.errors').textContent : ''));
  await p.setInputFiles('#cv-file', { name: 'scan.pdf', mimeType: 'application/pdf', buffer: makePdf('') }); await p.waitForFunction(() => /No readable text/.test(document.querySelector('.errors') ? document.querySelector('.errors').textContent : ''));
  await p.setInputFiles('#cv-file', { name: 'big.txt', mimeType: 'text/plain', buffer: Buffer.alloc(2 * 1024 * 1024 + 5, 97) }); await p.waitForFunction(() => /too large/.test(document.querySelector('.errors').textContent));
  await p.fill('#cv-text', '   '); await p.click('#cv-find'); await p.waitForFunction(() => /Choose a file or paste/.test(document.querySelector('.errors').textContent));
  await p.click('#cv-skip'); await p.waitForSelector('.job'); eq(await p.evaluate(() => location.hash), '#/student/matches');
  eq((await profileApi(p)).skills.length, 0, 'skip saves nothing'); ok((await cards(p)).every(c => c.pct === '0%'));
  // existing demo student can use Import from CV from the Profile tab and keeps old skills
  await logout(p); await demoStudent(p); await goTab(p, 'profile', '#pf-skill'); await p.click('#cv-import'); await p.waitForSelector('#cv-text');
  await p.fill('#cv-text', 'Power BI and Cybersecurity'); await p.click('#cv-find'); await p.waitForSelector('#cv-confirm'); await p.click('#cv-confirm'); await p.waitForSelector('#pf-skill');
  eq((await profileSkills(p)).length, 9, '7 old skills + 2 new, none lost');
});
test('CV: Arabic', 'onboarding and review in Arabic with RTL, Arabic labels, strength bar, no hard-coded English', async p => {
  await p.goto(p.base + '/#/register'); await toggleLang(p);
  await p.click('#role-student'); await p.fill('#au-name', 'سالم'); await p.fill('#au-major', 'المالية'); await p.fill('#au-email', 'cvar@test.om'); await p.fill('#au-password', 'longenough1'); await p.click('#register-submit');
  await p.waitForSelector('#cv-text'); eq(await p.evaluate(() => [document.documentElement.dir, location.hash]), ['rtl', '#/student/onboarding']);
  const main = await p.textContent('main'); ok(main.includes('ابنِ ملفك الشخصي من سيرتك الذاتية') && main.includes('تخطَّ الآن') && main.includes('اختر ملفًا'), main.slice(0, 200));
  await p.fill('#cv-text', 'Excel and Python'); await p.click('#cv-find'); await p.waitForSelector('#cv-confirm');
  ok((await p.textContent('h2')).includes('هل هو صحيح')); eq((await rows(p)).map(r => r.name).sort(), ['إكسل', 'بايثون'].sort());
  await p.click('#cv-confirm'); await p.waitForSelector('#pf-skill'); ok((await toasts(p)).some(t => t.includes('تم حفظ ملفك')));
  const m2 = await readiness(p); ok(m2.t.includes('جاهزيتك للمطابقة') && m2.t.includes('مهارات لوظيفة'), m2.t);
  await p.click('#cv-import'); await p.waitForSelector('#cv-text'); await p.click('#cv-find'); await p.waitForFunction(() => /اختر ملفًا أو الصق/.test(document.querySelector('.errors').textContent));
  eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
test('CV: guards and strength', 'anonymous and employer cannot open onboarding; readiness bar agrees with the best match and does not change any score', async p => {
  await p.goto(p.base + '/#/student/onboarding'); await p.waitForSelector('#login-submit');
  await demoEmployer(p); await p.goto(p.base + '/#/student/onboarding'); await p.waitForSelector('.card input[list="dl-sectors"]');
  await logout(p); await demoStudent(p); const before = await cards(p);
  await goTab(p, 'profile', '#strength'); const r1 = await readiness(p); eq([r1.a, r1.b, r1.now], [5, 5, 100], 'Aisha meets all 5 skills of her best match');
  await switchTo(p, 'Khalid Al Harthi'); await readiness(p); ok(await p.isDisabled('#cv-import'), 'import is off in read-only view');
  await p.click('#tab-matches'); await p.waitForSelector('.job'); await switchTo(p, 'Aisha Al Balushi'); await p.waitForSelector('.job'); eq(await cards(p), before, 'scores unchanged');
});

// ---------- gap report: groups, counts, courses ----------
const gapCounts = p => p.$$eval('.gap-group', g => g.map(x => [x.dataset.status, x.querySelector('.gap-count').textContent, x.querySelectorAll('.gap-row').length]));
test('Gap report: groups and courses', 'dialog has Met / Below level / Missing groups with counts, a courses button that expands, https new-tab links with noopener, "No course listed yet", closes with Escape', async p => {
  await demoStudent(p);
  await p.locator('.job', { hasText: 'Junior Data Analyst' }).locator('button:has-text("Gap report")').click();
  eq(await gapCounts(p), [['met', '2', 2], ['below', '1', 1], ['missing', '2', 2]]);
  const heads = await p.$$eval('.gap-head', h => h.map(x => x.textContent.replace(/\d+$/, '').trim())); eq(heads, ['Met', 'Below level', 'Missing']);
  ok(await p.locator('.gap-head svg').count() === 3, 'icons in the headers');
  const below = await p.textContent('.gap-below'); ok(below.includes('SQL') && below.includes('Essential') && below.includes('Beginner -> needs Intermediate'), below);
  ok((await p.textContent('.gap-met')).includes('Required: Intermediate'), 'met rows show required level');
  eq(await p.locator('#gap-courses').count(), 0, 'courses hidden until the button is pressed');
  eq(await p.getAttribute('#gap-courses-btn', 'aria-expanded'), 'false');
  await p.click('#gap-courses-btn'); await p.waitForSelector('#gap-courses');
  eq(await p.getAttribute('#gap-courses-btn', 'aria-expanded'), 'true'); ok((await p.textContent('#gap-courses-btn')).includes('Hide'));
  const sections = await p.$$eval('#gap-courses .gap-course-skill', s => s.map(x => x.querySelector('h4').textContent)); eq(sections, ['SQL', 'Data Analysis', 'Power BI']);
  const links = await p.$$eval('#gap-courses a', a => a.map(x => ({ href: x.href, target: x.target, rel: x.rel })));
  ok(links.length >= 1 && links.length <= 6, 'links ' + links.length); for (const l of links) ok(l.href.startsWith('https://') && l.target === '_blank' && l.rel.includes('noopener'), JSON.stringify(l));
  const sql = await p.textContent('#gap-courses .gap-course-skill:nth-child(1)'); ok(sql.includes('Free') || sql.includes('Paid'), sql);
  ok((await p.textContent('#gap-courses')).includes('No course listed yet'), 'a skill with no course says so');
  ok(await p.evaluate(() => document.querySelector('.dialog').scrollWidth <= document.querySelector('.dialog').clientWidth + 1));
  await p.click('#gap-courses-btn'); ok(await p.isHidden('#gap-courses'), 'button toggles it off again');
  await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 0);
  // a listing fully met shows no button
  await p.locator('.job', { hasText: 'Software Developer Intern' }).locator('button:has-text("Gap report")').click();
  eq(await gapCounts(p), [['met', '5', 5], ['below', '0', 0], ['missing', '0', 0]]); eq(await p.locator('#gap-courses-btn').count(), 0); ok((await p.textContent('.dialog')).includes('no courses are needed'));
});
test('Gap report: Arabic at 390px', 'Arabic dialog with RTL, translated groups, courses and no-course text, no overflow at 390px, focus stays in the dialog', async (p, env) => {
  const q = await env.newPage({ viewport: { width: 390, height: 800 } });
  await q.goto(q.base + '/#/login'); await q.click('.lang-btn'); await q.click('#demo-student'); await q.waitForSelector('.job');
  await q.locator('.job', { hasText: 'محلل بيانات مبتدئ' }).locator('button').first().click();
  eq(await q.evaluate(() => document.documentElement.dir), 'rtl'); eq(await gapCounts(q), [['met', '2', 2], ['below', '1', 1], ['missing', '2', 2]]);
  const t = await q.textContent('.dialog'); ok(t.includes('مستوفاة') && t.includes('أقل من المطلوب') && t.includes('مفقودة') && t.includes('عرض الدورات المقترحة'), t.slice(0, 200));
  await q.click('#gap-courses-btn'); await q.waitForSelector('#gap-courses'); const c = await q.textContent('#gap-courses'); ok(c.includes('لا توجد دورة مدرجة بعد'), c); ok((await q.textContent('#gap-courses-btn')).includes('إخفاء'));
  eq(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'page overflow');
  eq(await q.evaluate(() => { const d = document.querySelector('.dialog'); return d.scrollWidth <= d.clientWidth + 1; }), true, 'dialog overflow');
  await q.keyboard.press('Tab'); ok(await q.evaluate(() => !!document.activeElement.closest('.dialog')), 'focus stays inside');
  await q.screenshot({ path: path.join(SHOTS, 'gap-courses-ar-390.png'), fullPage: false });
  await q.keyboard.press('Escape'); eq(await q.locator('.dialog').count(), 0);
});

// ---------- hiring flow ----------
const applicantNames = p => p.$$eval('.applicant .applicant-name', e => e.map(x => x.textContent));
const applicantPcts = p => p.$$eval('.applicant', e => e.map(x => x.dataset.pct + '%'));
async function applyAs(p, email, title) {
  await loginAs(p, email); await p.waitForSelector('.job');
  await p.locator('.job', { hasText: title }).locator('.apply-btn').click();
  await p.locator('.job', { hasText: title }).locator('.app-status').waitFor();
}
test('Employer flow', 'post a job on its own screen -> students apply once -> employer sees applicants sorted by the same match % -> shortlist -> accept closes the job, rejects the rest -> closed jobs list, no reopen; students no longer see the closed job; guards; AR; 390px', async (p, env) => {
  await demoEmployer(p);
  // 1. Post a job: its own full screen, nothing else on it
  eq(await p.evaluate(() => location.hash), '#/employer');
  eq(await p.$$eval('.tab', t => t.map(x => x.textContent.trim())), ['Post a job', 'My jobs', 'Shortlisted', 'Closed jobs']);
  eq(await p.locator('.my-listing, .applicant, .short-group').count(), 0, 'no job lists on the Post screen');
  const sk = [['Python', 'Essential', 'Beginner'], ['Excel', 'Desirable', 'Beginner']];
  await addListing(p, { title: 'Flow Job', sector: 'Retail', location: 'Muscat', skills: sk }); await p.waitForSelector('.scored');
  eq(await p.locator('.scored-row').count(), 3, 'scored for 3 students at once');
  // 2. Students apply, once only
  await logout(p);
  await applyAs(p, 'aisha@demo.om', 'Flow Job'); eq(await p.locator('.job', { hasText: 'Flow Job' }).locator('.apply-btn').count(), 0, 'button replaced by the status');
  eq(await p.locator('.job', { hasText: 'Flow Job' }).locator('.app-status').getAttribute('data-status'), 'applied');
  eq(await p.locator('.job', { hasText: 'Junior Data Analyst' }).locator('.app-status').getAttribute('data-status'), 'applied', 'seeded demo application is shown');
  eq(await p.locator('.job', { hasText: 'Junior Accountant' }).locator('.apply-btn').count(), 1, 'jobs not yet applied to keep the button');
  await p.reload(); await p.waitForSelector('.job'); eq(await p.locator('.job', { hasText: 'Flow Job' }).locator('.app-status').getAttribute('data-status'), 'applied', 'status survives reload');
  const again = await p.evaluate(async id => (await fetch('/api/listings/' + id + '/apply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, await p.locator('.job', { hasText: 'Flow Job' }).getAttribute('data-id'));
  eq(again, 409, 'second apply is refused by the server');
  await logout(p); await applyAs(p, 'khalid@demo.om', 'Flow Job'); await logout(p); await applyAs(p, 'maryam@demo.om', 'Flow Job'); await logout(p);
  // student cannot open employer screens
  await loginAs(p, 'aisha@demo.om'); await p.waitForSelector('.job'); await p.goto(p.base + '/#/employer/jobs'); await p.waitForSelector('.job'); eq(await p.evaluate(() => location.hash), '#/student/matches'); await logout(p);
  // 3. My jobs
  await demoEmployer(p); await p.click('#etab-jobs'); await p.waitForSelector('.my-listing');
  eq(await p.locator('.my-listing').count(), 8, 'all my open jobs');
  eq(await p.locator('.my-listing', { hasText: 'Flow Job' }).locator('.applicant-count').getAttribute('data-count'), '3');
  eq(await p.locator('.my-listing', { hasText: 'Junior Data Analyst' }).locator('.applicant-count').getAttribute('data-count'), '3');
  eq(await p.locator('.my-listing', { hasText: 'Junior Accountant' }).locator('.applicant-count').getAttribute('data-count'), '0');
  // 4. Job screen: applicants sorted by match %, same numbers as the reference
  await p.locator('.my-listing', { hasText: 'Flow Job' }).locator('a.btn').click(); await p.waitForSelector('.applicant');
  const studentsApi = (await api(p, '/api/students')).students, ls = (await api(p, '/api/listings')).listings, flow = ls.find(l => l.title === 'Flow Job');
  const expected = studentsApi.map(s => ({ name: s.name, pct: refPct(flow, s) })).sort((a, b) => b.pct - a.pct || (a.name < b.name ? -1 : 1));
  eq(await applicantNames(p), expected.map(x => x.name)); eq(await applicantPcts(p), expected.map(x => x.pct + '%'));
  eq(expected.map(x => x.pct), [100, 33, 33]);
  const row = p.locator('.applicant', { hasText: 'Khalid' });
  ok((await row.textContent()).includes('Met 1') && (await row.textContent()).includes('Missing 1'), 'skill report counts');
  await row.locator('button:has-text("Show math")').click(); const mline = await row.locator('.math-total').textContent(); ok(mline.includes('-> 33%'), mline);
  await row.locator('button:has-text("Gap report")').click(); eq(await gapCounts(p), [['met', '1', 1], ['below', '0', 0], ['missing', '1', 1]]); eq(await p.locator('#gap-courses-btn').count(), 0, 'no course button for employers'); await p.keyboard.press('Escape');
  // 5. Shortlist two
  await p.locator('.applicant', { hasText: 'Aisha' }).locator('.shortlist-btn').click(); await p.locator('.applicant', { hasText: 'Aisha' }).locator('.app-status[data-status=shortlisted]').waitFor();
  await p.locator('.applicant', { hasText: 'Khalid' }).locator('.shortlist-btn').click(); await p.locator('.applicant', { hasText: 'Khalid' }).locator('.app-status[data-status=shortlisted]').waitFor();
  eq(await p.locator('.shortlist-btn').count(), 1, 'only Maryam can still be shortlisted');
  // 6. Shortlisted: grouped by job with Accept
  await p.click('#etab-shortlisted'); await p.waitForSelector('.short-group'); eq(await p.locator('.short-group').count(), 1); eq(await applicantNames(p), ['Aisha Al Balushi', 'Khalid Al Harthi']);
  await p.locator('.applicant', { hasText: 'Khalid' }).locator('.accept-btn').click(); ok((await p.textContent('.dialog')).includes('cannot be undone'));
  await p.locator('.dialog button', { hasText: 'Cancel' }).click(); eq(await p.locator('.short-group').count(), 1, 'cancel changes nothing');
  await p.locator('.applicant', { hasText: 'Khalid' }).locator('.accept-btn').click(); await p.locator('.dialog button', { hasText: 'Accept and close job' }).click();
  await p.waitForSelector('.empty'); ok((await toasts(p)).some(t => t.includes('Khalid Al Harthi accepted')), String(await toasts(p)));
  // 7. Closed jobs: accepted candidate, no reopen
  await p.click('#etab-closed'); await p.waitForSelector('.closed-job'); eq(await p.locator('.closed-job').count(), 1);
  ok((await p.textContent('.closed-job')).includes('Flow Job') && (await p.textContent('.closed-job')).includes('Accepted: Khalid Al Harthi'));
  eq(await p.locator('main button, main a.btn').filter({ hasText: /reopen/i }).count(), 0, 'no reopen control');
  await p.click('#etab-jobs'); await p.waitForSelector('.my-listing'); eq(await p.locator('.my-listing').count(), 7, 'closed job left My jobs');
  await p.goto(p.base + '/#/employer/jobs/' + flow.id); await p.waitForSelector('.applicant');
  eq(await p.$$eval('.applicant', e => e.map(x => x.querySelector('.applicant-name').textContent + ':' + x.querySelector('.app-status').dataset.status)), ['Aisha Al Balushi:rejected', 'Khalid Al Harthi:accepted', 'Maryam Al Hinai:rejected']);
  eq(await p.locator('.shortlist-btn').count(), 0, 'closed job has no shortlist buttons'); ok((await p.textContent('main')).includes('This job is closed'));
  // Arabic + phone layout on the employer screens
  await toggleLang(p); await p.waitForSelector('.applicant'); ok((await p.textContent('.tabs')).includes('وظائفي') && (await p.textContent('.tabs')).includes('الوظائف المغلقة'));
  ok((await p.textContent('main')).includes('هذه الوظيفة مغلقة')); eq(await p.evaluate(() => document.documentElement.dir), 'rtl'); await toggleLang(p);
  const q = await env.newPage({ viewport: { width: 390, height: 800 } }); await q.goto(q.base + '/#/login'); await q.click('#demo-employer'); await q.waitForSelector('.card input[list="dl-sectors"]');
  for (const k of ['post', 'jobs', 'shortlisted', 'closed']) { await q.click('#etab-' + k); await q.waitForTimeout(300); eq(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflow on ' + k); }
  await q.goto(q.base + '/#/employer/jobs/' + flow.id); await q.waitForSelector('.applicant'); eq(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflow on job screen');
  // 8. Students: the closed job is gone from Matches, golden results unchanged
  await logout(p); await loginAs(p, 'aisha@demo.om'); await p.waitForSelector('.job');
  eq((await cards(p)).map(c => c.title + ' ' + c.pct), ['Software Developer Intern 100%', 'Junior Data Analyst 50%', 'Junior Accountant 50%', 'Network Support Technician 43%', 'Guest Services Trainee 38%', 'Logistics Coordinator 38%', 'Customer Experience Intern 17%']);
  const closedApply = await p.evaluate(async id => (await fetch('/api/listings/' + id + '/apply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, flow.id); eq(closedApply, 404, 'cannot apply to a closed job');
  await goTab(p, 'top3', '.top-card'); ok(!(await p.textContent('main')).includes('Flow Job'));
});

// ---------- my applications ----------
test('My applications', 'student sees own applications with simple statuses, can withdraw (with confirmation), can apply again; read-only for other students; AR; 5 tabs fit at 390px', async (p, env) => {
  await demoStudent(p); await p.click('#tab-applications'); await p.waitForSelector('.app-row');
  const rows = () => p.$$eval('.app-row', r => r.map(x => x.querySelector('.job-title').textContent + ':' + x.dataset.status));
  eq((await rows()).sort(), ['Junior Data Analyst:applied', 'Software Developer Intern:applied']);
  ok(await p.locator('.app-row .withdraw-btn').count() === 2);
  await p.click('#tab-matches'); await p.waitForSelector('.job'); await p.locator('.job', { hasText: 'Junior Accountant' }).locator('.apply-btn').click(); await p.locator('.job', { hasText: 'Junior Accountant' }).locator('.app-status').waitFor();
  await p.click('#tab-applications'); await p.waitForSelector('.app-row'); eq((await rows()).length, 3); ok((await p.textContent('.app-row[data-app]')).length > 0);
  // withdraw with confirmation
  await p.locator('.app-row', { hasText: 'Junior Accountant' }).locator('.withdraw-btn').click(); ok((await p.textContent('.dialog')).includes('Withdraw your application for Junior Accountant'));
  await p.locator('.dialog button', { hasText: 'Keep it' }).click(); eq((await rows()).length, 3, 'keeping it changes nothing');
  await p.locator('.app-row', { hasText: 'Junior Accountant' }).locator('.withdraw-btn').click(); await p.locator('.dialog button', { hasText: /^Withdraw$/ }).click();
  await p.waitForFunction(() => document.querySelectorAll('.app-row').length === 2); ok((await toasts(p)).some(t => t.includes('Application withdrawn')));
  eq((await api(p, '/api/applications')).applications.length, 2, 'gone on the server too');
  await p.click('#tab-matches'); await p.waitForSelector('.job'); eq(await p.locator('.job', { hasText: 'Junior Accountant' }).locator('.apply-btn').count(), 1, 'Apply is back');
  // read-only for other students
  await p.click('#tab-applications'); await switchTo(p, 'Khalid Al Harthi'); ok((await p.textContent('main')).includes('view-only') || (await p.locator('.app-row').count()) === 0, 'other students are not shown'); await switchTo(p, 'Aisha Al Balushi');
  // Arabic and phone
  await toggleLang(p); ok((await p.textContent('#tab-applications')).includes('طلباتي')); ok((await p.textContent('main')).includes('طلباتي')); await toggleLang(p);
  const q = await env.newPage({ viewport: { width: 390, height: 800 } }); await q.goto(q.base + '/#/login'); await q.click('#demo-student'); await q.waitForSelector('.job');
  const boxes = await q.$$eval('.tab', t => t.map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }));
  eq(boxes.length, 5); ok(boxes.every(b => b[0] >= 0 && b[1] <= 390), JSON.stringify(boxes));
  await q.click('#tab-applications'); await q.waitForSelector('.app-row'); eq(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflow');
});

test('Career hub', 'tab shows Top 3, skills in demand, roadmap and every skill per job; labels in EN and AR; no overflow at 390px', async p => {
  await demoStudent(p); await goTab(p, 'top3', '.top-card');
  eq((await p.textContent('#tab-top3')).trim(), 'Career hub');
  eq(await p.$$eval('.top-card', c => c.length), 3);
  ok((await p.$$eval('.demand-row', r => r.length)) >= 3, 'demand rows');
  eq(await p.$eval('.demand-row', r => r.querySelector('strong').textContent), 'English', 'most asked skill first');
  ok((await p.$$eval('.road-step', r => r.length)) >= 1, 'roadmap steps');
  eq(await p.$$eval('.hub-job', r => r.length), 7, 'one block per listing');
  eq(await p.$$eval('.hub-job:first-of-type .hub-skill', r => r.length), 0, 'a fully met job lists nothing to learn');
  await p.click('.hub-job:nth-of-type(2) summary'); ok((await p.$$eval('.hub-job[open] .hub-skill', r => r.length)) >= 2, 'not-met skills listed');
  ok((await p.$$eval('.hub-job[open] .hub-skill', r => r.map(x => x.dataset.status))).every(x => x === 'below' || x === 'missing'), 'met skills are not listed');
  await p.click('.hub-job[open] .hub-courses-btn'); await p.waitForSelector('.hub-job[open] .gap-courses:not([hidden])');
  eq(await p.getAttribute('.hub-job[open] .hub-courses-btn', 'aria-expanded'), 'true');
  await p.setViewportSize({ width: 390, height: 800 });
  eq(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no overflow');
  await p.setViewportSize({ width: 1280, height: 800 });
  await toggleLang(p); await p.waitForFunction(() => document.documentElement.lang === 'ar');
  ok((await p.textContent('#tab-top3')).includes('مركز المسار'));
});
run(tests).then(({ results, fail }) => {
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 1));
  console.log(fail ? fail + ' FAILED of ' + results.length : 'ALL ' + results.length + ' PASSED');
  process.exit(fail ? 1 : 0);
});
