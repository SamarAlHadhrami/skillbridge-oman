# TRD - SkillBridge Oman: What-If Lab

## 1. Stack and rules
- Plain HTML + CSS + JavaScript (ES2017). NO build step, NO npm packages in the app, NO CDN, NO network calls. Must work offline by opening `index.html` directly (file://).
- Use classic `<script>` tags, NOT ES modules (modules fail on file://). One global namespace: `window.SB`.
- Tests run in Node (>=18) with no dependencies: `node tests/scoring.test.js`.
- Target: latest Chrome / Edge, desktop and phone width.

## 2. Files
```
skillbridge/
  index.html
  css/style.css
  js/data.js      -> SB.data: skills catalogue, seed students/listings, courses, label maps
  js/i18n.js      -> SB.i18n: dictionaries en/ar, t(key), setLang(), dir handling
  js/scoring.js   -> SB.scoring: ALL math. Pure functions. No DOM, no window use at load.
  js/store.js     -> SB.store: load/save/reset/import/export, localStorage wrapper
  js/ui.js        -> SB.ui: DOM helpers, components, tab renderers
  js/app.js       -> boot, state, event wiring
  tests/scoring.test.js, tests/store.test.js, tests/i18n.test.js
  README.md, BLOCKERS.md (only if a blocker exists)
```
Script order in index.html: data, i18n, scoring, store, ui, app.

scoring.js header pattern (so Node can import it):
```js
var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};
SB.scoring = { /* functions */ };
if (typeof module !== 'undefined' && module.exports) module.exports = SB.scoring;
```
Tests need seed data too: data.js uses the same pattern and exports `SB.data`.

## 3. Units and formulas
- `LEVELS = ['Beginner','Intermediate','Advanced']`, rank = index + 1. No skill = 0.
- `NEEDS = ['Essential','Desirable']`. `fullHp(need)` = 4 for Essential, 2 for Desirable (hp = half-point, 1 hp = 0.5 pt).
- Skill result: studentRank >= minRank -> status `met`, earned = full. 0 < studentRank < minRank -> `below`, earned = full/2. none -> `missing`, earned = 0. (full is always even, so full/2 is an integer.)
- `pct = totalHp === 0 ? 0 : Math.floor((200*earnedHp + totalHp) / (2*totalHp))`. Never use `Math.round(x/y*100)`.
- Show points as `hp/2` (e.g. 4.5).

## 4. scoring.js contract
- `skillKey(name)` -> trim, collapse spaces, lowercase.
- `skillResult(req, studentRank)` -> `{status, earnedHp, fullHp}`.
- `scoreListing(listing, student)` -> `{earnedHp, totalHp, pct, rows:[{name, need, minLevel, studentLevel|null, status, earnedHp, fullHp}]}`. Student skills are read into a Map by key; if the same key appears twice, keep the higher level.
- `rankListings(listings, student)` -> array of `{listing, score, rank}` sorted: pct desc, earnedHp desc, `listing.title.localeCompare(other.title, 'en')`. Rank starts at 1. Sort uses the English `title` field always.
- `topSkills(listings, student, n=3)` -> `[{key, name, gainHp, listingCount, targetLevel}]`. For each requirement: gain = fullHp - earnedHp. Group by skillKey: sum gains, count listings with gain > 0, targetLevel = highest minLevel among those listings, name = first display name seen. Drop gain 0. Sort: gainHp desc, listingCount desc, key A-Z. Take n. Always uses ALL listings (never the filtered list).
- `whatIf(listings, student, draftSkills)` -> `{base:[ranked], next:[ranked], baseOver70, nextOver70, moves:{[listingId]:{baseRank,nextRank,basePct,nextPct}}}`. The draft is a deep copy; the input student object is never mutated.
- `applyDraft(draftSkills, name, levelOrNull)` -> new array (replace same key; null level removes the skill).
- `skillOptions(state)` -> unique display names from catalogue + all listings + all students, deduped by key, sorted A-Z.
- `validateListing(input)` / `validateStudent(input)` / `validateImport(obj)` -> `{ok, errors:[{code, row?, item?}]}`. Codes in BACKEND_SCHEMA.md section 5.
- `matchesFilter(listing, {q, sector, type})` -> boolean. Keyword = case-insensitive substring over title, sector, location, and skill names (both English and Arabic label if present).

## 5. State and storage
- One `state` object: `{version:1, lang, activeStudentId, students[], listings[]}`. Saved to localStorage key `skillbridge.v1` after every change. UI-only values (active tab, filters, what-if draft, open drawers) stay in memory and are not saved.
- Load: try/catch JSON.parse; check version and shape; if bad or missing -> copy the bad value to `skillbridge.v1.bad` (if any) and load the seed.
- If localStorage throws (blocked): keep working in memory and show a banner "Data will not be saved".
- IDs: seed ids are fixed (`s1..s3`, `l1..l7`). New ids: `'u' + Date.now().toString(36) + counter`.
- Reset: confirm dialog, then seed, then save, then re-render. Language is kept.

## 6. Rendering
- No framework. `render()` rebuilds the active tab from `state`. Build DOM with a helper `el(tag, attrs, children)` using `textContent`. NEVER put user text into `innerHTML` (XSS from names/titles).
- Change flow: event -> update state -> `store.save()` -> `render()`.
- Toasts: `toast(message)` bottom corner, 3 s, `aria-live="polite"`.
- Dialog: Gap report and Data dialog. Esc closes, focus moves in and returns to the opener.

## 7. i18n and RTL
- `t(key, params)`; dictionaries `en` and `ar` MUST have identical key sets (test enforces this).
- `setLang('ar')` sets `<html lang="ar" dir="rtl">`, saves `state.lang`, re-renders.
- Show Arabic for: UI labels, level/need/status/type names, seeded skill, sector, location names, seeded listing titles (`listing.ar.title`). User-entered text is shown as typed.
- Digits stay Latin (0-9). Use CSS logical properties so layout flips by itself.

## 8. Errors and edge cases
- Student with 0 skills: all 0%, Top 3 lists most-gaining skills. No crash.
- Filters that match nothing: empty-state message.
- Import with bad JSON/shape: show the error list, change nothing.
- Adding a listing clears filters, switches to Matches, highlights the new card for 3 s.
- Switching student clears the what-if draft.
- Text limits: 60 chars for title/sector/location/name/major, 40 for skill names, max 15 skills per listing.

## 9. Testing
- `tests/scoring.test.js`: golden seed results (BACKEND_SCHEMA.md section 6), PRD examples A/B/C, ties, zero total, case-insensitive keys, Top 3 ties, whatIf does not mutate input, validation codes.
- `tests/store.test.js`: mock localStorage; save/load round trip, bad JSON fallback, reset, import validation.
- `tests/i18n.test.js`: en/ar key parity.
- Each test file prints PASS/FAIL per case and exits with code 1 on any failure.
- Browser checks are in IMPLEMENTATION_PLAN.md (Phase 8 checklist).
