// Test harness: one server + database file per test, fresh browser context, error collection
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createServer } = require('../../server.js');

const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-e2e-'));
let counter = 0;

function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

// Start the app server on a random port with its own database file
async function startServer(dbFile) {
  const file = dbFile || path.join(tmp, 'e2e' + (++counter) + '.db');
  const server = createServer({ dbFile: file, demo: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  let stopped = false;
  const stop = () => new Promise(r => { if (stopped) return r(); stopped = true; server.closeAllConnections(); server.close(() => { server.db.close(); r(); }); });
  return { server, base, file, stop };
}

// Open a page in a new context; collects console and page errors
async function openPage(browser, base, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', acceptDownloads: true }, opts || {}));
  const page = await ctx.newPage();
  page.errs = []; page.base = base; page.ctx = ctx;
  // the browser logs every 4xx response as a console error; tests trigger them on purpose, so only 5xx and real script errors count
  page.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) page.errs.push('console: ' + m.text()); });
  page.on('pageerror', e => page.errs.push('pageerror: ' + e.message));
  return page;
}

// Run a list of tests; each gets {p, srv, browser, newPage}
async function run(tests, label) {
  const browser = await chromium.launch();
  const only = process.argv[2];
  const results = []; let fail = 0;
  for (const t of tests) {
    if (only && !t.name.includes(only) && !t.req.includes(only)) continue;
    const srv = await startServer();
    const p = await openPage(browser, srv.base);
    const extra = [];
    const env = { p, srv, browser, newPage: async (o) => { const q = await openPage(browser, srv.base, o); extra.push(q); return q; } };
    let status = 'PASS', msg = '';
    try {
      await t.fn(p, env);
      for (const q of [p].concat(extra)) ok(q.errs.length === 0, 'console/page errors: ' + q.errs.join(' | '));
    } catch (e) {
      status = 'FAIL'; msg = String(e.message).split('\n')[0] + ' @' + ((e.stack||'').match(/app\.spec\.js:\d+/)||[''])[0]; fail++;
      try { await p.screenshot({ path: path.join(SHOTS, 'fail-' + results.length + '.png') }); } catch (x) { /* ignore */ }
    }
    results.push({ req: t.req, name: t.name, status, msg });
    console.log(status + ' [' + t.req + '] ' + t.name + (msg ? '\n     -> ' + msg : ''));
    try { await p.ctx.close(); for (const q of extra) await q.ctx.close(); } catch (e) { /* ignore */ }
    await srv.stop();
  }
  await browser.close();
  return { results, fail };
}

module.exports = { run, startServer, openPage, ok, eq, SHOTS };
