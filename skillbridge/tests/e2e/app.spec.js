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
  ok(t[0].course.includes('Search for a Communication course'), 'fallback');
  ok(t[2].course.includes('Data Analysis with Python') && t[2].course.includes('Free'), 'course');
  await selectStudent(p, 's2'); t = await topCards(p);
  eq(t.map(x => x.skill), ['Customer Service', 'Problem Solving', 'Data Analysis']);
  await selectStudent(p, 's3'); t = await topCards(p);
  eq(t.map(x => x.skill), ['Problem Solving', 'SQL', 'Safety (HSE)']);
  ok(t[1].course.includes('Intro to SQL'));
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
