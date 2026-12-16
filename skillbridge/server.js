// SkillBridge Oman server: static files + JSON API + SQLite. Start: node server.js   (reset data: node server.js --reset)
const http = require('http');
const fs = require('fs');
const path = require('path');
const dbm = require('./server/db.js');
const { createApi } = require('./server/api.js');

const ROOT = __dirname;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8' };
const STATIC_DIRS = ['js', 'css', 'assets'];
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};

// Create the HTTP server around an open database
function createServer(opts) {
  opts = opts || {};
  const db = opts.db || dbm.open(opts.dbFile || path.join(ROOT, 'data', 'skillbridge.db'));
  dbm.seedIfEmpty(db);
  const api = createApi(db, { demo: opts.demo !== false });

  function send(res, status, obj, extra) {
    const body = JSON.stringify(obj);
    res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, HEADERS, extra || {}));
    res.end(body);
  }

  // Read and parse a JSON body (max 200 KB; the CV upload route allows a 2 MB file sent as base64)
  function readJson(req, limit) {
    limit = limit || 200 * 1024;
    return new Promise((resolve, reject) => {
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > limit) { if (!chunks.over) { chunks.over = true; chunks.length = 0; reject(new api.ApiError(413, 'too_large')); } } else if (!chunks.over) chunks.push(c); });
      req.on('end', () => {
        if (!chunks.length) return resolve({});
        try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(v && typeof v === 'object' && !Array.isArray(v) ? v : {}); }
        catch (e) { reject(new api.ApiError(400, 'json_invalid')); }
      });
      req.on('error', reject);
    });
  }

  // Serve a static file from index.html or the allowed folders only
  function serveStatic(req, res, pathname) {
    let rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
    const top = rel.split('/')[0];
    if (rel !== 'index.html' && STATIC_DIRS.indexOf(top) < 0) rel = null;
    const file = rel && path.resolve(ROOT, rel);
    if (!file || !file.startsWith(ROOT + path.sep) || rel.split('/').some(p => p.startsWith('.'))) { res.writeHead(404, HEADERS); return res.end('Not found'); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, HEADERS); return res.end('Not found'); }
      res.writeHead(200, Object.assign({ 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }, HEADERS));
      res.end(buf);
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, HEADERS); return res.end(); }
        return serveStatic(req, res, url.pathname);
      }
      const m = api.match(req.method, url.pathname);
      if (!m) return send(res, api.pathKnown(url.pathname) ? 405 : 404, { error: { code: api.pathKnown(url.pathname) ? 'method_not_allowed' : 'not_found' } });
      let body = {};
      if (req.method !== 'GET') {
        // JSON only + same-origin check: blocks cross-site form posts (CSRF)
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== req.headers.host) throw new api.ApiError(403, 'forbidden');
        if (!/^application\/json/i.test(req.headers['content-type'] || '') && req.headers['content-length'] !== '0' && req.headers['content-length'] !== undefined) throw new api.ApiError(415, 'json_required');
        body = await readJson(req, url.pathname === '/api/cv/extract' ? 3 * 1024 * 1024 : 0);
      }
      const out = await m.fn(req, body, m.params);
      send(res, out.status || 200, out.body, out.setCookie ? { 'Set-Cookie': out.setCookie } : null);
    } catch (e) {
      if (e instanceof api.ApiError) send(res, e.status, { error: Object.assign({ code: e.code }, e.extra || {}) });
      else { console.error(e); send(res, 500, { error: { code: 'server_error' } }); }
    }
  });
  server.db = db;
  return server;
}

module.exports = { createServer };

if (require.main === module) {
  const file = process.env.SB_DB || path.join(ROOT, 'data', 'skillbridge.db');
  if (process.argv.includes('--reset')) {
    const db = dbm.open(file); dbm.resetAndSeed(db); db.close();
    console.log('Database reset and seeded: ' + file);
    process.exit(0);
  }
  const port = Number(process.env.PORT) || 3000, host = process.env.HOST || '127.0.0.1';
  const server = createServer({ dbFile: file, demo: process.env.SB_DEMO !== '0' });
  server.listen(port, host, () => console.log('SkillBridge Oman running at http://' + (host === '127.0.0.1' ? 'localhost' : host) + ':' + port + '  (Ctrl+C to stop)'));
}
