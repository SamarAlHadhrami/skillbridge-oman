# PROGRESS

**Current phase:** ALL PHASES (1-8) DONE. Next step: none.

## Done
- Phase 1: skeleton, data.js (seed, catalogue, courses, labels), scoring.js (integer half-point math), scoring tests.
- Phase 2: store.js (load/save/reset/blocked storage), i18n.js (t, setLang, label maps), ui.js helpers (el, toast, dialog), app.js boot, header, tabs, Matches cards.
- Phase 3: Profile tab, Employer form (draft survives re-render), Gap report dialog, Show math drawer. Profile logic (upsertSkill, removeSkill, updateStudent, addStudent, addListing) is in store.js with tests.
- Phase 4: Top 3 tab with course cards and fallback text.
- Phase 5: keyword/sector/type filters (Matches only), full EN/AR dictionaries, RTL, Arabic-label search.
- Phase 6: What-If Lab (draft changes, before/after %, rank arrows, Save/Clear) and 70% counter.
- Phase 7: JSON export/import (validated, confirm), Vision 2040 badge.
- Phase 8: independent reference test, judge simulation, edge cases, click-everything crawler, screenshots reviewed (EN/AR, 1280/390), bidi fixes for numbers in Arabic, README, notes.

## Test results (all green)
- `node tests/scoring.test.js` 26 PASS, `store.test.js` 19 PASS, `i18n.test.js` 4 PASS.
- `node tests/reference.test.js`: 12000 scores + 2000 sort orders + 2000 Top 3 vs a separate exact implementation, 0 mismatches (412 exact .5 cases).
- `cd tests/e2e && npm install && npx playwright install chromium && node app.spec.js`: 41 PASS, zero console/page errors.

## Requirement table (item -> e2e test -> result)
| Item | Test | Result |
|---|---|---|
| M2,M3,Challenge: seed, sorted list | seed loads, Aisha active, 7 listings sorted high to low | PASS |
| Challenge: student switching | switching students changes the list to golden numbers | PASS |
| M1: profile skills | add skill, duplicate updates level, change level, remove, persists | PASS |
| M1: edit name/major | name and major edits save and persist; empty name rejected | PASS |
| M1,Edge: new student 0 skills | new student with no skills: all 0%, no NaN, persists | PASS |
| M1: new student validation | empty student name/major shows errors, nothing added | PASS |
| M6: employer validation | empty, no Essential, duplicate, blank row all show errors and save nothing | PASS |
| M6,M7: employer success | valid listing with custom mixed-case skills is scored at once, highlighted, persists | PASS |
| M4: gap report | gap report shows Met / Below with current vs required / Missing | PASS |
| M8: math drawer | math total equals card %, (.5 rounds up) only for exact .5 | PASS |
| Edge: XSS and long text | script tags in names/titles are text; long text does not overflow | PASS |
| M5,M9: Top 3 golden | Top 3 for s1, s2, s3 equals golden, with course cards | PASS |
| M5: Top 3 reacts to profile | adding a skill in Profile changes Top 3 | PASS |
| M5,Edge: Top 3 empty state and 0 skills | full-skill student sees empty message; 0-skill student sees 3 cards | PASS |
| M9: filters and search | keyword, sector, type filters, combine, Clear, empty state, summary counts | PASS |
| M5,M9: Top 3 ignores filters | Top 3 identical before/after applying a filter | PASS |
| M9: AR/EN + RTL | AR toggle flips dir/lang, labels, titles; survives reload; EN returns | PASS |
| M9,Edge: Arabic search | Arabic keywords find listings by skill, sector, location, title | PASS |
| M9: AR on every tab | every tab renders in AR with Arabic labels, math/gap/top3 translated | PASS |
| M9,Edge: AR toast + Arabic input | Arabic student/listing input shown as typed; toast in Arabic | PASS |
| M10: What-If preview | apply Communication=Intermediate: new %, rank moves, counter; localStorage unchanged | PASS |
| M10: What-If remove change | draft change list: remove one change, "None" removes a skill in the copy | PASS |
| M10,M7: What-If Save | Save writes draft to the real student, updates Matches and Top 3, persists, clears draft | PASS |
| M10: What-If cleared on student switch | switching student clears the draft | PASS |
| M10,Edge: What-If validation | empty skill name shows an error and adds no change | PASS |
| N1: 70% counter on Matches | Matches summary counts listings at 70%+ (real and filtered) | PASS |
| M7: Reset | Reset needs confirm, restores seed (listings, students, skills), keeps language | PASS |
| N2: Export | Export JSON downloads skillbridge-data.json with students and listings | PASS |
| N2,Edge: Import bad JSON | bad JSON, wrong shape, bad enum: errors shown, nothing changes | PASS |
| N2: Import valid | valid import (judge data) with confirm replaces data; scores match reference | PASS |
| N3: Vision 2040 badge | badge on Energy, Logistics, Tourism listings only | PASS |
| Keyboard: dialogs | Esc closes, Tab stays inside, focus returns to opener | PASS |
| Judge simulation | new student with 3 custom skills + new listing with messy custom skills: UI % and Top 3 match the reference | PASS |
| Reference via UI | all 3 seed students: every displayed % equals the independent reference | PASS |
| Challenge: scoring rules | Essential=2, Desirable=1; full/half/zero through the UI (PRD example A, B-like, C) | PASS |
| Edge: duplicate skills case | same skill in different case/spaces never creates a duplicate row | PASS |
| Persistence: every change kind | profile edit, new student, new listing, language, what-if Save all survive reload; Reset restores seed | PASS |
| Edge: storage blocked | app still works and shows the banner when localStorage throws | PASS |
| Crawler EN+AR | click every button and tab in EN and AR, no errors and no dead ends | PASS |
| Layout | no horizontal overflow on any tab at 390px in EN and AR | PASS |
| Screenshots | screenshots of every tab, EN/AR, 1280 and 390 wide | PASS |

## Open items
- None for MUST items. Skipped on purpose (not in the polish list): percent count-up animation (UI_UX_BRIEF section 2, NumberFlow idea).

## Blockers
None. See BLOCKERS.md.

## Notes / decisions (simplest reading of the docs)
- Seed is saved to localStorage on first load.
- Card rank (#n) is the rank among ALL listings; filters only hide cards. The 70% counter counts the filtered list.
- What-If "None" level removes the skill in the copy only.
- Import needs at least 1 student; missing/duplicate ids are regenerated; duplicate student skills keep the higher level.
- Course names and providers stay in English (no Arabic data in the spec); the free/paid tag is translated.
- Arabic search works through `SB.i18n.arLabel` passed to `SB.scoring.matchesFilter`.
- Numbers and formulas inside Arabic text are wrapped in `<bdi dir="ltr">` so they read correctly.
- e2e tools live only in tests/e2e (own package.json); the app itself has no dependencies.

## Next step
None.
