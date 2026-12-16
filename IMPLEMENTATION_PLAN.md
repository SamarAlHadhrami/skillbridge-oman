# IMPLEMENTATION PLAN - SkillBridge Oman: What-If Lab

Read PRD.md, TRD.md, APP_FLOW.md, UI_UX_BRIEF.md, BACKEND_SCHEMA.md first. They are the spec. Do not add features that are not in them.

## Rules for the AI assistant (work alone inside each phase)
1. Per feature: build it, test it, fix it, then go to the next.
2. If a test fails: try up to 3 fixes. If it still fails, write it in `BLOCKERS.md` (what, where, what you tried) and move on.
3. Order: MUST items first, then NICE items. Never start a NICE item while a MUST item is open.
4. Math lives only in `js/scoring.js`. Never use `Math.round(x/y*100)`. Follow TRD section 3.
5. Every visible string goes through `t(key)` and is added to BOTH `en` and `ar` at the same time.
6. User text is never put into `innerHTML`.
7. Keep code simple and short, with a one-line comment per function. Two students must be able to explain every part.
8. No extra files, packages, or refactors outside the plan. No network calls.
9. If you commit to git: no "Co-Authored-By" and no "Generated with" lines, no AI tool or company name in commit text.
10. At the end of each phase run all tests, then reply briefly: phase done, tests passed/failed, blockers.

## Time plan (2 hours = 120 min, 5 min spare)
| Phase | Min | Goal |
|---|---|---|
| 1 | 15 | Skeleton + scoring engine + tests |
| 2 | 18 | Data, store, i18n base, Matches tab |
| 3 | 22 | Profile, Employer form, Gap report, Math drawer |
| 4 | 10 | Top 3 + courses |
| 5 | 15 | Filters/search + full AR/EN + RTL |
| 6 | 15 | What-If Lab + 70% counter |
| 7 | 8 | NICE: import/export, Vision badge |
| 8 | 12 | Full self-check, fixes, README |

## Phase 1 - Skeleton + scoring engine (15 min) [M3 core, M5 core, M10 core]
0. Create the folder and files from TRD section 2 (empty modules with the namespace pattern). `index.html` loads CSS and the scripts in order, shows header and tabs with placeholder text. No console error.
1. `js/data.js`: LEVELS, NEEDS, skills catalogue, seed students and listings exactly as BACKEND_SCHEMA.md sections 2-4, courses, label maps.
2. `js/scoring.js`: all functions in TRD section 4.
3. `tests/scoring.test.js`: PRD examples A/B/C, golden results for s1, s2, s3 (ranks, %, points, Top 3), tie rules, zero total (no NaN), key normalisation, whatIf does not mutate its input, validation codes.
Done when: `node tests/scoring.test.js` prints all PASS.

## Phase 2 - Data, store, shell, Matches (18 min) [M2, M3, M7]
1. `js/store.js` (TRD section 5) + `tests/store.test.js` with a mock localStorage.
2. `js/i18n.js`: `t()`, `setLang()`, dictionaries with the keys needed so far, + `tests/i18n.test.js` (key parity).
3. `js/ui.js` helpers (`el`, `toast`, dialog) and `js/app.js` boot. Header: student switcher, language toggle (wire only; full AR later), Data button (opens empty dialog with Reset working).
4. Matches tab: sorted job cards with rank, title, sector - location, type badge, %, progress bar, points.
Done when: tests pass; refresh keeps data; switching student changes the list; Reset restores seed.

## Phase 3 - Profile, Employer, Gap, Math (22 min) [M1, M4, M6, M8]
1. Profile tab: edit name/major, add student, add/update/remove skill, suggestions list.
2. Employer form with validation (all error codes), success flow (clear filters, go to Matches, highlight, toast with % and rank). Add `validateListing` cases to tests.
3. Gap report dialog (Met / Below / Missing, current vs required).
4. Show math drawer on each card.
Done when: invalid forms show errors and save nothing; a valid listing appears scored and sorted at once; refresh keeps it; math drawer totals equal the card %.

## Phase 4 - Top 3 and courses (10 min) [M5, M9 part]
Top 3 tab per APP_FLOW.md: gain in points, listing count, target level, course card with fallback, "filters do not apply" note, empty state.
Done when: Top 3 for s1, s2, s3 equals BACKEND_SCHEMA.md golden Top 3 in the UI; adding a skill in Profile changes Top 3.

## Phase 5 - Filters, search, AR/EN, RTL (15 min) [M9]
1. Keyword search + sector + type filters + Clear (Matches only; Top 3 unaffected).
2. Complete both dictionaries for every screen, error messages, and label maps. `dir`/`lang` switch, saved choice.
3. Check all screens use logical CSS properties.
Done when: i18n test passes; every screen works in AR and EN; language survives refresh.

## Phase 6 - What-If Lab (15 min) [M10, N1]
What-If tab per APP_FLOW.md: draft copy, apply/remove changes, before/after % and rank arrows, Save to profile, Clear, 70% counter (also on Matches summary). Switching student clears the draft.
Done when: real student data is unchanged until Save (add a test); Save updates Matches and Top 3; Clear restores the view.

## Phase 7 - NICE items (8 min) [N2, N3]
N2 Export/Import JSON in the Data dialog with validation (add tests). N3 Vision 2040 badge. Skip anything that is not finished by minute 112.

## Phase 8 - Full self-check (12 min)
1. Run all tests. Fix failures (3-try rule).
2. Walk this flow and fix every error or dead end found:
   - Fresh load (clear storage) -> seed appears, Aisha active.
   - Switch each student; compare % with BACKEND_SCHEMA.md golden numbers.
   - Open Show math and Gap report on 3 cards; totals match the card %.
   - Profile: add skill, update level (no duplicate), remove skill, add a student with 0 skills (no NaN, no crash).
   - Employer: submit empty form, no Essential, duplicate skill, blank skill row (each shows an error); then a valid listing (custom skill name works, scored at once).
   - Top 3 same before/after applying a filter.
   - What-If: apply, preview, Clear (nothing changed); apply, Save (profile changed).
   - AR toggle on every tab, refresh keeps language.
   - Refresh keeps all data; Reset restores seed; Import bad JSON shows errors and changes nothing.
   - Open the app by double-clicking `index.html` (file://): no console errors.
3. Write `README.md`: how to run, file map, the scoring formula, how to run tests (judges may ask).
4. List all open items in `BLOCKERS.md` (or write "none").
Done when: all tests pass, every MUST item works, README exists.

## Human roles (the two students)
- Person A: pastes each phase prompt into the AI assistant, copies its reply back to the planning chat.
- Person B: tests each finished phase in the browser (checklist above), writes the Prompt Log (top 3 prompts + one line each: what AI produced, what was fixed), prepares the 2-minute demo (APP_FLOW.md section 4).
- Both: read the code map below before the demo.

## Code map (for judges' questions)
- "Where is the score calculated?" -> `js/scoring.js`, `scoreListing`.
- "Why integer math?" -> float bug, `23/40*100 = 57.49999999999999`.
- "Where is Top 3?" -> `topSkills`. "What-If?" -> `whatIf` (deep copy).
- "Where is data saved?" -> `js/store.js`, localStorage key `skillbridge.v1`.
- "Where are translations?" -> `js/i18n.js`, `js/data.js` label maps.
- "Where is validation?" -> `validateListing` in `js/scoring.js`.

## Submission checklist
Working app on laptop; zipped `skillbridge/` folder (or repo link); Prompt Log (Word/PDF/txt); Vision 2040 sentence ready.
