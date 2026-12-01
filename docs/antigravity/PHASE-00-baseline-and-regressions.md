# PHASE 00: Safe baseline and fix regressions in the uncommitted work

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 1 Dec 2026 against commit 741ab3a plus the uncommitted frontend work: do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds because an earlier phase fixed it, skip that step and say so.
5. Tenant safety: every new query on gym data goes through the gym scope. Outside a request use `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr. From Phase 5 on, add keys with `node frontend/scripts/i18n.mjs add`. Before that, use the default-value form of t().
8. No new dependency unless this prompt names it. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-00` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
36 frontend files have uncommitted theme/responsive changes. They build. Save them, then fix the problems they introduced. Nothing else.

## Already checked (do not redo)
- [PROVEN] `npm run build` and `tsc -b` pass on the uncommitted tree. Backend: 128 tests, 675 assertions pass (~57 s).
- [SEEN] The light/dark conversion of WorkoutPlans, Settings, Dashboard, PendingPayments and the member portal looks right at 375px. Do not re-audit theme colours.
- [READ] Regressions and nearby bugs, with exact places:
  1. `src/pages/Dashboard.tsx` lines ~167, ~496 and `src/components/Layout.tsx` ~733: "Collect Fee"/"Fees" were moved from `/payments` to `/pending-payments`, where a fresh fee or renewal cannot be taken. Lines ~364 and ~433 are "view dues" links: those are correct, leave them.
  2. `src/index.css` `@layer base` input rule (~98): lost `min-height:44px`, padding and border width. Buttons dropped to 40px on phones (~233, ~270).
  3. `src/components/Layout.tsx` ~598: trainer bottom bar lost Attendance.
  4. `src/pages/PendingPayments.tsx` ~582 and ~714: `setReminderLang(inv.member ? 'mr' : 'en')` always picks Marathi.
  5. `src/pages/Dashboard.tsx` ~73: `loading` is never rendered, so owners see ₹0 and a green "all clear" for seconds ([SEEN] live).
  6. `src/pages/Dashboard.tsx` ~244: prints "undefined → undefined"; the API returns `date_range.from/to`, not `from/to` ([SEEN] live).
  7. Setup guide is now 6th on the page and collapsed on phones.

## Files you may change
`frontend/src/pages/Dashboard.tsx`, `frontend/src/pages/PendingPayments.tsx`, `frontend/src/components/Layout.tsx`, `frontend/src/index.css`, `.gitattributes` (new).

## Steps
1. `git switch -c improve/phase-00`. Add `.gitattributes` with `* text=auto eol=lf`. Commit the existing work plus `docs/antigravity/` as it is: `chore: responsive and light theme baseline`. Do not run a formatter or renormalize files.
2. Collect Fee buttons and the Fees tab go to `/payments?action=new` (Payments.tsx already reads `action=new`).
3. In the base rule restore `min-height:44px; border-width:1px; border-style:solid; padding:.625rem .875rem`. Keep it inside `@layer base` without `!important` so utilities still win. Exclude checkbox, radio, range, file and color inputs. Buttons: 44px at every width.
4. Trainer bar: Workspace, Attendance, Members, Workouts. Diets stays in the menu.
5. Reminder language: `invoice.member?.language` if present, else `i18n.language`. The field does not exist on the API yet; use optional access.
6. Dashboard: if `loading && !data` show grey skeleton blocks in the same layout. Never show the all-clear card unless `data` exists.
7. Read `data.date_range?.from/to`; correct the TypeScript interface.
8. If the gym has 0 members, show the setup guide first and expanded; otherwise leave it where it is.

## Done when
- Build passes. At 375px: no horizontal scroll, every input and main button at least 44px high on Dashboard, Payments and PendingPayments.
- Slow 3G: dashboard never shows ₹0 or "all clear" before data arrives.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
