# BACKEND SCHEMA - SkillBridge Oman: What-If Lab

No server and no database. "Backend" = JSON in localStorage key `skillbridge.v1`, plus seed data in `js/data.js`.

## 1. Stored object
```json
{
  "version": 1,
  "lang": "en",
  "activeStudentId": "s1",
  "students": [ Student ],
  "listings": [ Listing ]
}
```
Student: `{ "id": "s1", "name": "Aisha Al Balushi", "major": "Computer Science", "skills": [ { "name": "Python", "level": "Intermediate" } ] }`
Listing: `{ "id": "l1", "title": "Junior Data Analyst", "sector": "Energy", "location": "Muscat", "type": "Job", "skills": [ { "name": "Excel", "need": "Essential", "minLevel": "Intermediate" } ], "ar": { "title": "..." } }`
- `ar` is optional (seed listings only). Sector, location, skill names are translated through the maps in section 4.
- Enums: level/minLevel = `Beginner | Intermediate | Advanced`; need = `Essential | Desirable`; type = `Job | Internship`.
- One student never has two skills with the same skill key. One listing never has two skills with the same key.

## 2. Seed students (abbrev: B=Beginner, I=Intermediate, A=Advanced)
- s1 Aisha Al Balushi, Computer Science: Python I, SQL B, JavaScript I, Excel I, English A, Teamwork A, Problem Solving I
- s2 Khalid Al Harthi, Logistics and Supply Chain: Supply Chain I, Excel B, Communication I, English I, Safety (HSE) B, Teamwork I
- s3 Maryam Al Hinai, Business and Finance: Accounting I, Excel A, English A, Communication A, Customer Service I, Data Analysis B

## 3. Seed listings (E=Essential, D=Desirable; level = minimum level)
| id | Title (AR title) | Sector | Location | Type | Skills |
|---|---|---|---|---|---|
| l1 | Junior Data Analyst (محلل بيانات مبتدئ) | Energy | Muscat | Job | Excel E I; SQL E I; Data Analysis E B; Power BI D B; English D I |
| l2 | Software Developer Intern (متدرب مطور برمجيات) | Technology | Muscat | Internship | JavaScript E I; Python E B; Problem Solving E I; SQL D B; Teamwork D I |
| l3 | Logistics Coordinator (منسق لوجستي) | Logistics | Sohar | Job | Supply Chain E I; Excel E B; Communication E I; English D I; Safety (HSE) D B |
| l4 | Customer Experience Intern (متدرب تجربة العملاء) | Retail | Muscat | Internship | Customer Service E I; Communication E A; Arabic Writing D I; English D B |
| l5 | Junior Accountant (محاسب مبتدئ) | Finance | Muscat | Job | Accounting E I; Excel E I; English D B; Data Analysis D B |
| l6 | Guest Services Trainee (متدرب خدمات الضيوف) | Tourism | Salalah | Internship | Hospitality E B; English E I; Customer Service E B; Communication D I; Teamwork D B |
| l7 | Network Support Technician (فني دعم الشبكات) | Telecom | Duqm | Job | Networking E I; Problem Solving E I; Cybersecurity D B; Safety (HSE) D B; English D B |

Vision 2040 badge (N3): sectors Energy, Logistics, Tourism.

## 4. Catalogue and label maps (in data.js)
Skills (EN / AR): Python / بايثون; SQL / SQL; Excel / إكسل; Data Analysis / تحليل البيانات; Power BI / باور بي آي; JavaScript / جافاسكريبت; Communication / التواصل; Customer Service / خدمة العملاء; English / اللغة الإنجليزية; Arabic Writing / الكتابة العربية; Project Management / إدارة المشاريع; Accounting / المحاسبة; Supply Chain / سلاسل الإمداد; Networking / الشبكات; Cybersecurity / الأمن السيبراني; Teamwork / العمل الجماعي; Safety (HSE) / السلامة والصحة المهنية; Digital Marketing / التسويق الرقمي; Problem Solving / حل المشكلات; Hospitality / الضيافة.

