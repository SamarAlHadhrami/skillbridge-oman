# UI/UX BRIEF - SkillBridge Oman: What-If Lab

## 1. Approach
Clean, calm, trustworthy. The app must look like a polished shadcn/ui style product, built in plain CSS. No UI library is installed or loaded (no npm, no CDN) so it works offline and both teammates can explain every line.

## 2. Library ideas we copy (look and behaviour only)
- shadcn/ui: Card, Badge, Tabs, Dialog, Select, Input, Button (default / outline / ghost / destructive). Recreate as CSS classes `.card .badge .tabs .dialog .btn .btn-outline .btn-ghost .btn-danger .input .select`.
- Radix / Base UI: accessibility behaviour - tabs with `role="tablist"`, `aria-selected`; dialog with focus trap, Esc to close, focus returns to opener.
- Sonner: toasts, bottom corner, stacked, 3 s auto-dismiss, `aria-live="polite"`.
- cmdk: fast live search box (filters as you type). Not a full command palette.
- NumberFlow: percent count-up animation (350 ms) when a value changes.
- Vaul: the Show math drawer opens with a smooth slide-down inside the card.
- Beautiful UI, RareUI, Magic UI, Aceternity UI, 21st.dev: inspiration for polish only. Nothing is imported.

## 3. Design tokens (CSS variables on `:root`)
```
--bg:#FFFFFF; --fg:#18181B; --muted:#F4F4F5; --muted-fg:#71717A; --border:#E4E4E7;
--primary:#0F766E; --primary-fg:#FFFFFF; --primary-soft:#CCFBF1;
--accent:#B45309; --accent-soft:#FEF3C7;
--met:#15803D; --met-soft:#DCFCE7; --below:#B45309; --below-soft:#FEF3C7;
--missing:#B91C1C; --missing-soft:#FEE2E2;
--radius:10px; --shadow:0 1px 2px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.1);
spacing scale: 4,8,12,16,24,32 px
```
Typography: `font-family: system-ui, "Segoe UI", Tahoma, "Noto Sans Arabic", sans-serif`. Base 14-15 px, small 12 px, section title 18 px, big percent 28 px bold. No web fonts.

## 4. Components
- **Header**: sticky, white, bottom border. Student select, language toggle, Data button.
- **Tabs**: pill style, active = primary background. Horizontally scrollable on phones.
- **Job card**: `.card` with rank chip, title (600 weight), muted subtitle, type badge, optional Vision 2040 badge (accent-soft), large % on the inline-end side, 8 px progress bar (primary), points text, two outline buttons.
- **Math drawer**: muted background panel, small table, last line bold.
- **Status chips**: Met (green), Below level (amber), Missing (red). Always icon + text (check / arrow-up / x), never colour alone.
- **What-If table**: before % -> after %, delta chip (+/-), rank arrow with text ("up 2", "down 1", "same").
- **Top 3 card**: big number 1-3, skill name, "+5 pts" chip, "Learn to: Advanced", course sub-card.
- **Forms**: label above input, 40 px high controls, error text in `--missing` under the form and red border on the bad field.
- **Toast** and **Dialog** as in section 2. Dialog max-width 560 px, full width on phones.

## 5. Layout and responsive
- Mobile first. One column under 640 px. Content max width 1000 px, centred.
- Top 3 cards: 1 column on phones, 3 columns from 768 px. Matches cards stay 1 column (readable lists) with 2 columns from 1100 px.
- Tap targets at least 40 px.

## 6. RTL and Arabic
- Set `dir="rtl"` and `lang="ar"` on `<html>`. Use CSS logical properties only (`margin-inline`, `padding-inline`, `inset-inline-start`, `text-align: start`). No left/right in CSS.
- Progress bars fill from the inline start. Keep Latin digits. Icons that point sideways must mirror; up/down arrows do not.
- Test every screen in both languages.

## 7. Accessibility
- Visible focus ring (2 px primary, 2 px offset). Labels on all inputs. Colour contrast AA.
- Dialog and toasts as above. Respect `prefers-reduced-motion` (skip count-up and slide).
- Button text is a verb ("Add listing", "Save to profile").

## 8. Microcopy (EN; AR equivalents live in the i18n dictionary)
- Empty matches: "No listings match your filters."
- No gaps: "You meet every requirement."
- What-If note: "Preview only. Nothing is saved until you press Save."
- Reset confirm: "Reset all data to the starting data? Your changes will be lost."
- Storage blocked banner: "Data will not be saved in this browser session."
- Error lines are short and say the fix, e.g. "Add at least one Essential skill."

## 9. Polish list (only after MUST items work)
Highlight new/changed rows for 3 s, smooth progress bar width transition (250 ms), hover shadow on cards, subtle Oman-inspired accent (gold) used sparingly.
