# PHASE 07C: Apply the "Iron & Signal" theme to every screen (one consistent look)

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read `docs/antigravity/THEME.md` first (short): it is the rulebook. Then read only what is named here. Before opening a file check its line count; over 400 lines, grep and read ranges. Never open package-lock.json, node_modules, dist, `src/locales/*.json` in full. Big pages (`Members.tsx` 2.3k lines, `MemberPortal.tsx` 2.8k, `admin/AdminDashboard.tsx` 3.2k, `Attendance.tsx`, `DietPlans.tsx`, `WorkoutPlans.tsx`) must be changed with scripts and targeted edits, never read whole.
2. Work ONLY on styling (class names) in `frontend/src`. Do not change logic, data loading, routes, text content, translations or the backend. No feature is removed or moved.
3. "Already checked" facts were verified on 4 Dec 2026 at commit 6eefdb5 (theme merged into main): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code.
4. No new dependency. Scripts are plain Node in `frontend/scripts/`.
5. Commit after each step; every commit must build (`npm run build`).

## Start
- `git status` must be clean. On `main`, `frontend/src/theme/tokens.css` must contain `.ak-hero` and `docs/antigravity/THEME.md` must exist. If not, stop and say "Theme is not merged".
- `git switch main` and `git switch -c improve/phase-07c`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines.

## Goal
Every screen looks like it belongs to the same professional app: graphite neutrals, one red main action, green only for "paid", soft cards with one consistent radius and shadow, calm sentence-case type, readable numbers. Screens are NOT redesigned here (page phases 08-15 rebuild them); this phase makes the existing screens consistent with the theme in one pass.

## Already checked (do not redo)
- [SEEN] After the theme merge, Today, Udhar and the shell look right in light and dark, desktop and phone. Still off-theme: Members list cards with green "View Details" buttons, mixed heavy shadows and glows on older pages.
- [PROVEN] Counts in `src/pages` + `src/components` (4 Dec):
  | Pattern | Count | Rule (THEME.md) |
  |---|---|---|
  | green fills `bg-(emerald|green)-(500|600|700)` | 294 (Members 27, DietPlans 25, Attendance 25, MemberPortal 23, Pos 17, Purchases 16, Trainers 14, Settings 13 …) | green is never an action |
  | blue/info fills `bg-(blue|sky|indigo|purple|teal)-(500|600|700)` | 63 | info tint only, not actions |
  | `bg-gradient-to-*` | 9 (AdminDashboard 3; Attendance, CashClosing, Dashboard, Login, SelfCheckIn, Trainers 1 each) | only the hero |
  | `shadow-(lg|xl|2xl)` | 180 | token shadows |
  | coloured glow `shadow-<colour>-<n>/<a>` | 83 (emerald 41, red 37, rose 3, cyan 2) | none |
  | `rounded-3xl` | 62 | cards 20px |
  | `uppercase` | 340 | sentence case |
  | `tracking-wide/wider/widest` | 198 | none |
  | `font-black` | 272 | max 800 |
  | `font-mono` | 415 | codes only, never amounts |
  | white text on amber/emerald fills | 16 | contrast fail |
  | `alert(`/`confirm(` | 54 | `toast`/`confirmSheet` (later phases; leave) |
  | tiny `text-[8-11px]` | 802 | Phase 16 (leave) |
- [READ] All 1,169 hard-coded `[#hex]` colour classes were already replaced with tokens (0 left). Tailwind `slate/neutral/zinc/gray`, `emerald/green`, `rose/red`, `amber`, `sky/blue/purple/indigo/teal` scales are remapped in `theme/palette.css`, so tinted backgrounds and text already look on-theme; the problem is WHERE colours are used (green actions, glows, heavy shadows), not the colour values.
- [READ] Kit exports (`src/components/ui/index.ts`): Button, IconButton, Field, MoneyField, ChoiceChips, Card (variants surface | sunken | outline | hero), CardHeader, Divider, ListRow, StatusPill, StatTile (icon chip), HisaabStrip (footer prop), SuccessTick, Sheet, Tabs, SearchBox, EmptyState, Skeleton/SkeletonCard/SkeletonRow, PageHeader, StepHeader, DataTable. Theme CSS helpers: `.ak-card`, `.ak-card-hover`, `.ak-hero`, `.ak-iron`, `.ak-chip`. Legacy `.card-gym`, `.card-gym-interactive`, `.btn-gym-primary/secondary` already map to the theme.

## Files you may change
`frontend/src/pages/**/*.tsx`, `frontend/src/components/**/*.tsx` (class names only), `frontend/scripts/theme-lint.mjs` (new), `frontend/scripts/theme-fix.mjs` (new), `frontend/package.json` (one script), `docs/antigravity/THEME.md` (only to add an example you found useful), `docs/antigravity/PROGRESS.md`.
Do NOT change `src/theme/*`, `src/index.css`, the kit's API, logic, text or translations.

## Step 1. Theme lint (`frontend/scripts/theme-lint.mjs`)
- Scans `src/**/*.tsx` for the patterns in the table above (plus `[#hex]` classes) and prints a table per pattern and the top 10 files.
- `--max-file <path>` prints the lines for one file (so you never open whole big files).
- Exit 1 only for patterns this phase must bring to zero (step 2 list) when run with `--strict`.
- Add `"theme:lint": "node scripts/theme-lint.mjs"` to package.json. Run it and paste the BEFORE table.

