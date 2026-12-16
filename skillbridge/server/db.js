// SQLite database: schema, seed and reset (Node built-in sqlite, no packages)
const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const data = require('../js/data.js');
const scoring = require('../js/scoring.js');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','employer')), name TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, major TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS student_skills (
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE, skey TEXT NOT NULL, name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('Beginner','Intermediate','Advanced')), PRIMARY KEY (student_id, skey));
CREATE TABLE IF NOT EXISTS employers (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE, company_name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, title_ar TEXT, sector TEXT NOT NULL, location TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Job','Internship')), omanisation INTEGER NOT NULL DEFAULT 0,
  employer_id INTEGER REFERENCES employers(id) ON DELETE SET NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS listing_skills (
  listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE, skey TEXT NOT NULL, name TEXT NOT NULL,
  importance TEXT NOT NULL CHECK (importance IN ('Essential','Desirable')),
  min_level TEXT NOT NULL CHECK (min_level IN ('Beginner','Intermediate','Advanced')), PRIMARY KEY (listing_id, skey));
`;

const DEMO_PASSWORD = 'demo1234';
const DEMO = {
  students: [
    { email: 'aisha@demo.om', seedId: 's1' }, { email: 'khalid@demo.om', seedId: 's2' }, { email: 'maryam@demo.om', seedId: 's3' }
  ],
  employer: { email: 'employer@demo.om', name: 'Gulf Talent Demo Co.' }
};
// Employer-declared Omanisation priority roles in the seed
const OMANISATION_TITLES = ['Logistics Coordinator', 'Junior Accountant', 'Customer Experience Intern'];

// Salted scrypt hash, stored as scrypt$salt$hash (hex)
function hashPasswordSync(password) {
  const salt = crypto.randomBytes(16);
  return 'scrypt$' + salt.toString('hex') + '$' + crypto.scryptSync(password, salt, 64).toString('hex');
}

// Open (create) the database file and make sure the tables exist
function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return db;
}

// Insert one listing with its skills (parameterised queries only)
function insertListing(db, l, employerId) {
  const now = new Date().toISOString();
  const r = db.prepare('INSERT INTO listings (title, title_ar, sector, location, type, omanisation, employer_id, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(l.title, (l.ar && l.ar.title) || null, l.sector, l.location, l.type, l.omanisation ? 1 : 0, employerId, now);
  const id = Number(r.lastInsertRowid);
  const ins = db.prepare('INSERT INTO listing_skills (listing_id, skey, name, importance, min_level) VALUES (?,?,?,?,?)');
  l.skills.forEach(s => ins.run(id, scoring.skillKey(s.name), s.name, s.need, s.minLevel));
  return id;
}

// Insert one student profile (user id may be null for imported demo students)
function insertStudent(db, userId, name, major, skills) {
  const r = db.prepare('INSERT INTO students (user_id, name, major) VALUES (?,?,?)').run(userId, name, major);
  const id = Number(r.lastInsertRowid);
  setStudentSkills(db, id, skills || []);
  return id;
}

// Replace all skills of a student (dedupe by key, keep the higher level)
function setStudentSkills(db, studentId, skills) {
  const best = new Map();
  skills.forEach(s => {
    const k = scoring.skillKey(s.name), old = best.get(k);
    if (!old || scoring.levelRank(s.level) > scoring.levelRank(old.level)) best.set(k, { name: String(s.name).trim().replace(/\s+/g, ' '), level: s.level });
  });
  db.prepare('DELETE FROM student_skills WHERE student_id = ?').run(studentId);
  const ins = db.prepare('INSERT INTO student_skills (student_id, skey, name, level) VALUES (?,?,?,?)');
  best.forEach((v, k) => ins.run(studentId, k, v.name, v.level));
}

// Seed the demo data when the database is empty
function seedIfEmpty(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0 || db.prepare('SELECT COUNT(*) AS n FROM listings').get().n > 0) return false;
  const now = new Date().toISOString(), hash = () => hashPasswordSync(DEMO_PASSWORD);
  const addUser = db.prepare('INSERT INTO users (email, password_hash, role, name, created_at) VALUES (?,?,?,?,?)');
  DEMO.students.forEach(d => {
    const s = data.seedStudents.find(x => x.id === d.seedId);
    const uid = Number(addUser.run(d.email, hash(), 'student', s.name, now).lastInsertRowid);
    insertStudent(db, uid, s.name, s.major, s.skills);
  });
  const euid = Number(addUser.run(DEMO.employer.email, hash(), 'employer', DEMO.employer.name, now).lastInsertRowid);
  const eid = Number(db.prepare('INSERT INTO employers (user_id, company_name) VALUES (?,?)').run(euid, DEMO.employer.name).lastInsertRowid);
  data.seedListings.forEach(l => insertListing(db, Object.assign({}, l, { omanisation: OMANISATION_TITLES.indexOf(l.title) >= 0 }), eid));
  return true;
}

// Delete everything and seed again
function resetAndSeed(db) {
  db.exec('DELETE FROM sessions; DELETE FROM listing_skills; DELETE FROM listings; DELETE FROM student_skills; DELETE FROM students; DELETE FROM employers; DELETE FROM users;');
  return seedIfEmpty(db);
}

module.exports = { open, seedIfEmpty, resetAndSeed, insertListing, insertStudent, setStudentSkills, hashPasswordSync, DEMO, DEMO_PASSWORD, OMANISATION_TITLES };
