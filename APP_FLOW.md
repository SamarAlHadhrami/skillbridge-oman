# APP FLOW - SkillBridge Oman: What-If Lab

## 1. Layout (all screens)
Header: logo "SkillBridge Oman" | student switcher (select) | EN / ع toggle | "Data" button.
Tabs under the header: **Matches** | **Profile** | **What-If** | **Top 3** | **Employer**.
On first load: seed data, student 1 (Aisha) active, tab Matches, language EN.

## 2. Screens

### Matches (M3, M4, M8, M9, N1, N3)
- Filter bar: keyword search, sector select, type select (All/Job/Internship), Clear button.
- Summary line: "7 listings - 2 at 70% or more" (N1). Counts the filtered list.
- Job cards sorted by the rule. Each card: rank #, title, sector - location, type badge, Vision 2040 badge (N3), big %, progress bar, "4 / 8 pts".
- Card buttons: **Gap report** (opens dialog) and **Show math** (expands the drawer inside the card).
- Show math drawer: table of skill | Essential/Desirable | required | your level | points; last line "Earned 4 / Total 8 -> 4/8 x 100 = 50 -> 50%". When the exact value ends in .5 add "(.5 rounds up)".
- Gap report dialog: 3 groups - Met, Below level (shows "Intermediate -> needs Advanced"), Missing. Each skill shows Essential/Desirable.
- Empty state: "No listings match your filters."

### Profile (M1)
- Student name and major (editable inputs, save on change). "Add student" form (name, major) -> new student becomes active.
- Skill list: name, level select, remove (x).
- Add skill row: name input (suggestions), level select (default Beginner), Add. Existing skill name -> level is updated and a toast says "Updated".

### What-If (M10, N1)
- Info text: "Preview only. Nothing is saved until you press Save."
- Controls: skill input (suggestions), level select (None / Beginner / Intermediate / Advanced), **Apply change**.
- Draft changes list with remove (x) per change.
- Results table sorted by what-if rank: title | before % -> after % | rank before -> after (arrow up / down / same, with text) .
- Counter: "Jobs at 70% or more: 2 -> 4" (N1).
- Buttons: **Save to profile** (writes the draft to the real student, toast, clears draft), **Clear** (discard).

### Top 3 (M5, M9)
- Up to 3 cards: rank, skill name, "+5 pts across 3 listings", "Learn to: Advanced", course card (name, provider, Free/Free to audit/Paid; or fallback text "Search for a {skill} course").
- Empty state if no gains: "You meet every requirement."
- Note on screen: "Counted across all listings, filters do not apply."

### Employer (M6)
- Form: Title, Sector (suggestions), Location (suggestions), Type select, skill rows (name, Essential/Desirable, min level, remove), **Add skill**, **Add listing**.
- Errors are listed under the form, with the bad field highlighted. Nothing is saved on error.
- On success: filters cleared, switch to Matches, new card highlighted, toast "Added. Match 72%, rank 3 of 8" (for the active student).

### Data dialog (M7, N2)
- **Export JSON** (downloads `skillbridge-data.json`), **Import** (paste JSON + Import button, with confirm; shows errors if invalid), **Reset to seed** (confirm).

## 3. Main flows
1. Switch student -> all scores, ranks, Top 3 and gap reports change; what-if draft is cleared.
2. Edit skills in Profile -> Matches and Top 3 update at once.
3. Add listing -> validate -> save -> scored -> highlighted in Matches.
4. What-If -> apply changes -> see preview -> Save or Clear.
5. Refresh page -> everything is still there. Reset -> back to seed.
6. Toggle AR -> all labels flip, layout flips to RTL, choice survives refresh.

## 4. Two-minute demo script (Person A drives, Person B speaks)
- 0:00 Say the Vision 2040 line. Show Aisha's Matches (100% on Software Developer Intern).
- 0:20 Open Show math on a 38% card to prove exact points and rounding. Open Gap report.
- 0:45 Top 3 tab: Communication +5 pts. Show the course card.
- 1:05 What-If: set Communication = Intermediate, watch % and ranks move. Do not save. Clear.
- 1:30 Employer tab: add a listing, see it scored right away. Toggle AR.
- 1:50 Refresh the page to show data stays. Done; 1 minute for questions.

## 5. Dead-end checks
- Every dialog closes with Esc and with a button.
- Every error says how to fix it.
- There is always at least one student (no delete).
- Reset is always reachable from the Data dialog.
