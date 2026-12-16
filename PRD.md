# PRD - SkillBridge Oman: What-If Lab

Prompt Spark 2026, Challenge B (Majan University College). Team of 2. Build time: 2 hours. Web app, no backend, no login, no network calls. Data lives in localStorage.

## 1. Goal
Match students to jobs and internships in Oman with exact weighted scoring, show skill gaps, say which 3 skills to learn next, and let the student preview "what if I learn X" before saving.

Vision 2040 line for the demo: "SkillBridge Oman links education to labour-market needs with transparent scoring, so Omani youth know exactly what to learn for real jobs."

## 2. Users
- Student: switches between 2+ profiles, sees matches, gaps, Top 3, What-If.
- Employer: adds listings. Same app, tab "Employer".

## 3. Scoring rules (exact, deterministic, NO AI at runtime)
- Levels: Beginner=1, Intermediate=2, Advanced=3. No skill = 0.
- Weight: Essential = 2 pts, Desirable = 1 pt.
- Skill points: level >= required -> full weight. 0 < level < required -> half weight. No skill -> 0.
- Total possible = sum of all weights in the listing.
- Match % = (earned / total) x 100, rounded to nearest whole number, .5 rounds UP.
- Compute in integer half-point units (hp, 1 hp = 0.5 pt): Essential full = 4 hp, Desirable full = 2 hp.
  `pct = Math.floor((200*earnedHp + totalHp) / (2*totalHp))`
  Reason: JS float bug, `23/40*100 = 57.49999999999999`, so `Math.round` gives 57. Correct answer is 58.
- If totalHp = 0 -> show 0% (never NaN).
- Sort listings: pct desc, then earned points desc, then English title A-Z. Same order in EN and AR.
- Skill match key = trim + collapse spaces + lowercase ("  Power  BI " = "power bi").

## 4. MUST-HAVE
- M1 Student profile: name, major, skills with level. Add student. Edit skills (adding a skill that exists updates its level, no duplicates). Remove skill.
- M2 Seed data: 3 students, 7 listings in different sectors and cities (see BACKEND_SCHEMA.md). Seed only when storage is empty.
- M3 Scored list of ALL listings for the active student, sorted by the rule above.
- M4 Skill Gap Report for a chosen job: Met / Below Level (current vs required) / Missing.
- M5 Top 3 Skills to Learn across ALL listings: gain(skill) = sum over listings of (full points - current points). Rank: gain desc, number of listings with gain > 0 desc, skill key A-Z. Skip gain 0. Filters never change Top 3.
- M6 Employer form: title, sector, location, type (Job/Internship), skill rows (name, Essential/Desirable, min level). Validate: every field filled, at least 1 skill, at least 1 Essential, no duplicate skill. New listing is scored and shown at once.
- M7 Persistence in localStorage. A Reset button (with confirm) restores the seed.
- M8 "Show math" drawer on every job card: each skill row, points, total, and the % step.
- M9 Bonus: filter by sector and type plus keyword search; a course card for each Top 3 skill (name, provider, free/paid; fallback search text); EN/AR toggle with RTL, choice saved.
- M10 What-If Lab (our wow): pick a skill + level on a COPY of the student. Show new % and rank change for every job. "Save to profile" commits. "Clear" discards. Real data never changes until saved.

## 5. NICE-TO-HAVE (only after all MUST items work)
- N1 Counter "jobs at 70% or more" (real, and what-if).
- N2 Judge JSON import/export of students and listings (validated).
- N3 "Vision 2040" badge on listings in Energy, Logistics, Tourism.

## 6. Skill input
Text box with a suggestions list. Custom skills are allowed, because judges bring their own data.

## 7. Origin note (ideas only, NO code reused)
Ideas taken from the team's Muwafaq FYP: evidence-first scoring (the math drawer), a course catalogue with free/paid tag, one EN/AR dictionary with a layout flip, realistic Oman job content. All code is written fresh during the build.

## 8. Out of scope
Login, backend, AI/LLM, embeddings, real job feeds, apply button, edit/delete listing, delete student.

## 9. Check examples (ground truth)
A) Student: Python=Intermediate, SQL=Beginner. Job: Python Essential Advanced, SQL Essential Intermediate, Excel Desirable Beginner. Total 5. Python below -> 1, SQL below -> 1, Excel missing -> 0. Earned 2 -> 40%.
B) 23 of 40 points (46 of 80 hp) -> 58%.
C) 3 of 8 points -> 37.5 -> 38%.
D) Seed golden results are in BACKEND_SCHEMA.md section 6.
