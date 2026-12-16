# SkillBridge Oman: What-If Lab

Prompt Spark 2026, Challenge B. Matches students to jobs and internships in Oman with exact weighted scoring, shows skill gaps, suggests the Top 3 skills to learn, and previews "what if I learn X" before saving.
Vision 2040: SkillBridge Oman links education to labour-market needs with transparent scoring, so Omani youth know exactly what to learn for real jobs.

## Run
Open `skillbridge/index.html` by double-clicking it (works offline, no server, no build, no network calls). Data is saved in the browser (localStorage key `skillbridge.v1`). Use Data -> Reset to return to the starting data.

## Files (skillbridge/)
- `index.html`, `css/style.css`: page and styles (design tokens, logical CSS properties for RTL).
- `js/data.js`: seed students and listings, skills catalogue, courses, Arabic label maps.
- `js/courses.js`: verified course list with links, matched to skills by skill key.
- `js/scoring.js`: ALL the math (pure functions): scoring, ranking, Top 3, What-If, validation, filter.
- `js/store.js`: localStorage load/save/reset, profile and listing changes, JSON import/export.
- `js/i18n.js`: English and Arabic dictionaries, `t()`, `setLang()`, label lookup.
- `js/ui.js`: DOM helpers (text only, never innerHTML), dialogs, toasts, all screens.
- `js/app.js`: state, actions, header, tabs, boot.
- `tests/`: Node tests; `tests/e2e/`: browser tests (the only place with dependencies).

## Course suggestions and Omanisation tag
- Top 3 shows up to 2 matching courses per skill (free first) as links that open in a new tab. Skills without a match keep the built-in suggestion or a search hint.
- Employers can mark a listing as an Omanisation priority role. It shows a badge and enables the "Omanisation roles only" filter. It is a label only: it never changes any percentage, the order, or the Top 3.

## Scoring formula
- Levels: Beginner 1, Intermediate 2, Advanced 3. Weights: Essential 2 pts, Desirable 1 pt.
- Skill at or above the required level = full weight; below but present = half; missing = 0.
- Match % = earned / total x 100, rounded to the nearest whole number, .5 rounds up.
- Integer half-points (Essential 4, Desirable 2) avoid the float bug: `23/40*100 = 57.49999999999999`, so `Math.round` gives 57 but the correct answer is 58.
  `pct = Math.floor((200*earnedHp + totalHp) / (2*totalHp))`; total 0 gives 0%.
- Sort: % desc, earned points desc, English title A-Z.
- Top 3: for each skill, gain = sum over ALL listings of (full points - current points); rank by gain, then number of listings, then name A-Z.
- Skill names match after trim, collapse spaces, lowercase.

## Tests
```
cd skillbridge
node tests/scoring.test.js
node tests/store.test.js
node tests/i18n.test.js
node tests/courses.test.js
node tests/reference.test.js     # 2000 random cases against a separate exact implementation
cd tests/e2e && npm install && npx playwright install chromium && node app.spec.js
```
Each prints PASS/FAIL per case and exits with code 1 on any failure. Browser screenshots go to `tests/e2e/shots/`.
