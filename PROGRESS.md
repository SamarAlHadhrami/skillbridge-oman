# PROGRESS

**Current phase:** Phase 2 complete. Phase 3 not started.

## Done
- Phase 1: skillbridge/ skeleton (index.html, css/style.css, empty js/i18n.js, store.js, ui.js, app.js).
- Phase 1: js/data.js (seed students/listings, catalogue, courses, label maps, per BACKEND_SCHEMA 2-4).
- Phase 1: js/scoring.js (all TRD section 4 functions, integer half-point math).
- Phase 1: tests/scoring.test.js, 24 cases, all PASS (`node tests/scoring.test.js` from skillbridge/).

- Phase 2: data.js helpers wrapped in IIFE; store.js + store.test.js (10 PASS); i18n.js + i18n.test.js (4 PASS, key parity).
- Phase 2: ui.js (el, toast, dialog with Esc/focus trap, confirmDialog, Matches cards), app.js boot, header (student switcher, EN/AR toggle, Data dialog with Reset + confirm), tabs Matches/Profile/What-If/Top 3/Employer (only Matches built), CSS tokens per UI_UX_BRIEF.
- Phase 2: headless Chrome file:// smoke test OK (7 cards, Aisha order and % match golden). Not yet clicked through manually.

## Open items
- Phase 5: matchesFilter must also search Arabic labels (skill/sector/location from SB.data.skills and SB.data.labels). Listing skills have no .ar field.
- Phase 3-8 per IMPLEMENTATION_PLAN.md.
- Matches filter bar, 70% counter, Vision badge, Gap/Math buttons, percent count-up are not built yet (Phases 3, 5, 6, 7).

## Blockers
None.

## Notes
- scoring.js extras beyond the TRD list: exports levelRank, fullHp, pctOf, LEVELS, NEEDS.
- skillOptions(state) uses state.catalogue if given, else SB.data.skills (in browser).
- Validation errors carry `row` (skill row index) or `item` (import path like `listings[0]`).

## Next step
Phase 3: Profile tab, Employer form with validation, Gap report dialog, Show math drawer. Add new i18n keys to BOTH en and ar.
- Store has no import yet (Phase 7). i18n.label(kind, value) translates sectors/locations/skill; listingTitle() uses ar.title.
