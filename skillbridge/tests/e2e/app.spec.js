// Run: node app.spec.js   (needs: npm install in this folder; Playwright + chromium)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const URL = 'file:///' + path.resolve(__dirname, '../../index.html').replace(/\\/g, '/');
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const tests = [];
function test(req, name, fn) { tests.push({ req, name, fn }); }
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

// Open a fresh page (clean storage) and collect console/page errors
async function open(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, opts || {}));
  const page = await ctx.newPage();
  page.errs = [];
  page.on('console', m => { if (m.type() === 'error') page.errs.push('console: ' + m.text()); });
  page.on('pageerror', e => page.errs.push('pageerror: ' + e.message));
  page.on('dialog', d => d.dismiss());
  await page.goto(URL);
  page.ctx = ctx;
  return page;
}
const tab = (p, k) => p.click('#tab-' + k);
const cards = p => p.$$eval('.job', els => els.map(e => ({ id: e.dataset.id, title: e.querySelector('.job-title').textContent, pct: e.querySelector('.pct').textContent, pts: e.querySelector('.job-main + .pct').parentElement.parentElement.querySelector('p.small').textContent })));
const store = p => p.evaluate(() => JSON.parse(localStorage.getItem('skillbridge.v1')));
const selectStudent = (p, id) => p.selectOption('header select', id);
const reload = async p => { await p.reload(); };
const toastText = p => p.$$eval('.toast', els => els.map(e => e.textContent));

// ---------- Phase 2 / base ----------
test('M2,M3,Challenge: seed, sorted list', 'seed loads, Aisha active, 7 listings sorted high to low', async p => {
  const c = await cards(p);
  eq(c.length, 7);
  eq(c.map(x => x.pct), ['100%', '50%', '50%', '43%', '38%', '38%', '17%']);
  eq(c[0].title, 'Software Developer Intern');
  ok((await p.$$eval('header select option', o => o.length)) >= 3, 'need 2+ students');
  const sectors = new Set((await store(p)).listings.map(l => l.sector));
  ok(sectors.size >= 6, 'sectors differ');
});
test('Challenge: student switching', 'switching students changes the list to golden numbers', async p => {
  await selectStudent(p, 's2');
  eq((await cards(p)).map(x => x.pct), ['100%', '50%', '33%', '33%', '29%', '25%', '13%']);
  await selectStudent(p, 's3');
  eq((await cards(p)).map(x => x.pct), ['100%', '83%', '63%', '63%', '63%', '14%', '0%']);
});

