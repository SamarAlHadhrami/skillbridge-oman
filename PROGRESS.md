# PROGRESS

**Current phase:** ALL PHASES (1-9) DONE. Next step: none.

## Done
- Phase 1: skeleton, data.js (seed, catalogue, courses, labels), scoring.js (integer half-point math), scoring tests.
- Phase 2: store.js (load/save/reset/blocked storage), i18n.js (t, setLang, label maps), ui.js helpers (el, toast, dialog), app.js boot, header, tabs, Matches cards.
- Phase 3: Profile tab, Employer form (draft survives re-render), Gap report dialog, Show math drawer. Profile logic (upsertSkill, removeSkill, updateStudent, addStudent, addListing) is in store.js with tests.
- Phase 4: Top 3 tab with course cards and fallback text.
- Phase 5: keyword/sector/type filters (Matches only), full EN/AR dictionaries, RTL, Arabic-label search.
- Phase 6: What-If Lab (draft changes, before/after %, rank arrows, Save/Clear) and 70% counter.
- Phase 7: JSON export/import (validated, confirm), Vision 2040 badge.
- Phase 9: course suggestions (`js/courses.js`, 43 courses with real links, free first, up to 2 per Top 3 skill, old suggestion or fallback text kept) and the Omanisation tag (listing field `omanisation`, employer checkbox, badge with tooltip, "Omanisation roles only" filter, JSON import/export, missing = false). The tag never changes a percentage, order or Top 3 (tests prove it).
- Phase 8: independent reference test, judge simulation, edge cases, click-everything crawler, screenshots reviewed (EN/AR, 1280/390), bidi fixes for numbers in Arabic, README, notes.

## Test results (all green)
- `node tests/scoring.test.js` 30 PASS, `store.test.js` 20 PASS, `i18n.test.js` 4 PASS, `courses.test.js` 5 PASS.
- `node tests/reference.test.js`: 12000 scores + 2000 sort orders + 2000 Top 3 vs a separate exact implementation, 0 mismatches.
- `cd tests/e2e && node app.spec.js`: 46 PASS, zero console/page errors. Screenshots (EN/AR, 1280/390) reviewed.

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
| Courses | Top 3 shows up to 2 real course links (free first, new tab, noopener); old suggestion / fallback kept | PASS |
| Omanisation: seed | no seed listing carries the Omanisation badge; filter shows empty state | PASS |
| Omanisation: employer, badge, filter, persistence (EN) | checkbox sets the tag; badge with tooltip; filter; survives reload; export has the field | PASS |
| Omanisation: tag never changes % or order | identical listings with and without the tag score the same and sort only by the normal rule | PASS |
| Omanisation: AR | AR labels: checkbox, badge, tooltip, filter, toast; layout fits at 390px | PASS |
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
- Omanisation tag: none of the 7 seed titles exactly matches a reserved-profession name in the source list (exact match only), so no seed listing is tagged. Employers tick the box; imports carry the field.
- Courses: 15 of the 43 courses match a catalogue skill (Python, SQL, Excel, JavaScript, Communication, Customer Service, English, Accounting, Networking, Teamwork, Problem Solving); the rest match custom skills such as Welding or Payroll. Skills are matched with skillKey; Arabic Writing, Safety (HSE) and Data Analysis have no exact tag, so they keep the old suggestion or fallback text.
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
