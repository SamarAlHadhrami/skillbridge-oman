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