## Step 2. Safe automatic fixes (`frontend/scripts/theme-fix.mjs`, dry run by default, `--apply` to write)
Works on className strings (string literals and template literals) only. Print a per-file summary. Rules:
1. Remove coloured glow shadows `shadow-<colour>-<shade>/<alpha>` (and `shadow-<colour>-<shade>`): delete the class.
2. `shadow-lg|xl|2xl`: if the same class string contains `fixed`, `absolute`, `z-` or `sticky` (overlays, sheets, menus, toasts) → `shadow-[var(--ak-shadow-float)]`; otherwise → `shadow-[var(--ak-shadow-card)]`. `shadow-md` → `shadow-[var(--ak-shadow-card)]`. Leave `shadow-sm`/`shadow-xs`/`shadow-none`.
3. `rounded-3xl` → `rounded-[1.25rem]`.
4. Remove `uppercase` and `tracking-wide|wider|widest`. Keep `tracking-tight|tighter`.
5. `font-black` → `font-extrabold`.
6. `bg-gradient-to-*` with its `from-*`/`via-*`/`to-*`: remove the gradient and keep a solid background (`from-<x>` colour becomes `bg-<x>`), EXCEPT inside elements that already use `ak-hero`. Show each of the 9 cases in the report.
Run dry, review the summary, then `--apply`, build, commit "style: theme auto-fixes".

## Step 3. Green and blue actions → the right roles (judgement, per file)
Use `npm run theme:lint -- --max-file <file>` to list lines with `bg-(emerald|green|blue|sky|indigo|purple|teal)-(500|600|700)`.
For each occurrence decide by the ELEMENT, not the colour:
- On a `<button>`, `<Link>`, `<a>` or `role="button"` that is the screen's main action (Save, Collect, Add, Check in, Pay, Confirm, View details) → red primary: `bg-ak-red-solid hover:bg-ak-red-hover text-white` (or replace with `<Button variant="primary">` when the element is simple).
- A secondary action → `bg-ak-surface border border-ak-line text-ak-ink hover:bg-ak-sunken` (or `<Button variant="secondary">`).
- A toggle/segmented control "selected" state → `bg-ak-ink text-ak-chalk` (dark selected chip) or red if it is the brand tab style already used by `Tabs`.
- A badge, pill, dot, progress bar or status meaning paid/success/received → keep green but as tint: `bg-ak-green-tint text-ak-green` (dots and progress bars may stay solid `bg-ak-green`).
- Info badges → `bg-ak-info-tint text-ak-info`.
- Fix the 16 "white text on amber/emerald" cases: use the tint + ink pill style.
Work file by file in this order (most visible first): Members, Attendance, Payments, PendingPayments, Pos, MemberPortal, Settings, Trainers, Purchases, Inventory, Leads, DietPlans, WorkoutPlans, Expenses, CashClosing, VisitorPasses, SelfCheckIn, Login, Staff, Branches, MembershipPlans, SupportTickets, Reports, Profitability, WhatsAppAutomation, ActionCenter, AiAdvisor, ExerciseLibrary, admin/*. Commit every 3-4 files. If context gets heavy, stop after a commit, write in PROGRESS.md which files are done, and continue in a new chat with this same prompt ("Step 3 done up to <file>").

## Step 4. Numbers and codes
- `font-mono` on AMOUNTS, counts, dates → remove `font-mono`, ensure `tabular-nums` (use `font-display font-bold` for big numbers).
- Keep `font-mono` only where the text is a code: member code, receipt/invoice/order number, pass code, UTR/reference, barcode.
- Decide per line with `--max-file`; a line that renders `money(`, `formatCurrency(`, `₹`, `formatNumber(` or a count is an amount.

## Step 5. Cards
- Card-like containers (`rounded-xl|2xl border … bg-white|bg-ak-surface p-…`) on page level → add `ak-card` and drop their own shadow/border/radius classes, so all cards share radius 20 + token shadow. Clickable ones also get `ak-card-hover`.
- Do not change modal/sheet containers (they keep the float shadow).
- At most one hero card per screen; if a page shows a big total that is "the" number of that page (Cash closing expected cash, Udhar total), you MAY wrap it in `ak-iron ak-hero` (text inherits light colours). Report which pages you did.

## Step 6. Check
- `npm run theme:lint`: AFTER table. Must be 0 for: glow shadows, `shadow-lg/xl/2xl`, `rounded-3xl`, `uppercase`, `tracking-wide*`, `font-black`, gradients outside the hero, green/blue fills on buttons/links, white text on amber/emerald. `font-mono` only on codes (list remaining count). Tiny text and alerts stay for later phases (report counts).
- `npm run build` (+ i18n check) and `node src/theme/contrast.mjs` pass.
- Look at these screens at 375px and 1280px, light and dark, in Marathi: Today, Members, Attendance, Payments (open the collect form), Udhar, POS, Member portal (owner preview), Settings, Trainers, Login. Each must have exactly one red main action, no green buttons, consistent cards. Paste a one-line verdict per screen. If the browser tool is blocked, say so plainly and rely on the lint.

## Out of scope: write under "Needs follow-up"
Page redesigns (08-15), replacing alerts (08-15), tiny text (16), new components, colour changes to the theme itself.

## Before you finish
1. Paste the BEFORE and AFTER lint tables, the build result and the contrast result.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 07C, commits, what changed, how to run `theme:lint`/`theme-fix`, remaining counts, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