// ---------- Phase 3 ----------
test('M1: profile skills', 'add skill, duplicate updates level, change level, remove, persists', async p => {
  await tab(p, 'profile');
  const n0 = await p.$$eval('.skill-row', e => e.length);
  await p.fill('#pf-skill', '  Power   BI ');
  await p.click('text=Add skill >> nth=0');
  eq(await p.$$eval('.skill-row', e => e.length), n0 + 1);
  await p.fill('#pf-skill', 'power bi');
  await p.selectOption('.card:nth-of-type(2) >> select >> nth=-1', 'Advanced').catch(() => {});
  await p.fill('#pf-skill', 'POWER bi');
  await p.click('button:has-text("Add skill") >> nth=-1').catch(() => {});
  eq(await p.$$eval('.skill-row', e => e.length), n0 + 1, 'duplicate created');
  ok((await toastText(p)).some(t => t === 'Updated'), 'Updated toast');
  await reload(p); await tab(p, 'profile');
  const sk = (await store(p)).students[0].skills.filter(s => s.name.toLowerCase() === 'power bi');
  eq(sk.length, 1);
  await p.click('button[aria-label="Remove Power BI"]');
  eq(await p.$$eval('.skill-row', e => e.length), n0);
  await reload(p);
  eq((await store(p)).students[0].skills.length, n0);
});
test('M1: edit name/major', 'name and major edits save and persist; empty name rejected', async p => {
  await tab(p, 'profile');
  await p.fill('#pf-name', 'Aisha Edited'); await p.press('#pf-name', 'Tab');
  await reload(p);
  eq((await store(p)).students[0].name, 'Aisha Edited');
  await tab(p, 'profile');
  await p.fill('#pf-name', '   '); await p.press('#pf-name', 'Tab');
  ok(await p.isVisible('.errors'), 'error shown');
  eq((await store(p)).students[0].name, 'Aisha Edited');
});
test('M1,Edge: new student 0 skills', 'new student with no skills: all 0%, no NaN, persists', async p => {
  await tab(p, 'profile');
  await p.fill('#ns-name', 'Zero Skills'); await p.fill('#ns-major', 'Art');
  await p.click('button:has-text("Add student")');
  eq(await p.$eval('header select', s => s.selectedOptions[0].textContent), 'Zero Skills');
  await tab(p, 'matches');
  const c = await cards(p);
  eq(c.length, 7); ok(c.every(x => x.pct === '0%'), 'all 0%');
  ok(!(await p.textContent('body')).includes('NaN'), 'NaN on page');
  await reload(p);
  eq((await store(p)).students.length, 4);
});
test('M1: new student validation', 'empty student name/major shows errors, nothing added', async p => {
  await tab(p, 'profile');
  await p.click('button:has-text("Add student")');
  ok(await p.isVisible('.errors'));
  eq((await store(p)).students.length, 3);
});
test('M6: employer validation', 'empty, no Essential, duplicate, blank row all show errors and save nothing', async p => {
  await tab(p, 'employer');
  await p.click('button:has-text("Add listing")');
  let e = await p.$$eval('.errors li', l => l.map(x => x.textContent));
  ok(e.length >= 5, 'empty form errors: ' + e);
  eq((await store(p)).listings.length, 7);
  const base = async (rows) => {
    await p.fill('input[maxlength="80"] >> nth=0', 'Test Job');
  };
  // fill header fields
  await p.locator('.card input[list="dl-sectors"]').fill('Retail');
  await p.locator('.card input[list="dl-locations"]').fill('Muscat');
  await p.locator('.card select').first().selectOption('Job');
  await p.locator('.card label:has-text("Title") input').fill('Test Job');
  // row 1 desirable only
  await p.locator('.skill-form-row input').nth(0).fill('Python');
  await p.locator('.skill-form-row select').nth(0).selectOption('Desirable');
  await p.click('button:has-text("Add listing")');
  e = await p.$$eval('.errors li', l => l.map(x => x.textContent));
  ok(e.some(x => x.includes('Essential')), 'essential error: ' + e);
  // duplicate
  await p.click('button:has-text("Add skill") >> nth=-1');
  await p.locator('.skill-form-row input').nth(1).fill(' PYTHON ');
  await p.click('button:has-text("Add listing")');
  e = await p.$$eval('.errors li', l => l.map(x => x.textContent));
  ok(e.some(x => x.includes('already')), 'duplicate error: ' + e);
  // blank row
  await p.locator('.skill-form-row input').nth(1).fill('');
  await p.click('button:has-text("Add listing")');
  e = await p.$$eval('.errors li', l => l.map(x => x.textContent));
  ok(e.some(x => x.includes('Row 2')), 'blank row error: ' + e);
  ok(await p.locator('.invalid').count() > 0, 'invalid highlight');
  eq((await store(p)).listings.length, 7, 'saved despite errors');
  eq(await p.locator('.card label:has-text("Title") input').inputValue(), 'Test Job', 'draft lost on re-render');
});
test('M6,M7: employer success', 'valid listing with custom mixed-case skills is scored at once, highlighted, persists', async p => {
  await tab(p, 'employer');
  await p.locator('.card label:has-text("Title") input').fill('  Data   Clerk ');
  await p.locator('.card input[list="dl-sectors"]').fill('Retail');
  await p.locator('.card input[list="dl-locations"]').fill('Nizwa');
  await p.locator('.card select').first().selectOption('Job');
  await p.locator('.skill-form-row input').nth(0).fill(' python ');
  await p.locator('.skill-form-row select').nth(1).selectOption('Beginner');
  await p.click('button:has-text("Add listing")');
  ok(await p.locator('#tab-matches[aria-selected="true"]').count() === 1, 'switched to Matches');
  const c = await cards(p);
  eq(c.length, 8);
  const mine = c.find(x => x.title === 'Data Clerk');
  ok(mine, 'new card');
  eq(mine.pct, '100%');
  ok(await p.locator('.highlight').count() === 1, 'highlighted');
  ok((await toastText(p)).some(t => /^Added\. Match 100%, rank \d+ of 8$/.test(t)), 'toast ' + (await toastText(p)));
  await reload(p);
  eq((await cards(p)).length, 8);
});
test('M4: gap report', 'gap report shows Met / Below with current vs required / Missing', async p => {
  const card = p.locator('.job', { hasText: 'Junior Data Analyst' });
  await card.locator('button:has-text("Gap report")').click();
  const txt = await p.textContent('.dialog');
  ok(/Met/.test(txt) && /Below level/.test(txt) && /Missing/.test(txt));
  ok(txt.includes('Beginner -> needs Intermediate'), 'below detail (SQL): ' + txt);
  ok(/Excel/.test(txt) && /Data Analysis/.test(txt) && /Power BI/.test(txt));
  await p.keyboard.press('Escape');
  eq(await p.locator('.dialog').count(), 0, 'Esc closes');
  eq(await p.evaluate(() => document.activeElement.textContent), 'Gap report', 'focus returns');
});
test('M8: math drawer', 'math total equals card %, (.5 rounds up) only for exact .5', async p => {
  for (const c of await cards(p)) {
    const card = p.locator(`.job[data-id="${c.id}"]`);
    await card.locator('button:has-text("Show math")').click();
    const line = await p.locator(`.job[data-id="${c.id}"] .math-total`).textContent();
    ok(line.endsWith(c.pct) || line.includes('-> ' + c.pct.replace('%', '') + '%'), 'line ' + line + ' vs ' + c.pct);
    const half = line.includes('(.5 rounds up)');
    const exact = line.match(/= ([\d.]+) ->/)[1];
    eq(half, /\.5$/.test(exact), 'half flag for ' + line);
  }
  const gst = await p.locator('.job', { hasText: 'Guest Services Trainee' }).locator('.math-total').textContent();
  ok(gst.includes('37.5') && gst.includes('(.5 rounds up)') && gst.includes('38%'), gst);
});
test('Edge: XSS and long text', 'script tags in names/titles are text; long text does not overflow', async p => {
  await tab(p, 'profile');
  await p.fill('#ns-name', '<script>alert(1)</script>'); await p.fill('#ns-major', '<img src=x onerror=alert(2)>');
  await p.click('button:has-text("Add student")');
  await tab(p, 'employer');
  const long = 'A'.repeat(60);
  await p.locator('.card label:has-text("Title") input').fill('<b>bold</b>' + long.slice(0, 40));
  await p.locator('.card input[list="dl-sectors"]').fill(long);
  await p.locator('.card input[list="dl-locations"]').fill('<i>x</i>');
  await p.locator('.card select').first().selectOption('Internship');
  await p.locator('.skill-form-row input').nth(0).fill('<u>skill</u>' + 'x'.repeat(20));
  await p.click('button:has-text("Add listing")');
  eq(await p.locator('main b, main i, main u, main script, main img').count(), 0, 'html injected');
  ok((await p.textContent('.highlight')).includes('<b>bold</b>'), 'literal text shown');
  eq(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'horizontal overflow');
  eq(p.errs.length, 0);
});