Sectors: Energy / الطاقة; Technology / التقنية; Logistics / الخدمات اللوجستية; Retail / التجزئة; Finance / المالية; Tourism / السياحة; Telecom / الاتصالات.
Locations: Muscat / مسقط; Sohar / صحار; Salalah / صلالة; Duqm / الدقم.
Types: Job / وظيفة; Internship / تدريب. Levels: Beginner / مبتدئ; Intermediate / متوسط; Advanced / متقدم. Needs: Essential / أساسية; Desirable / مرغوبة. Status: Met / مستوفاة; Below level / أقل من المطلوب; Missing / مفقودة.
Unknown (custom) values are shown as typed.

Courses (suggestions only; keyed by skill key; no URLs stored):
| Skill | Course | Provider | Cost |
|---|---|---|---|
| python | Python for Everybody | Coursera (University of Michigan) | Free to audit |
| javascript | JavaScript Algorithms and Data Structures | freeCodeCamp | Free |
| sql | Intro to SQL | Kaggle Learn | Free |
| excel | Excel video training | Microsoft Support | Free |
| data analysis | Data Analysis with Python | freeCodeCamp | Free |
| power bi | Get started with Power BI | Microsoft Learn | Free |
| english | English for Career Development | Coursera (University of Pennsylvania) | Free to audit |
| cybersecurity | Introduction to Cybersecurity | Cisco Networking Academy | Free |
| networking | Networking Basics | Cisco Networking Academy | Free |
| project management | Google Project Management | Coursera | Paid |
Any other skill: fallback text "Search for a {skill} course" (plain text, optional link `https://www.google.com/search?q={skill}+course`).

## 5. Validation (error codes; each has an EN and AR message)
- Listing: `title_required`, `sector_required`, `location_required`, `type_required`, `skills_required`, `skill_incomplete` (row), `duplicate_skill` (row), `essential_required`, `too_many_skills` (>15), `text_too_long`.
- Student: `name_required`, `major_required`, `text_too_long`. Skill add: `skill_name_required`.
- Import: `json_invalid`, `shape_invalid`, `enum_invalid` (item), plus the listing/student codes with the item index.
- A skill row with an empty name is `skill_incomplete`. Trim all text before checking.

## 6. Golden results for the seed (tests must match exactly)
Format: earned / total points = %.

**Aisha (s1)** order: Software Developer Intern 8/8 = 100% | Junior Data Analyst 4/8 = 50% | Junior Accountant 3/6 = 50% | Network Support Technician 3/7 = 43% | Guest Services Trainee 3/8 = 38% | Logistics Coordinator 3/8 = 38% | Customer Experience Intern 1/6 = 17%.
Top 3: Communication +5 (3 listings, to Advanced) | Customer Service +4 (2 listings, to Intermediate) | Data Analysis +3 (2 listings, to Beginner).
(Shows: tie 50/50 broken by earned points; 38/38 tie broken by title; 3/8 = 37.5 -> 38.)

**Khalid (s2)**: Logistics Coordinator 8/8 = 100% | Guest Services Trainee 4/8 = 50% | Customer Experience Intern 2/6 = 33% | Junior Accountant 2/6 = 33% | Network Support Technician 2/7 = 29% | Junior Data Analyst 2/8 = 25% | Software Developer Intern 1/8 = 13%.
Top 3: Customer Service +4 (2, to Intermediate) | Problem Solving +4 (2, to Intermediate) | Data Analysis +3 (2, to Beginner). (First two tie on gain and count; key A-Z decides.)

**Maryam (s3)**: Junior Accountant 6/6 = 100% | Customer Experience Intern 5/6 = 83% | Guest Services Trainee 5/8 = 63% | Junior Data Analyst 5/8 = 63% | Logistics Coordinator 5/8 = 63% | Network Support Technician 1/7 = 14% | Software Developer Intern 0/8 = 0%.
Top 3: Problem Solving +4 (2, to Intermediate) | SQL +3 (2, to Intermediate) | Safety (HSE) +2 (2, to Beginner).

## 7. Import/export format
`{ "students": [Student], "listings": [Listing] }`. Import replaces students and listings after confirm, keeps `lang`, sets active student to the first imported student. IDs missing -> generate. Validate everything first; if any error, change nothing.
