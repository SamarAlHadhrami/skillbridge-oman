// JSON API: auth, students, listings, import, reset. All SQL is parameterised; roles are checked on the server.
const crypto = require('crypto');
const util = require('util');
const db_ = require('./db.js');
const scoring = require('../js/scoring.js');

const scrypt = util.promisify(crypto.scrypt);
const COOKIE = 'sb_session';
const MAX_CV_BYTES = 2 * 1024 * 1024;
const SESSION_DAYS = 7;
const EMAIL_RE = /^[^\s@<>"'`;,]+@[^\s@<>"'`;,]+\.[^\s@<>"'`;,]{2,}$/;

class ApiError extends Error {
  constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra; }
}

// Hash a password with a random salt (scrypt)
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return 'scrypt$' + salt.toString('hex') + '$' + (await scrypt(password, salt, 64)).toString('hex');
}

// Constant-time password check
async function verifyPassword(password, stored) {
  const parts = String(stored).split('$');
  if (parts[0] !== 'scrypt' || parts.length !== 3) return false;
  const want = Buffer.from(parts[2], 'hex'), got = await scrypt(password, Buffer.from(parts[1], 'hex'), 64);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const clean = v => String(v == null ? '' : v).trim().replace(/\s+/g, ' ');

function createApi(db, opts) {
  const demo = !!(opts && opts.demo);
  const attempts = new Map(); // login rate limit: key -> [timestamps]

  // Build the session cookie header value
  function cookie(token, maxAge) {
    return COOKIE + '=' + token + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAge;
  }

  // Start a session for a user; returns the Set-Cookie value
  function startSession(userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)').run(sha256(token), userId, Date.now() + SESSION_DAYS * 864e5);
    return cookie(token, SESSION_DAYS * 86400);
  }

  // Read the cookie token from the request
  function tokenOf(req) {
    const m = /(?:^|;\s*)sb_session=([A-Za-z0-9_-]+)/.exec(req.headers.cookie || '');
    return m ? m[1] : null;
  }

  // Logged-in user (or null) with role ids attached
  function currentUser(req) {
    const t = tokenOf(req);
    if (!t) return null;
    const u = db.prepare('SELECT u.id, u.email, u.role, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').get(sha256(t), Date.now());
    if (!u) return null;
    const out = { id: u.id, email: u.email, role: u.role, name: u.name };
    if (u.role === 'student') out.studentId = (db.prepare('SELECT id FROM students WHERE user_id = ?').get(u.id) || {}).id;
    else { const e = db.prepare('SELECT id, company_name FROM employers WHERE user_id = ?').get(u.id) || {}; out.employerId = e.id; out.company = e.company_name; }
    return out;
  }

  const need = user => { if (!user) throw new ApiError(401, 'unauthorized'); return user; };
  const needRole = (user, role) => { need(user); if (user.role !== role) throw new ApiError(403, 'forbidden'); return user; };

  // Public shape of the logged-in user
  function userOut(u) {
    const o = { id: String(u.id), email: u.email, role: u.role, name: u.name };
    if (u.role === 'student') o.studentId = String(u.studentId); else { o.employerId = String(u.employerId); o.company = u.company; }
    return o;
  }

  // All students with skills
  function studentsOut(onlyId) {
    const rows = onlyId ? db.prepare('SELECT * FROM students WHERE id = ?').all(onlyId) : db.prepare('SELECT * FROM students ORDER BY id').all();
    const skills = db.prepare('SELECT student_id, name, level FROM student_skills ORDER BY rowid').all();
    return rows.map(s => ({ id: String(s.id), name: s.name, major: s.major, hasLogin: s.user_id != null,
      skills: skills.filter(k => k.student_id === s.id).map(k => ({ name: k.name, level: k.level })) }));
  }

  // All listings with skills and company
  function listingsOut(onlyId, includeClosed) {
    const rows = onlyId
      ? db.prepare('SELECT l.*, e.company_name FROM listings l LEFT JOIN employers e ON e.id = l.employer_id WHERE l.id = ?').all(onlyId)
      : db.prepare("SELECT l.*, e.company_name FROM listings l LEFT JOIN employers e ON e.id = l.employer_id WHERE l.status = 'open' OR ? ORDER BY l.id").all(includeClosed ? 1 : 0);
    const skills = db.prepare('SELECT listing_id, name, importance, min_level FROM listing_skills ORDER BY rowid').all();
    return rows.map(l => {
      const o = { id: String(l.id), title: l.title, sector: l.sector, location: l.location, type: l.type, omanisation: l.omanisation === 1, status: l.status,
        employerId: l.employer_id == null ? null : String(l.employer_id), company: l.company_name || null, createdAt: l.created_at,
        skills: skills.filter(k => k.listing_id === l.id).map(k => ({ name: k.name, need: k.importance, minLevel: k.min_level })) };
      if (l.title_ar) o.ar = { title: l.title_ar };
      return o;
    });
  }


  // A job that belongs to this employer, or 404 (other employers' jobs look like they do not exist)
  function ownJob(u, id) {
    const job = db.prepare('SELECT id, status FROM listings WHERE id = ? AND employer_id = ?').get(Number(id), u.employerId);
    if (!job) throw new ApiError(404, 'not_found');
    return job;
  }
  function ownApplication(u, id) {
    const a = db.prepare('SELECT a.id, a.job_id, a.status, l.status AS job_status FROM applications a JOIN listings l ON l.id = a.job_id WHERE a.id = ? AND l.employer_id = ?').get(Number(id), u.employerId);
    if (!a) throw new ApiError(404, 'not_found');
    return a;
  }
  function applicantsOf(jobId) {
    return db.prepare('SELECT id, student_id, status, created_at FROM applications WHERE job_id = ? ORDER BY id').all(jobId).map(a => ({
      applicationId: String(a.id), status: a.status, createdAt: a.created_at, student: studentsOut(a.student_id)[0] }));
  }

  const handlers = {
    // POST /api/register
    async register(req, body) {
      const role = body.role, email = clean(body.email).toLowerCase(), password = String(body.password == null ? '' : body.password);
      const errors = [];
      if (role !== 'student' && role !== 'employer') errors.push({ code: 'role_invalid' });
      if (!EMAIL_RE.test(email) || email.length > 120) errors.push({ code: 'email_invalid' });
      if (password.length < 8) errors.push({ code: 'password_short' });
      if (password.length > 200) errors.push({ code: 'text_too_long' });
      const name = clean(body.name);
      if (!name) errors.push({ code: role === 'employer' ? 'company_required' : 'name_required' });
      let major = '';
      if (role === 'student') { major = clean(body.major); if (!major) errors.push({ code: 'major_required' }); }
      if (name.length > 60 || major.length > 60) errors.push({ code: 'text_too_long' });
      if (errors.length) throw new ApiError(400, 'validation', { errors });
      if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new ApiError(409, 'email_taken');
      const hash = await hashPassword(password);
      const uid = Number(db.prepare('INSERT INTO users (email, password_hash, role, name, created_at) VALUES (?,?,?,?,?)').run(email, hash, role, name, new Date().toISOString()).lastInsertRowid);
      if (role === 'student') db_.insertStudent(db, uid, name, major, []);
      else db.prepare('INSERT INTO employers (user_id, company_name) VALUES (?,?)').run(uid, name);
      return { status: 201, setCookie: startSession(uid), body: { user: userOut(currentUserById(uid)) } };
    },

    // POST /api/login
    async login(req, body) {
      const email = clean(body.email).toLowerCase(), password = String(body.password == null ? '' : body.password);
      const key = email + '|' + (req.socket.remoteAddress || ''), now = Date.now();
      const recent = (attempts.get(key) || []).filter(t => now - t < 10 * 60 * 1000);
      if (recent.length >= 10) throw new ApiError(429, 'too_many_attempts');
      const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      // always run one hash so a wrong email and a wrong password take the same time
      const ok = await verifyPassword(password, u ? u.password_hash : 'scrypt$00$00');
      if (!u || !ok) { recent.push(now); attempts.set(key, recent); throw new ApiError(401, 'bad_credentials'); }
      attempts.delete(key);
      return { setCookie: startSession(u.id), body: { user: userOut(currentUserById(u.id)) } };
    },

    // POST /api/logout
    async logout(req) {
      const t = tokenOf(req);
      if (t) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(t));
      return { setCookie: cookie('', 0), body: { ok: true } };
    },

    // GET /api/me
    async me(req) { const u = currentUser(req); return { body: { user: u ? userOut(u) : null, demo } }; },

    // GET /api/students
    async students(req) { need(currentUser(req)); return { body: { students: studentsOut() } }; },

    // GET /api/students/:id
    async student(req, body, p) {
      need(currentUser(req));
      const s = studentsOut(Number(p.id))[0];
      if (!s) throw new ApiError(404, 'not_found');
      return { body: { student: s } };
    },

    // PUT /api/students/:id  (own profile only)
    async updateStudent(req, body, p) {
      const u = needRole(currentUser(req), 'student');
      if (String(u.studentId) !== String(p.id)) throw new ApiError(403, 'forbidden');
      const skills = Array.isArray(body.skills) ? body.skills : null;
      const v = scoring.validateStudent({ name: body.name, major: body.major, skills: skills || [] });
      const errors = v.errors.slice();
      if (!skills) errors.push({ code: 'shape_invalid' });
      else {
        if (skills.length > 60) errors.push({ code: 'too_many_skills' });
        skills.forEach((s, i) => { if (!s || scoring.LEVELS.indexOf(s.level) < 0) errors.push({ code: 'enum_invalid', row: i }); });
      }
      if (errors.length) throw new ApiError(400, 'validation', { errors });
      db.prepare('UPDATE students SET name = ?, major = ? WHERE id = ?').run(clean(body.name), clean(body.major), Number(p.id));
      db_.setStudentSkills(db, Number(p.id), skills);
      return { body: { student: studentsOut(Number(p.id))[0] } };
    },

    // GET /api/listings
    async listings(req) { need(currentUser(req)); return { body: { listings: listingsOut() } }; },

    // POST /api/listings  (employers only)
    async createListing(req, body) {
      const u = needRole(currentUser(req), 'employer');
      const input = { title: body.title, sector: body.sector, location: body.location, type: body.type, skills: Array.isArray(body.skills) ? body.skills : [] };
      const v = scoring.validateListing(input);
      if (!v.ok) throw new ApiError(400, 'validation', { errors: v.errors });
      if (body.omanisation !== undefined && typeof body.omanisation !== 'boolean') throw new ApiError(400, 'validation', { errors: [{ code: 'enum_invalid' }] });
      const l = { title: clean(body.title), sector: clean(body.sector), location: clean(body.location), type: body.type, omanisation: body.omanisation === true,
        skills: input.skills.map(s => ({ name: clean(s.name), need: s.need, minLevel: s.minLevel })) };
      const id = db_.insertListing(db, l, u.employerId);
      return { status: 201, body: { listing: listingsOut(id)[0] } };
    },

    // POST /api/import  (adds students without a login and listings without an employer)
    // Pull plain text out of an uploaded CV. In memory only: nothing is written to disk or stored.
    async cvExtract(req, body) {
      needRole(currentUser(req), 'student');
      const name = typeof body.filename === 'string' ? body.filename : '';
      const ext = (/\.([A-Za-z0-9]{1,5})$/.exec(name) || [])[1];
      const kind = ext && ext.toLowerCase();
      if (kind !== 'pdf' && kind !== 'docx' && kind !== 'txt') throw new ApiError(415, 'unsupported_type');
      if (typeof body.data !== 'string' || !body.data || !/^[A-Za-z0-9+/=\s]+$/.test(body.data)) throw new ApiError(400, 'file_invalid');
      const buf = Buffer.from(body.data, 'base64');
      if (buf.length > MAX_CV_BYTES) throw new ApiError(413, 'too_large');
      if (!buf.length) throw new ApiError(400, 'file_invalid');
      let text;
      const work = (async () => {
        if (kind === 'pdf') {
          if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ApiError(400, 'file_invalid');
          const { PDFParse } = require('pdf-parse');
          const parser = new PDFParse({ data: new Uint8Array(buf) });
          try { return (await parser.getText()).text.replace(/^-- \d+ of \d+ --$/gm, ''); } finally { await parser.destroy().catch(() => {}); }
        }
        if (kind === 'docx') {
          if (buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 3 || buf[3] !== 4) throw new ApiError(400, 'file_invalid');
          return (await require('mammoth').extractRawText({ buffer: buf })).value;
        }
        if (buf.includes(0)) throw new ApiError(400, 'file_invalid');
        return buf.toString('utf8');
      })();
      work.catch(() => {});
      try {
        text = await Promise.race([work, new Promise((_, rej) => setTimeout(() => rej(new ApiError(504, 'timeout')), 15000).unref())]);
      } catch (e) { if (e instanceof ApiError) throw e; throw new ApiError(400, 'file_invalid'); }
      text = String(text || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 100000);
      if (!text) throw new ApiError(422, 'no_text');
      return { body: { text } };
    },

    async importData(req, body) {
      need(currentUser(req));
      const v = scoring.validateImport(body);
      if (!v.ok) throw new ApiError(400, 'validation', { errors: v.errors });
      if (body.students.length > 50 || body.listings.length > 200) throw new ApiError(400, 'validation', { errors: [{ code: 'too_many_skills' }] });
      db.exec('BEGIN');
      try {
        body.students.forEach(s => db_.insertStudent(db, null, clean(s.name), clean(s.major), (s.skills || []).map(k => ({ name: k.name, level: k.level }))));
        body.listings.forEach(l => db_.insertListing(db, { title: clean(l.title), ar: l.ar && typeof l.ar.title === 'string' ? { title: l.ar.title.slice(0, 120) } : null, sector: clean(l.sector), location: clean(l.location),
          type: l.type, omanisation: l.omanisation === true, skills: l.skills.map(k => ({ name: clean(k.name), need: k.need, minLevel: k.minLevel })) }, null));
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      return { status: 201, body: { students: body.students.length, listings: body.listings.length } };
    },

    // ---- hiring flow ----
    // POST /api/listings/:id/apply  (students only, once per listing, open listings only)
    async apply(req, body, p) {
      const u = needRole(currentUser(req), 'student');
      const job = db.prepare('SELECT id, status FROM listings WHERE id = ?').get(Number(p.id));
      if (!job || job.status !== 'open') throw new ApiError(404, 'not_found');
      if (db.prepare('SELECT 1 FROM applications WHERE job_id = ? AND student_id = ?').get(job.id, u.studentId)) throw new ApiError(409, 'already_applied');
      db.prepare('INSERT INTO applications (job_id, student_id, status, created_at) VALUES (?,?,?,?)').run(job.id, u.studentId, 'applied', new Date().toISOString());
      return { status: 201, body: { application: { jobId: String(job.id), status: 'applied' } } };
    },

    // GET /api/applications  (the signed-in student's own applications, with a short job summary)
    async myApplications(req) {
      const u = needRole(currentUser(req), 'student');
      const rows = db.prepare('SELECT a.id, a.job_id, a.status, a.created_at, l.title, l.title_ar, l.sector, l.location, l.type, l.status AS job_status, e.company_name FROM applications a JOIN listings l ON l.id = a.job_id LEFT JOIN employers e ON e.id = l.employer_id WHERE a.student_id = ? ORDER BY a.id DESC').all(u.studentId);
      return { body: { applications: rows.map(a => ({ id: String(a.id), jobId: String(a.job_id), status: a.status, createdAt: a.created_at,
        job: { title: a.title, ar: a.title_ar ? { title: a.title_ar } : undefined, sector: a.sector, location: a.location, type: a.type, company: a.company_name || null, status: a.job_status } })) } };
    },

    // POST /api/applications/:id/withdraw  (own application, still applied or shortlisted, job still open)
    async withdraw(req, body, p) {
      const u = needRole(currentUser(req), 'student');
      const a = db.prepare('SELECT a.id, a.status, l.status AS job_status FROM applications a JOIN listings l ON l.id = a.job_id WHERE a.id = ? AND a.student_id = ?').get(Number(p.id), u.studentId);
      if (!a) throw new ApiError(404, 'not_found');
      if (a.job_status !== 'open' || (a.status !== 'applied' && a.status !== 'shortlisted')) throw new ApiError(409, 'bad_status');
      db.prepare('DELETE FROM applications WHERE id = ?').run(a.id);
      return { body: { ok: true } };
    },

    // GET /api/employer/jobs  (own jobs, open and closed, with applicant counts and the accepted student)
    async employerJobs(req) {
      const u = needRole(currentUser(req), 'employer');
      const ids = db.prepare('SELECT id FROM listings WHERE employer_id = ? ORDER BY id DESC').all(u.employerId).map(r => r.id);
      const all = ids.length ? listingsOut(null, true) : [];
      const counts = db.prepare('SELECT job_id, COUNT(*) AS n FROM applications GROUP BY job_id').all();
      const accepted = db.prepare("SELECT a.job_id, s.id AS sid, s.name FROM applications a JOIN students s ON s.id = a.student_id WHERE a.status = 'accepted'").all();
      const jobs = ids.map(id => {
        const l = all.find(x => x.id === String(id)), acc = accepted.find(a => a.job_id === id);
        return { listing: l, applicants: (counts.find(c => c.job_id === id) || { n: 0 }).n, accepted: acc ? { studentId: String(acc.sid), name: acc.name } : null };
      });
      return { body: { jobs } };
    },

    // GET /api/employer/jobs/:id/applicants  (applicants of one own job, with their skills so the browser can score them)
    async employerApplicants(req, body, p) {
      const u = needRole(currentUser(req), 'employer');
      const job = ownJob(u, p.id);
      return { body: { listing: listingsOut(job.id, true)[0], applicants: applicantsOf(job.id) } };
    },

    // GET /api/employer/shortlisted  (shortlisted applicants of own open jobs, grouped by job)
    async employerShortlisted(req) {
      const u = needRole(currentUser(req), 'employer');
      const ids = db.prepare("SELECT DISTINCT l.id FROM listings l JOIN applications a ON a.job_id = l.id WHERE l.employer_id = ? AND l.status = 'open' AND a.status = 'shortlisted' ORDER BY l.id DESC").all(u.employerId).map(r => r.id);
      return { body: { groups: ids.map(id => ({ listing: listingsOut(id, true)[0], applicants: applicantsOf(id).filter(a => a.status === 'shortlisted') })) } };
    },

    // POST /api/employer/applications/:id/shortlist
    async shortlist(req, body, p) {
      const u = needRole(currentUser(req), 'employer');
      const a = ownApplication(u, p.id);
      if (a.job_status !== 'open') throw new ApiError(409, 'job_closed');
      if (a.status !== 'applied') throw new ApiError(409, 'bad_status');
      db.prepare("UPDATE applications SET status = 'shortlisted' WHERE id = ?").run(a.id);
      return { body: { application: { id: String(a.id), status: 'shortlisted' } } };
    },

    // POST /api/employer/applications/:id/accept  (accepts one shortlisted candidate, rejects the rest of that job, closes the job; no reopening)
    async accept(req, body, p) {
      const u = needRole(currentUser(req), 'employer');
      const a = ownApplication(u, p.id);
      if (a.job_status !== 'open') throw new ApiError(409, 'job_closed');
      if (a.status !== 'shortlisted') throw new ApiError(409, 'bad_status');
      db.exec('BEGIN');
      try {
        db.prepare("UPDATE applications SET status = 'accepted' WHERE id = ?").run(a.id);
        db.prepare("UPDATE applications SET status = 'rejected' WHERE job_id = ? AND id <> ?").run(a.job_id, a.id);
        db.prepare("UPDATE listings SET status = 'closed' WHERE id = ?").run(a.job_id);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      return { body: { application: { id: String(a.id), status: 'accepted' }, jobStatus: 'closed' } };
    },

    // POST /api/reset  (demo mode only): back to the seed data
    async reset(req) {
      need(currentUser(req));
      if (!demo) throw new ApiError(403, 'forbidden');
      db_.resetAndSeed(db);
      return { setCookie: cookie('', 0), body: { ok: true } };
    }
  };

  // User row by id, shaped like currentUser()
  function currentUserById(uid) {
    const u = db.prepare('SELECT id, email, role, name FROM users WHERE id = ?').get(uid);
    if (u.role === 'student') u.studentId = (db.prepare('SELECT id FROM students WHERE user_id = ?').get(uid) || {}).id;
    else { const e = db.prepare('SELECT id, company_name FROM employers WHERE user_id = ?').get(uid) || {}; u.employerId = e.id; u.company = e.company_name; }
    return u;
  }

  const routes = [
    ['POST', /^\/api\/register$/, 'register'], ['POST', /^\/api\/login$/, 'login'], ['POST', /^\/api\/logout$/, 'logout'],
    ['GET', /^\/api\/me$/, 'me'], ['GET', /^\/api\/students$/, 'students'], ['GET', /^\/api\/students\/(\d+)$/, 'student', ['id']],
    ['PUT', /^\/api\/students\/(\d+)$/, 'updateStudent', ['id']], ['GET', /^\/api\/listings$/, 'listings'], ['POST', /^\/api\/listings$/, 'createListing'],
    ['POST', /^\/api\/listings\/(\d+)\/apply$/, 'apply', ['id']], ['GET', /^\/api\/applications$/, 'myApplications'], ['POST', /^\/api\/applications\/(\d+)\/withdraw$/, 'withdraw', ['id']],
    ['GET', /^\/api\/employer\/jobs$/, 'employerJobs'], ['GET', /^\/api\/employer\/jobs\/(\d+)\/applicants$/, 'employerApplicants', ['id']], ['GET', /^\/api\/employer\/shortlisted$/, 'employerShortlisted'],
    ['POST', /^\/api\/employer\/applications\/(\d+)\/shortlist$/, 'shortlist', ['id']], ['POST', /^\/api\/employer\/applications\/(\d+)\/accept$/, 'accept', ['id']],
    ['POST', /^\/api\/import$/, 'importData'], ['POST', /^\/api\/cv\/extract$/, 'cvExtract'], ['POST', /^\/api\/reset$/, 'reset']
  ];

  // Find the handler for a request: {fn, params} or null
  function match(method, pathname) {
    for (const [m, re, name, keys] of routes) {
      const r = re.exec(pathname);
      if (r && m === method) { const params = {}; (keys || []).forEach((k, i) => { params[k] = r[i + 1]; }); return { fn: handlers[name], params }; }
    }
    return null;
  }

  // Does any route exist for this path (any method)?
  const pathKnown = pathname => routes.some(([, re]) => re.test(pathname));

  return { match, pathKnown, ApiError };
}

module.exports = { createApi, ApiError };