// ---------- Phase 4 ----------
const topCards = p => p.$$eval('.top-card', els => els.map(e => ({ skill: e.querySelector('h3').textContent, gain: e.querySelector('.chip').textContent, learn: e.querySelector('p').textContent, course: e.querySelector('.course').textContent })));
test('M5,M9: Top 3 golden', 'Top 3 for s1, s2, s3 equals golden, with course cards', async p => {
  await tab(p, 'top3');
  let t = await topCards(p);
  eq(t.map(x => x.skill), ['Communication', 'Customer Service', 'Data Analysis']);
  eq(t.map(x => x.gain), ['+5 pts across 3 listings', '+4 pts across 2 listings', '+3 pts across 2 listings']);
  eq(t.map(x => x.learn), ['Learn to: Advanced', 'Learn to: Intermediate', 'Learn to: Beginner']);
  ok(t[0].course.includes('Group Communication, Teamwork and Leadership') || t[0].course.includes('Workplace Communication'), 'Communication courses: ' + t[0].course);
  ok(t[2].course.includes('Data Analysis with Python') && t[2].course.includes('Free'), 'course');
  await selectStudent(p, 's2'); t = await topCards(p);
  eq(t.map(x => x.skill), ['Customer Service', 'Problem Solving', 'Data Analysis']);
  await selectStudent(p, 's3'); t = await topCards(p);
  eq(t.map(x => x.skill), ['Problem Solving', 'SQL', 'Safety (HSE)']);
  ok(t[1].course.includes('CS50 SQL'), 'SQL course: ' + t[1].course);
  ok(t[2].course.includes('Search for a Safety (HSE) course'), 'fallback text kept: ' + t[2].course);
  ok((await p.textContent('main')).includes('filters do not apply'));
});
test('M5: Top 3 reacts to profile', 'adding a skill in Profile changes Top 3', async p => {
  await tab(p, 'profile');
  await p.fill('#pf-skill', 'Data Analysis'); await p.selectOption('.card:has(#pf-skill) .row select', 'Beginner');
  await p.click('button:has-text("Add skill")');
  await tab(p, 'top3');
  ok(!(await topCards(p)).some(x => x.skill === 'Data Analysis'), 'Data Analysis still in Top 3');
});
test('M5,Edge: Top 3 empty state and 0 skills', 'full-skill student sees empty message; 0-skill student sees 3 cards', async p => {
  await tab(p, 'profile');
  await p.fill('#ns-name', 'Nobody'); await p.fill('#ns-major', 'X'); await p.click('button:has-text("Add student")');
  await tab(p, 'top3');
  eq((await topCards(p)).length, 3);
  // give the student every requirement at Advanced
  const st = await store(p);
  const names = [...new Set(st.listings.flatMap(l => l.skills.map(s => s.name)))];
  await tab(p, 'profile');
  for (const n of names) {
    await p.fill('#pf-skill', n); await p.selectOption('.card:has(#pf-skill) .row select', 'Advanced');
    await p.click('button:has-text("Add skill")');
  }
  await tab(p, 'top3');
  ok((await p.textContent('main')).includes('You meet every requirement.'), 'empty state');
});

