# PHASE 07C: Theme sweep: make every screen match, keep it clean and simple

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## The most important rule: keep it simple
The owner likes the current clean, simple look (Today page, sidebar, cards). This phase only REMOVES visual noise so older screens match it. It is a clean-up, not a redesign.
- Do NOT add new components, sections, animations, gradients, illustrations, icons, badges, shadows, borders or colours.
- Do NOT change layouts, spacing systems, text, flows, logic, data loading, routes or translations.
- When in doubt, choose the plainer option, or leave the line as it is and list it under "Not changed".
- The result must look calmer and more uniform than before, never busier.

## Rules for this phase
1. Your memory is small (100k tokens). Read `docs/antigravity/THEME.md` first (short): it is the rulebook. Then read only what is named here. Before opening a file check its line count; over 400 lines, grep and read ranges. Never open package-lock.json, node_modules, dist or `src/locales/*.json`. Big pages (`MemberPortal.tsx` ~2.8k lines, `admin/AdminDashboard.tsx` ~3.2k, `Attendance.tsx`, `DietPlans.tsx`, `WorkoutPlans.tsx`) are changed with the scripts and small targeted edits, never read whole.
2. Change class names only, in `frontend/src`. Nothing else.
3. "Already checked" facts were verified on 4-6 Dec 2026: do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code.
4. No new dependency. Scripts are plain Node in `frontend/scripts/`.
5. Commit after each step; every commit must pass `npm run build`.

## Start
- `git status` must be clean. On `main`: `frontend/src/theme/tokens.css` contains `.ak-hero`, `docs/antigravity/THEME.md` exists, and `frontend/src/pages/members/MembersPage.tsx` exists (Phase 08 merged). If something is missing, stop and say which.
- `git switch main` and `git switch -c improve/phase-07c`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 8 lines.

## Goal
Every screen uses the same calm look as Today: graphite neutrals, one red main button per screen, green only for "paid / received", one card style, normal sentence-case text, readable numbers.

## Already checked (do not redo)
- [SEEN] Today, the sidebar, the bottom bar and Udhar already look right in light and dark, desktop and phone. They are the reference. Do not restyle them.
- [READ] Phase 08 rebuilt Members in `src/pages/members/` with the kit. Leave that folder alone unless the lint flags it.
- [READ] All hard-coded `[#hex]` colours are gone (0 left) and the Tailwind colour scales are remapped in `theme/palette.css`, so colour VALUES are already on-theme. The remaining problem is WHERE colours and effects are used.
- [PROVEN] Counts on 4 Dec, before Phase 08 (Members will now be lower; re-measure in step 1):
  | Pattern | Count | Rule |
  |---|---|---|
  | green fills `bg-(emerald|green)-(500|600|700)` | 294 | green is never a button |
  | blue/purple/teal fills `bg-(blue|sky|indigo|purple|teal)-(500|600|700)` | 63 | not for buttons |
  | coloured glow shadows `shadow-<colour>-<n>/<a>` | 83 | remove |
  | `shadow-lg/xl/2xl` | 180 | one soft card shadow |
  | `bg-gradient-to-*` | 9 | only the hero card |
  | `rounded-3xl` | 62 | cards 20px |
  | `uppercase` | 340 | sentence case |
  | `tracking-wide/wider/widest` | 198 | remove |
  | `font-black` | 272 | `font-extrabold` |
  | `font-mono` | 415 | only for codes, not amounts |
  | white text on amber/emerald fills | 16 | unreadable |
  | `alert(`/`confirm(`, tiny `text-[8-11px]` | 54, 802 | NOT in this phase |

## Files you may change
`frontend/src/pages/**/*.tsx` and `frontend/src/components/**/*.tsx` (class names only), `frontend/scripts/theme-lint.mjs` (new), `frontend/scripts/theme-fix.mjs` (new), `frontend/package.json` (one script line), `docs/antigravity/PROGRESS.md`.
Do NOT touch `src/theme/*`, `src/index.css`, `src/components/ui/*` (the kit), `src/components/shell/*`, `src/pages/today/*`, or `src/pages/members/*`.

## Step 1. Lint script (small)
`frontend/scripts/theme-lint.mjs`: counts the patterns in the table (plus `[#hex]`) across `src/**/*.tsx`, prints one table and the top 10 files. `--file <path>` prints the matching lines of one file with line numbers. `--strict` exits 1 if any pattern from step 4's "must be zero" list is above zero. Add `"theme:lint": "node scripts/theme-lint.mjs"` to package.json. Run it and paste the BEFORE table.

