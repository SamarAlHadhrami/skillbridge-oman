# SkillBridge Oman: What-If Lab

Prompt Spark 2026, Challenge B. Students and employers sign in; students see exact weighted matches to jobs and internships in Oman, skill gaps, the Top 3 skills to learn (with free courses) and a "what if I learn X" preview. Employers add listings that are scored for every student at once.
Vision 2040: SkillBridge Oman links education to labour-market needs with transparent scoring, so Omani youth know exactly what to learn for real jobs.

## Run (one command)
Needs Node.js 22.5 or newer (tested on 24). No packages to install.
```
cd skillbridge
node server.js          # then open http://127.0.0.1:3000
```
On Windows you can double-click `skillbridge/start.bat`. The database `data/skillbridge.db` is created and filled with demo data on first start. Reset it with `node server.js --reset`. Set `PORT` to use another port.

## Demo logins (password `demo1234` for all)
| Role | Email |
|---|---|
| Student | aisha@demo.om, khalid@demo.om, maryam@demo.om |
| Employer | employer@demo.om |

The login page also has one-click "Demo student" and "Demo employer" buttons. Signed-in students see a "Switch student" list (labelled Demo mode, no password) to view the other students; other students' profiles are view-only.

## Files (skillbridge/)
- `server.js`, `server/db.js`, `server/api.js`: static server, SQLite database, JSON API (register, login, logout, me, students, profile, listings). Parameterised SQL only; passwords hashed with salted scrypt; session cookie is HttpOnly and SameSite=Lax; roles checked on the server.
- `index.html`, `css/tokens.css`, `css/style.css`: page, design tokens, styles (logical properties for RTL).
- `js/scoring.js`: ALL the match math (pure functions). Unchanged logic since Phase 1.
- `js/data.js`, `js/courses.js`, `js/store.js`, `js/i18n.js`: seed data, verified courses, helpers, English/Arabic text.
- `js/api.js`, `js/icons.js`, `js/ui.js`, `js/pages.js`, `js/app.js`: client calls, inline SVG, screens, public pages, router and state. Text only, never innerHTML.
- `tests/`: Node tests; `tests/e2e/`: browser tests (the only place with dependencies).

## Scoring formula
- Levels: Beginner 1, Intermediate 2, Advanced 3. Weights: Essential 2 pts, Desirable 1 pt.
- Skill at or above the required level = full weight; below but present = half; missing = 0.
- Match % = earned / total x 100, rounded to the nearest whole number, .5 rounds up (integer half-points avoid the float bug `23/40*100 = 57.49999999999999`).
- Sort: % desc, earned points desc, English title A-Z.
- Top 3: gain summed over ALL listings, then number of listings, then name A-Z.
- The Omanisation tag is a label and a filter only; it never changes a percentage, the order or the Top 3.

## Tests
```
cd skillbridge
node tests/scoring.test.js
node tests/store.test.js
node tests/i18n.test.js
node tests/courses.test.js
node tests/reference.test.js     # 2000 random cases against a separate exact implementation
node --test tests/api.test.js    # server and database tests
cd tests/e2e && npm install && npx playwright install chromium && node app.spec.js
```
Each prints PASS/FAIL and exits non-zero on failure. Browser screenshots go to `tests/e2e/shots/`; results to `tests/e2e/results.json`.

## Making a zip to hand in
Zip the project folder but leave out `skillbridge/tests/e2e/node_modules`, `skillbridge/tests/e2e/shots`, `skillbridge/data` and `.git`. Everything else is small and needs no install.