// ---------- Phase 5 ----------
const titles = p => p.$$eval('.job .job-title', e => e.map(x => x.textContent));
const summary = p => p.textContent('[role=status]');
test('M9: filters and search', 'keyword, sector, type filters, combine, Clear, empty state, summary counts', async p => {
  eq((await summary(p)).trim(), '7 listings - 2 at 70% or more'.replace('2 at', '1 at'), 'initial summary');
  await p.fill('input[type=search]', '  POWER   bi ');
  eq(await titles(p), ['Junior Data Analyst']);
  await p.fill('input[type=search]', 'duqm'); eq(await titles(p), ['Network Support Technician']);
  await p.fill('input[type=search]', 'cybersecurity'); eq(await titles(p), ['Network Support Technician']);
  await p.fill('input[type=search]', 'zzzz');
  ok((await p.textContent('main')).includes('No listings match your filters.'), 'empty state');
  eq((await summary(p)).trim(), '0 listings - 0 at 70% or more');
  await p.click('button:has-text("Clear")');
  eq((await titles(p)).length, 7);
  await p.selectOption('select[aria-label="Sector"]', 'Retail'); eq(await titles(p), ['Customer Experience Intern']);
  await p.selectOption('select[aria-label="Sector"]', ''); await p.selectOption('select[aria-label="Type"]', 'Internship');
  eq((await titles(p)).length, 3);
  await p.selectOption('select[aria-label="Sector"]', 'Technology');
  eq(await titles(p), ['Software Developer Intern']);
  await p.selectOption('select[aria-label="Type"]', 'Job'); // Technology + Job = none
  eq((await titles(p)).length, 0);
  await p.click('button:has-text("Clear")'); eq((await titles(p)).length, 7);
});
test('M5,M9: Top 3 ignores filters', 'Top 3 identical before/after applying a filter', async p => {
  await tab(p, 'top3'); const a = await topCards(p);
  await tab(p, 'matches'); await p.selectOption('select[aria-label="Sector"]', 'Retail');
  await tab(p, 'top3'); eq(await topCards(p), a);
});
test('M9: AR/EN + RTL', 'AR toggle flips dir/lang, labels, titles; survives reload; EN returns', async p => {
  await p.click('button[aria-label="Language"]');
  eq(await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir]), ['ar', 'rtl']);
  ok((await p.textContent('#tab-matches')).trim() === 'المطابقات');
  eq((await titles(p))[0], 'متدرب مطور برمجيات');
  ok((await p.textContent('.job')).includes('التقنية - مسقط'), 'sector/location AR');
  ok(/^[0-9]+%$/.test((await p.textContent('.pct')).trim()), 'Latin digits');
  eq((await store(p)).lang, 'ar');
  await reload(p);
  eq(await p.evaluate(() => document.documentElement.dir), 'rtl', 'dir after reload');
  eq((await titles(p))[0], 'متدرب مطور برمجيات');
  await p.click('button[aria-label="اللغة"]');
  eq(await p.evaluate(() => document.documentElement.dir), 'ltr');
  eq((await titles(p))[0], 'Software Developer Intern');
});
test('M9,Edge: Arabic search', 'Arabic keywords find listings by skill, sector, location, title', async p => {
  await p.click('button[aria-label="Language"]');
  await p.fill('input[type=search]', 'إكسل'); eq((await titles(p)).length, 3);
  await p.fill('input[type=search]', 'الطاقة'); eq((await titles(p)).length, 1);
  await p.fill('input[type=search]', 'مسقط'); eq((await titles(p)).length, 4);
  await p.fill('input[type=search]', 'محاسب'); eq((await titles(p)).length, 1);
  await p.fill('input[type=search]', 'excel'); eq((await titles(p)).length, 3, 'English still works in AR mode');
});
test('M9: AR on every tab', 'every tab renders in AR with Arabic labels, math/gap/top3 translated', async p => {
  await p.click('button[aria-label="Language"]');
  await p.locator('.job').first().locator('button').nth(1).click();
  ok((await p.textContent('.math-total')).includes('المكتسب'), 'math AR');
  await p.locator('.job').first().locator('button').first().click();
  ok((await p.textContent('.dialog')).includes('مستوفاة'), 'gap AR'); await p.keyboard.press('Escape');
  await tab(p, 'top3'); ok((await p.textContent('.top-card')).includes('تعلّم حتى'), 'top3 AR');
  await tab(p, 'profile'); ok((await p.textContent('main')).includes('اسم المهارة'));
  await tab(p, 'employer'); ok((await p.textContent('main')).includes('إضافة فرصة'));
  await p.click('button:has-text("إضافة الفرصة")');
  ok((await p.textContent('.errors')).includes('أدخل المسمى'), 'errors AR');
  eq(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
});
test('M9,Edge: AR toast + Arabic input', 'Arabic student/listing input shown as typed; toast in Arabic', async p => {
  await p.click('button[aria-label="Language"]');
  await tab(p, 'profile');
  await p.fill('#ns-name', 'فاطمة الكندي'); await p.fill('#ns-major', 'هندسة'); await p.click('button:has-text("إضافة طالب")');
  await p.fill('#pf-skill', 'برمجة'); await p.click('button:has-text("إضافة مهارة")');
  await tab(p, 'employer');
  await p.locator('.card label:has-text("المسمى") input').fill('مهندس');
  await p.locator('.card input[list="dl-sectors"]').fill('Energy'); await p.locator('.card input[list="dl-locations"]').fill('نزوى');
  await p.locator('.card select').first().selectOption('Job');
  await p.locator('.skill-form-row input').nth(0).fill('برمجة');
  await p.click('button:has-text("إضافة الفرصة")');
  ok((await toastText(p)).some(t => /^تمت الإضافة\. المطابقة 100%، المرتبة 1 من 8$/.test(t)), 'AR toast ' + (await toastText(p)));
  ok((await titles(p)).includes('مهندس'));
});

// ---------- Phase 6 ----------
const wiRows = p => p.$$eval('.table-wide tbody tr', r => r.map(x => ({ id: x.dataset.id, t: x.cells[0].textContent, pct: x.cells[1].textContent.replace(/\s+/g, ' ').trim(), rank: x.cells[2].textContent.replace(/\s+/g, ' ').trim() })));
async function wiApply(p, name, level) {
  await p.fill('#wi-skill', name);
  await p.selectOption('.card:has(#wi-skill) .row select', level);
  await p.click('button:has-text("Apply change")');
}
test('M10: What-If preview', 'apply Communication=Intermediate: new %, rank moves, counter; localStorage unchanged', async p => {
  const before = JSON.stringify(await store(p));
  await selectStudent(p, 's2'); await tab(p, 'whatif');
  const before2 = JSON.stringify(await store(p));
  const r0 = await wiRows(p);
  await wiApply(p, 'Problem Solving', 'Intermediate');
  eq(JSON.stringify(await store(p)), before2, 'storage changed by preview');
  const r1 = await wiRows(p);
  const sdi = r1.find(x => x.t === 'Software Developer Intern');
  ok(sdi.pct.startsWith('13% -> '), sdi.pct);
  ok(!sdi.pct.startsWith('13% -> 13%'), 'pct did not change: ' + sdi.pct);
  ok(r1.some(x => /up \d/.test(x.rank)) || r1.some(x => /same/.test(x.rank)), 'rank text');
  eq((await p.textContent('.counter')).trim().startsWith('Jobs at 70% or more: 1 -> '), true);
  // sorted by what-if rank
  const nextRanks = r1.map(x => +x.rank.match(/-> #(\d+)/)[1]); eq(nextRanks, [1, 2, 3, 4, 5, 6, 7]);
  // real Matches unchanged
  await tab(p, 'matches');
  eq((await cards(p)).map(x => x.pct), ['100%', '50%', '33%', '33%', '29%', '25%', '13%']);
  // Clear discards
  await tab(p, 'whatif'); await p.click('button:has-text("Clear")');
  eq(await wiRows(p), r0);
  eq(await p.locator('.skill-list li').count(), 0);
  eq(JSON.stringify(await store(p)), before2);
});
test('M10: What-If remove change', 'draft change list: remove one change, "None" removes a skill in the copy', async p => {
  await tab(p, 'whatif');
  await wiApply(p, 'English', ''); // Aisha loses English (A): hurts l1/l3/l5/l6...
  const r = await wiRows(p);
  ok(r.some(x => { const m = x.pct.match(/(\d+)% -> (\d+)%/); return +m[2] < +m[1]; }), 'some % must drop');
  await p.click('button[aria-label^="Remove change"]');
  ok((await p.textContent('.card:has(#wi-skill)')).includes('No changes yet.'));
  eq(JSON.stringify((await store(p)).students[0].skills.some(s => s.name === 'English')), 'true');
});
test('M10,M7: What-If Save', 'Save writes draft to the real student, updates Matches and Top 3, persists, clears draft', async p => {
  await tab(p, 'whatif');
  await wiApply(p, 'Communication', 'Advanced');
  await p.click('button:has-text("Save to profile")');
  ok((await toastText(p)).includes('Saved to profile.'));
  eq(await p.locator('.skill-list li').count(), 0, 'draft cleared');
  await reload(p);
  ok((await store(p)).students[0].skills.some(s => s.name === 'Communication' && s.level === 'Advanced'));
  await tab(p, 'top3'); ok(!(await topCards(p)).some(x => x.skill === 'Communication'), 'Top 3 not updated');
  await tab(p, 'matches'); const c = await cards(p);
  eq(c.find(x => x.title === 'Logistics Coordinator').pct, '63%'); // 5/8
});
test('M10: What-If cleared on student switch', 'switching student clears the draft', async p => {
  await tab(p, 'whatif'); await wiApply(p, 'SQL', 'Advanced');
  eq(await p.locator('.skill-list li').count(), 1);
  await selectStudent(p, 's2');
  eq(await p.locator('.skill-list li').count(), 0);
});
test('M10,Edge: What-If validation', 'empty skill name shows an error and adds no change', async p => {
  await tab(p, 'whatif'); await p.click('button:has-text("Apply change")');
  ok(await p.isVisible('.errors')); eq(await p.locator('.skill-list li').count(), 0);
});
test('N1: 70% counter on Matches', 'Matches summary counts listings at 70%+ (real and filtered)', async p => {
  await selectStudent(p, 's3');
  eq((await summary(p)).trim(), '7 listings - 2 at 70% or more');
  await p.selectOption('select[aria-label="Sector"]', 'Retail');
  eq((await summary(p)).trim(), '1 listings - 1 at 70% or more');
});

// ---------- Phase 7 ----------
test('M7: Reset', 'Reset needs confirm, restores seed (listings, students, skills), keeps language', async p => {
  await tab(p, 'profile'); await p.fill('#ns-name', 'Temp'); await p.fill('#ns-major', 'T'); await p.click('button:has-text("Add student")');
  await p.click('button[aria-label="Language"]');
  await p.click('button:has-text("البيانات")'); await p.click('button:has-text("إعادة إلى البيانات الأولية")');
  ok(await p.locator('.dialog').count() === 2, 'confirm dialog opened');
  await p.keyboard.press('Escape'); // cancel confirm
  eq((await store(p)).students.length, 4, 'reset ran without confirm');
  await p.click('button:has-text("إعادة إلى البيانات الأولية")'); await p.click('button:has-text("نعم، أعد الضبط")');
  const s = await store(p);
  eq([s.students.length, s.listings.length, s.lang, s.activeStudentId], [3, 7, 'ar', 's1']);
  await reload(p); eq((await store(p)).students.length, 3);
});
test('N2: Export', 'Export JSON downloads skillbridge-data.json with students and listings', async p => {
  await p.click('button:has-text("Data")');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Export JSON")')]);
  eq(dl.suggestedFilename(), 'skillbridge-data.json');
  const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  eq([j.students.length, j.listings.length], [3, 7]);
});
test('N2,Edge: Import bad JSON', 'bad JSON, wrong shape, bad enum: errors shown, nothing changes', async p => {
  const before = JSON.stringify(await store(p));
  await p.click('button:has-text("Data")');
  for (const bad of ['{oops', '{"students":[]}', JSON.stringify({ students: [{ name: 'A', major: 'B', skills: [{ name: 'x', level: 'Expert' }] }], listings: [{ title: '' }] })]) {
    await p.fill('#import-text', bad); await p.click('button:has-text("Import") >> nth=-1').catch(() => {});
    await p.locator('.dialog >> button', { hasText: /^Import$/ }).click();
    ok(await p.locator('.dialog .errors li').count() > 0, 'no errors shown for ' + bad);
    eq(await p.locator('.dialog').count(), 1, 'confirm opened for invalid input');
  }
  ok((await p.textContent('.dialog .errors')).length > 10);
  eq(JSON.stringify(await store(p)), before);
});
test('N2: Import valid', 'valid import (judge data) with confirm replaces data; scores match reference', async p => {
  const data = { students: [{ name: 'Judge Student', major: 'Math', skills: [{ name: ' python ', level: 'Intermediate' }, { name: 'SQL', level: 'Beginner' }] }],
    listings: [{ title: 'Judge Job', sector: 'Energy', location: 'Muscat', type: 'Job', skills: [{ name: 'Python', need: 'Essential', minLevel: 'Advanced' }, { name: 'SQL', need: 'Essential', minLevel: 'Intermediate' }, { name: 'Excel', need: 'Desirable', minLevel: 'Beginner' }] }] };
  await p.click('button:has-text("Data")');
  await p.fill('#import-text', JSON.stringify(data));
  await p.locator('.dialog >> button', { hasText: /^Import$/ }).click();
  await p.click('button:has-text("Yes, import")');
  const c = await cards(p);
  eq(c.map(x => [x.title, x.pct]), [['Judge Job', '40%']]); // PRD example A
  eq(await p.$eval('header select', s => s.selectedOptions[0].textContent), 'Judge Student');
  await reload(p); eq((await cards(p)).length, 1);
});
test('N3: Vision 2040 badge', 'badge on Energy, Logistics, Tourism listings only', async p => {
  const v = await p.$$eval('.job', e => e.map(x => [x.querySelector('.job-title').textContent, !!x.querySelector('.badge-vision')]));
  const withBadge = v.filter(x => x[1]).map(x => x[0]).sort();
  eq(withBadge, ['Guest Services Trainee', 'Junior Data Analyst', 'Logistics Coordinator']);
});
test('Keyboard: dialogs', 'Esc closes, Tab stays inside, focus returns to opener', async p => {
  await p.click('button:has-text("Data")');
  const inside = async () => p.evaluate(() => !!document.activeElement.closest('.dialog'));
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); ok(await inside(), 'focus escaped on tab ' + i); }
  for (let i = 0; i < 4; i++) { await p.keyboard.press('Shift+Tab'); ok(await inside(), 'focus escaped on shift-tab'); }
  await p.keyboard.press('Escape');
  eq(await p.locator('.dialog').count(), 0);
  eq(await p.evaluate(() => document.activeElement.textContent), 'Data');
  // nested: reset confirm closes first, then data dialog
  await p.click('button:has-text("Data")'); await p.click('button:has-text("Reset to seed")');
  eq(await p.locator('.dialog').count(), 2);
  await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 1);
  await p.keyboard.press('Escape'); eq(await p.locator('.dialog').count(), 0);
});