## Step 2. Automatic clean-up (`frontend/scripts/theme-fix.mjs`, dry run by default, `--apply` writes)
Only inside `className` strings and template literals. Skip the folders listed as "do not touch". Print a per-file summary.
1. Delete coloured glow shadows (`shadow-red-500/40`, `shadow-emerald-600/30`, `shadow-<colour>-<n>`).
2. `shadow-lg|xl|2xl`: overlays (class string also has `fixed`, `absolute`, `sticky` or `z-`) → `shadow-[var(--ak-shadow-float)]`; everything else → `shadow-[var(--ak-shadow-card)]`. `shadow-md` → `shadow-[var(--ak-shadow-card)]`.
3. `rounded-3xl` → `rounded-[1.25rem]`.
4. Delete `uppercase` and `tracking-wide`, `tracking-wider`, `tracking-widest`.
5. `font-black` → `font-extrabold`.
6. Gradients (`bg-gradient-to-*` with `from-`/`via-`/`to-`): replace with the plain `from-` colour as `bg-…`. List all 9 cases in the report.
Run dry, read the summary, `--apply`, build, look at two pages, commit "style: theme clean-up (automatic)".

## Step 3. Buttons: one red main action, green only for "paid" (by hand, file by file)
Use `npm run theme:lint -- --file <file>` to see the lines. Decide by the ELEMENT, not the colour:
- The main action of the screen or dialog (`<button>`, `<Link>`, `<a>`): Save, Collect, Add, Pay, Check in, Confirm → `bg-ak-red-solid hover:bg-ak-red-hover text-white`.
- Any other button → plain secondary: `bg-ak-surface border border-ak-line text-ak-ink hover:bg-ak-sunken`.
- Selected tab or chip → keep its current style if it is red or dark; if it is green/blue, use `bg-ak-ink text-ak-chalk`.
- Badges, dots, progress bars and amounts that mean paid, success or received → keep green, as a soft tint for badges (`bg-ak-green-tint text-ak-green`); dots and bars may stay solid green.
- Info badges → `bg-ak-info-tint text-ak-info`.
- The 16 "white text on amber/emerald" cases → the matching tint style with dark text.
Do not add icons, new buttons or new wrappers. Order (most used first): Attendance, Payments, PendingPayments, Pos, MemberPortal, Settings, Trainers, Purchases, Inventory, Leads, DietPlans, WorkoutPlans, Expenses, CashClosing, VisitorPasses, SelfCheckIn, Login, Staff, Branches, MembershipPlans, SupportTickets, Reports, Profitability, WhatsAppAutomation, ActionCenter, AiAdvisor, ExerciseLibrary, admin/*. Commit every 3-4 files. If memory gets heavy: commit, write "Step 3 done up to <file>" in PROGRESS.md, and continue in a new chat with this same prompt.

## Step 4. Numbers
- `font-mono` on amounts, counts and dates → remove `font-mono`, add `tabular-nums` if missing.
- Keep `font-mono` only for codes: member code, receipt/invoice/order number, pass code, UTR/reference, barcode.
- A line that shows `money(`, `formatCurrency(`, `₹`, `formatNumber(` or a count is an amount.

Must be zero after steps 2-4 (outside the do-not-touch folders): glow shadows, `shadow-lg/xl/2xl`, `rounded-3xl`, `uppercase`, `tracking-wide*`, `font-black`, gradients, green/blue fills on buttons and links, white text on amber/emerald.

## Step 5. Check
- `npm run theme:lint -- --strict` passes; paste the AFTER table (`font-mono` remaining = codes only; alerts and tiny text unchanged, just report them).
- `npm run build` (+ i18n check) and `node src/theme/contrast.mjs` pass.
- Look at Attendance, Payments (open the collect form), Udhar, POS, Member portal (owner preview), Settings, Trainers and Login at 375px and 1280px, light and dark, in Marathi. For each, one line: "one red main action, no green buttons, calm, same look as Today: yes/no". If anything looks busier than before, undo that change. If the browser tool is blocked, say so plainly and rely on the lint.

## Out of scope: write under "Needs follow-up"
Page redesigns (09-15), replacing alerts (09-15), tiny text (16), anything in the do-not-touch folders, any new visual element.

## Before you finish
1. Paste the BEFORE and AFTER lint tables, the build result and the contrast result.
2. Append to `docs/antigravity/PROGRESS.md`, at most 10 lines: phase 07C, commits, what changed, how to run `theme:lint` and `theme-fix`, remaining counts, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