// ---------- Phase 9 ----------
test('Courses', 'Top 3 shows up to 2 real course links (free first, new tab, noopener); old suggestion / fallback kept', async p => {
  await tab(p, 'top3');
  const info = await p.$$eval('.top-card', cs => cs.map(c => ({ skill: c.querySelector('h3').textContent, links: [...c.querySelectorAll('a.course-link')].map(a => ({ href: a.href, target: a.target, rel: a.rel, text: a.textContent })), text: c.querySelector('.course').textContent })));
  eq(info.map(x => x.skill), ['Communication', 'Customer Service', 'Data Analysis']);
  eq(info[0].links.length, 2); eq(info[1].links.length, 1);
  for (const l of info.flatMap(x => x.links)) { ok(l.href.startsWith('https://'), l.href); eq(l.target, '_blank'); ok(l.rel.includes('noopener')); }
  ok(info[1].links[0].href === 'https://alison.com/course/customer-service-skills', info[1].links[0].href);
  eq(info[2].links.length, 0); ok(info[2].text.includes('Data Analysis with Python'), 'old suggestion kept');
  ok(info[0].text.includes('Free'), 'price shown');
  await p.click('button[aria-label="Language"]');
  ok((await p.textContent('.top-card .course')).includes('دورات مقترحة'), 'AR heading');
  ok((await p.textContent('.top-card .course')).includes('مجاني'), 'AR price');
});
test('Omanisation: seed', 'no seed listing carries the Omanisation badge; filter shows empty state', async p => {
  eq(await p.locator('.badge-oman').count(), 0);
  await p.check('#f-oman');
  eq((await titles(p)).length, 0);
  ok((await p.textContent('main')).includes('No listings match your filters.'));
  eq((await summary(p)).trim(), '0 listings - 0 at 70% or more');
  await p.click('button:has-text("Clear")'); eq(await p.locator('#f-oman').isChecked(), false); eq((await titles(p)).length, 7);
});
async function addOmanListing(p, title, tag, lang) {
  await tab(p, 'employer');
  const L = lang === 'ar' ? { t: 'المسمى', add: 'إضافة الفرصة' } : { t: 'Title', add: 'Add listing' };
  await p.locator(`.card label:has-text("${L.t}") input`).fill(title);
  await p.locator('.card input[list="dl-sectors"]').fill('Retail'); await p.locator('.card input[list="dl-locations"]').fill('Muscat');
  await p.locator('.card select').first().selectOption('Job');
  await p.locator('.skill-form-row input').nth(0).fill('Excel');
  if (tag) await p.check('#emp-oman');
  await p.click(`button:has-text("${L.add}")`);
}
test('Omanisation: employer, badge, filter, persistence (EN)', 'checkbox sets the tag; badge with tooltip; filter; survives reload; export has the field', async p => {
  await addOmanListing(p, 'Tagged Role', true, 'en');
  await addOmanListing(p, 'Plain Role', false, 'en');
  eq(await p.locator('.badge-oman').count(), 1);
  const badge = p.locator('.job:has-text("Tagged Role") .badge-oman');
  ok((await badge.getAttribute('title')).includes('never changes the match score'), 'tooltip');
  eq(await p.locator('.job:has-text("Plain Role") .badge-oman').count(), 0);
  await p.check('#f-oman'); eq(await titles(p), ['Tagged Role']);
  await p.selectOption('select[aria-label="Type"]', 'Internship'); eq((await titles(p)).length, 0);
  await p.click('button:has-text("Clear")');
  await reload(p);
  eq((await store(p)).listings.filter(l => l.omanisation).map(l => l.title), ['Tagged Role']);
  eq(await p.locator('.badge-oman').count(), 1);
  await p.click('button:has-text("Data")');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Export JSON")')]);
  const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  eq(j.listings.map(l => l.omanisation), [false, false, false, false, false, false, false, true, false]);
});
test('Omanisation: tag never changes % or order', 'identical listings with and without the tag score the same and sort only by the normal rule', async p => {
  const data = { students: [{ name: 'Same', major: 'X', skills: [{ name: 'Excel', level: 'Beginner' }] }], listings: [
    { title: 'B Role', sector: 'Retail', location: 'Muscat', type: 'Job', omanisation: true, skills: [{ name: 'Excel', need: 'Essential', minLevel: 'Intermediate' }, { name: 'SQL', need: 'Desirable', minLevel: 'Beginner' }] },
    { title: 'A Role', sector: 'Retail', location: 'Muscat', type: 'Job', skills: [{ name: 'Excel', need: 'Essential', minLevel: 'Intermediate' }, { name: 'SQL', need: 'Desirable', minLevel: 'Beginner' }] },
    { title: 'C Role', sector: 'Retail', location: 'Muscat', type: 'Job', omanisation: true, skills: [{ name: 'Excel', need: 'Essential', minLevel: 'Beginner' }] }] };
  await p.click('button:has-text("Data")'); await p.fill('#import-text', JSON.stringify(data));
  await p.locator('.dialog >> button', { hasText: /^Import$/ }).click(); await p.click('button:has-text("Yes, import")');
  eq((await cards(p)).map(x => [x.title, x.pct]), [['C Role', '100%'], ['A Role', '33%'], ['B Role', '33%']]);
  eq(await p.locator('.badge-oman').count(), 2);
  eq((await store(p)).listings.map(l => l.omanisation), [true, false, true], 'missing value must become false');
  await tab(p, 'top3'); const t1 = await topCards(p);
  await tab(p, 'matches'); await p.check('#f-oman');
  await tab(p, 'top3'); eq(await topCards(p), t1, 'Top 3 changed by filter');
});
test('Omanisation: AR', 'AR labels: checkbox, badge, tooltip, filter, toast; layout fits at 390px', async p => {
  await p.click('button[aria-label="Language"]');
  await addOmanListing(p, 'دور تعمين', true, 'ar');
  const badge = p.locator('.job:has-text("دور تعمين") .badge-oman');
  eq((await badge.textContent()).trim(), 'التعمين');
  ok((await badge.getAttribute('title')).includes('لا تغيّر نسبة المطابقة'), 'AR tooltip');
  ok((await p.textContent('.filters')).includes('وظائف التعمين فقط'));
  await p.check('#f-oman'); eq(await titles(p), ['دور تعمين']);
  await tab(p, 'employer'); ok((await p.textContent('main')).includes('وظيفة ذات أولوية للتعمين'));
  await p.setViewportSize({ width: 390, height: 800 });
  for (const k of ['matches', 'employer', 'top3']) { await tab(p, k); eq(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, k + ' overflow'); }
});

// ---------- Phase 8 ----------
// Independent reference used by the judge simulation (integer remainder rounding, separate from the app)
function refPct(listing, student) {
  const lv = { Beginner: 1, Intermediate: 2, Advanced: 3 }, key = n => n.trim().split(/\s+/).join(' ').toLowerCase();
  const have = {}; student.skills.forEach(s => { have[key(s.name)] = Math.max(have[key(s.name)] || 0, lv[s.level]); });
  let e = 0, t = 0;
  listing.skills.forEach(r => { const w = r.need === 'Essential' ? 2 : 1, h = have[key(r.name)] || 0; t += 2 * w; e += h === 0 ? 0 : h >= lv[r.minLevel] ? 2 * w : w; });
  if (!t) return 0;
  const q = Math.floor(100 * e / t), rem = 100 * e - q * t; return 2 * rem >= t ? q + 1 : q;
}
function refTop(listings, student) {
  const lv = { Beginner: 1, Intermediate: 2, Advanced: 3 }, key = n => n.trim().split(/\s+/).join(' ').toLowerCase();
  const have = {}; student.skills.forEach(s => { have[key(s.name)] = Math.max(have[key(s.name)] || 0, lv[s.level]); });
  const g = {};
  listings.forEach(l => l.skills.forEach(r => { const k = key(r.name), w = r.need === 'Essential' ? 2 : 1, h = have[k] || 0, x = h >= lv[r.minLevel] ? 0 : h === 0 ? w : w / 2; g[k] = g[k] || { g: 0, n: 0 }; if (x > 0) { g[k].g += x; g[k].n++; } }));
  return Object.keys(g).filter(k => g[k].g > 0).sort((a, b) => g[b].g - g[a].g || g[b].n - g[a].n || (a < b ? -1 : 1)).slice(0, 3);
}
test('Judge simulation', 'new student with 3 custom skills + new listing with messy custom skills: UI % and Top 3 match the reference', async p => {
  await tab(p, 'profile');
  await p.fill('#ns-name', 'Judge Jane'); await p.fill('#ns-major', 'Marine Biology'); await p.click('button:has-text("Add student")');
  for (const [n, l] of [['  Marine   Surveying ', 'Advanced'], ['pYtHoN', 'Beginner'], ['Drone Piloting', 'Intermediate']]) {
    await p.fill('#pf-skill', n); await p.selectOption('.card:has(#pf-skill) .row select', l); await p.click('button:has-text("Add skill")');
  }
  await tab(p, 'employer');
  await p.locator('.card label:has-text("Title") input').fill('Reef Surveyor');
  await p.locator('.card input[list="dl-sectors"]').fill('Tourism'); await p.locator('.card input[list="dl-locations"]').fill('Salalah');
  await p.locator('.card select').first().selectOption('Internship');
  const rows = [[' marine surveying', 'Essential', 'Intermediate'], ['PYTHON  ', 'Essential', 'Intermediate'], ['drone   piloting', 'Desirable', 'Advanced'], ['Boat Licence', 'Desirable', 'Beginner']];
  await p.locator('.skill-form-row input').nth(0).fill(rows[0][0]); await p.locator('.skill-form-row select').nth(0).selectOption(rows[0][1]); await p.locator('.skill-form-row select').nth(1).selectOption(rows[0][2]);
  for (let i = 1; i < rows.length; i++) {
    await p.click('button:has-text("Add skill") >> nth=-1');
    await p.locator('.skill-form-row input').nth(i).fill(rows[i][0]);
    await p.locator('.skill-form-row').nth(i).locator('select').nth(0).selectOption(rows[i][1]);
    await p.locator('.skill-form-row').nth(i).locator('select').nth(1).selectOption(rows[i][2]);
  }
  await p.click('button:has-text("Add listing")');
  const st = await store(p), me = st.students.find(s => s.name === 'Judge Jane');
  const shown = await cards(p);
  eq(shown.length, 8);
  for (const l of st.listings) eq(shown.find(x => x.id === l.id).pct, refPct(l, me) + '%', 'pct for ' + l.title);
  const pcts = shown.map(x => parseInt(x.pct)); eq(pcts, pcts.slice().sort((a, b) => b - a), 'not sorted');
  await tab(p, 'top3');
  const keys = (await topCards(p)).map(x => x.skill.trim().split(/\s+/).join(' ').toLowerCase());
  eq(keys, refTop(st.listings, me).map(k => k), 'Top 3 differs');
  await reload(p); eq((await store(p)).students.length, 4);
});
test('Reference via UI', 'all 3 seed students: every displayed % equals the independent reference', async p => {
  const st = await store(p);
  for (const s of st.students) {
    await selectStudent(p, s.id);
    const shown = await cards(p);
    for (const l of st.listings) eq(shown.find(x => x.id === l.id).pct, refPct(l, s) + '%', s.name + ' ' + l.title);
    await tab(p, 'top3'); await tab(p, 'matches');
  }
});
test('Challenge: scoring rules', 'Essential=2, Desirable=1; full/half/zero through the UI (PRD example A, B-like, C)', async p => {
  // import a precise scenario: Python=Int, SQL=Beg vs job from PRD A => 40%; and 3/8 => 38%
  const data = { students: [{ name: 'Rule Check', major: 'X', skills: [{ name: 'Python', level: 'Intermediate' }, { name: 'SQL', level: 'Beginner' }] }],
    listings: [
      { id: 'a', title: 'A Example', sector: 'Energy', location: 'Muscat', type: 'Job', skills: [{ name: 'Python', need: 'Essential', minLevel: 'Advanced' }, { name: 'SQL', need: 'Essential', minLevel: 'Intermediate' }, { name: 'Excel', need: 'Desirable', minLevel: 'Beginner' }] },
      { id: 'c', title: 'C Example', sector: 'Retail', location: 'Sohar', type: 'Job', skills: [{ name: 'Python', need: 'Essential', minLevel: 'Advanced' }, { name: 'SQL', need: 'Essential', minLevel: 'Beginner' }, { name: 'Excel', need: 'Essential', minLevel: 'Beginner' }, { name: 'Power BI', need: 'Desirable', minLevel: 'Beginner' }, { name: 'Teamwork', need: 'Desirable', minLevel: 'Beginner' }] }
    ] };
  await p.click('button:has-text("Data")'); await p.fill('#import-text', JSON.stringify(data));
  await p.locator('.dialog >> button', { hasText: /^Import$/ }).click(); await p.click('button:has-text("Yes, import")');
  const c = await cards(p);
  // A: Python below(1)+SQL below(1)+Excel missing(0) = 2/5 = 40%.  C: Python below 1 + SQL full 2 + Excel 0 + 0 + 0 = 3/8 = 37.5 -> 38
  eq(c.map(x => [x.title, x.pct, x.pts]), [['A Example', '40%', '2 / 5 pts'], ['C Example', '38%', '3 / 8 pts']]);
  await p.locator('.job', { hasText: 'A Example' }).locator('button:has-text("Show math")').click();
  const txt = await p.textContent('.job:has-text("A Example") .drawer');
  ok(txt.includes('1 / 2') && txt.includes('0 / 1'), 'half / zero points visible: ' + txt);
});
test('Edge: duplicate skills case', 'same skill in different case/spaces never creates a duplicate row', async p => {
  await tab(p, 'profile');
  const n0 = await p.locator('.skill-row').count();
  for (const v of ['PYTHON', ' python', 'Python  ']) { await p.fill('#pf-skill', v); await p.click('button:has-text("Add skill")'); }
  eq(await p.locator('.skill-row').count(), n0);
});
test('Persistence: every change kind', 'profile edit, new student, new listing, language, what-if Save all survive reload; Reset restores seed', async p => {
  await tab(p, 'profile'); await p.fill('#pf-skill', 'Welding'); await p.click('button:has-text("Add skill")');
  await p.fill('#ns-name', 'Pers Test'); await p.fill('#ns-major', 'M'); await p.click('button:has-text("Add student")');
  await tab(p, 'whatif'); await wiApply(p, 'Welding', 'Beginner'); await p.click('button:has-text("Save to profile")');
  await p.click('button[aria-label="Language"]');
  await reload(p);
  const s = await store(p);
  eq([s.students.length, s.lang, s.students[3].skills.length, s.students[0].skills.some(k => k.name === 'Welding')], [4, 'ar', 1, true]);
  await p.click('button:has-text("البيانات")'); await p.click('button:has-text("إعادة إلى")'); await p.click('button:has-text("نعم، أعد")');
  const r = await store(p); eq([r.students.length, r.students[0].skills.length, r.lang], [3, 7, 'ar']);
});
test('Edge: storage blocked', 'app still works and shows the banner when localStorage throws', async p => {
  const ctx = await p.ctx.browser().newContext();
  const q = await ctx.newPage(); q.errs = [];
  q.on('pageerror', e => q.errs.push(e.message));
  await q.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await q.goto(URL);
  eq((await cards(q)).length, 7);
  ok(await q.isVisible('.banner'), 'banner'); eq(q.errs, []);
  await ctx.close();
});
test('Crawler EN+AR', 'click every button and tab in EN and AR, no errors and no dead ends', async p => {
  for (const lang of ['en', 'ar']) {
    if (lang === 'ar') await p.click('button[aria-label="Language"]');
    for (const k of ['matches', 'profile', 'whatif', 'top3', 'employer']) {
      await tab(p, k);
      const n = await p.locator('main button').count();
      for (let i = 0; i < n; i++) {
        const b = p.locator('main button').nth(i);
        if (await b.isVisible() && await b.isEnabled()) await b.click();
        while (await p.locator('.dialog').count()) await p.keyboard.press('Escape');
        await tab(p, k); // re-render may have reset the view; make sure tab still responds
        if ((await p.locator('main button').count()) < n && k !== 'profile' && k !== 'whatif' && k !== 'employer') break;
      }
      ok(await p.locator('main').isVisible());
    }
    // header buttons
    await p.click('header button:has-text("' + (lang === 'en' ? 'Data' : 'البيانات') + '")');
    const nb = await p.locator('.dialog button').count();
    for (let i = 0; i < nb; i++) { await p.locator('.dialog button').nth(i).click().catch(() => {}); while (await p.locator('.dialog').count() > 1) await p.keyboard.press('Escape'); if (!(await p.locator('.dialog').count())) { await p.click('header button:has-text("' + (lang === 'en' ? 'Data' : 'البيانات') + '")'); } }
    while (await p.locator('.dialog').count()) await p.keyboard.press('Escape');
    for (const o of await p.$$eval('header select option', e => e.map(x => x.value))) await selectStudent(p, o);
  }
});
test('Layout', 'no horizontal overflow on any tab at 390px in EN and AR', async p => {
  await p.setViewportSize({ width: 390, height: 800 });
  for (const lang of ['en', 'ar']) {
    if (lang === 'ar') await p.click('button[aria-label="Language"]');
    for (const k of ['matches', 'profile', 'whatif', 'top3', 'employer']) {
      await tab(p, k);
      eq(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, k + ' ' + lang + ' overflow');
    }
  }
});
test('Screenshots', 'screenshots of every tab, EN/AR, 1280 and 390 wide', async p => {
  for (const w of [1280, 390]) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const lang of ['en', 'ar']) {
      await p.evaluate(l => { const s = JSON.parse(localStorage.getItem('skillbridge.v1')); s.lang = l; s.listings.forEach(x => { x.omanisation = x.id === 'l1' || x.id === 'l5'; }); localStorage.setItem('skillbridge.v1', JSON.stringify(s)); }, lang);
      await p.reload();
      for (const k of ['matches', 'profile', 'whatif', 'top3', 'employer']) {
        await tab(p, k);
        if (k === 'whatif') { await p.fill('#wi-skill', 'Communication'); await p.click('.card:has(#wi-skill) .row button'); }
        if (k === 'matches') await p.locator('.job').nth(4).locator('button').nth(1).click();
        await p.screenshot({ path: path.join(SHOTS, `${k}-${lang}-${w}.png`), fullPage: true });
      }
      await tab(p, 'matches'); await p.locator('.job').first().locator('button').first().click();
      await p.screenshot({ path: path.join(SHOTS, `gap-${lang}-${w}.png`) }); await p.keyboard.press('Escape');
      await p.click('header button >> nth=-1'); await p.screenshot({ path: path.join(SHOTS, `data-${lang}-${w}.png`) }); await p.keyboard.press('Escape');
    }
  }
});

async function main() {
  const browser = await chromium.launch();
  let fail = 0;
  const only = process.argv[2];
  for (const t of tests) {
    if (only && !t.name.includes(only) && !t.req.includes(only)) continue;
    const page = await open(browser);
    let status = 'PASS', msg = '';
    try { await t.fn(page); ok(page.errs.length === 0, 'console/page errors: ' + page.errs.join(' | ')); }
    catch (e) { status = 'FAIL'; msg = e.message.split('\n')[0]; fail++; try { await page.screenshot({ path: path.join(SHOTS, 'fail-' + results.length + '.png') }); } catch (x) {} }
    results.push({ req: t.req, name: t.name, status, msg });
    console.log(status + ' [' + t.req + '] ' + t.name + (msg ? '\n     -> ' + msg : ''));
    await page.ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 1));
  console.log(fail ? fail + ' FAILED of ' + results.length : 'ALL ' + results.length + ' PASSED');
  process.exit(fail ? 1 : 0);
}
if (require.main === module) main();
module.exports = { test, ok, eq };
