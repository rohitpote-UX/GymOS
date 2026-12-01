# PHASE 07: Simple Mode navigation and the "Today" home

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-07` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
A person who can use WhatsApp can run the gym. Nothing is removed; advanced pages move one tap away.

## Already checked (do not redo)
- [READ] `src/config/navigationConfig.ts`: 8 groups, about 28 destinations, filtered by role and module (`getFilteredNavigation`). The phone bottom bar in Layout.tsx is hardcoded and ignores both.
- [SEEN] The phone dashboard repeats Add/Attendance/Collect three times (header, quick actions, ⚡ menu), and KPIs push the work below the fold. 4 header icons compete with the gym name.
- Phase 6 gives the kit. Phase 3 fills the worklist (action_items). Phase 4 gives one dues number and a cash summary.

## Files you may change
`src/components/Layout.tsx` (split into `components/shell/*`), `src/config/navigationConfig.ts`, `src/components/QuickActionsModal.tsx`, `GlobalSearchModal.tsx` (style only), `src/pages/Dashboard.tsx` → `src/pages/today/*`, `src/context/UiModeContext.tsx` (new), `src/App.tsx` (routes), `backend/app/Http/Controllers/Api/TodayController.php` (new) + its one route, `tests/Feature/TodayTest.php`.

## Steps
1. Bottom bar (phone) / left rail (desktop), generated from filtered navigation, 5 items max, icon + one word:
   Owner/Manager: Today, Members, ⊕, Money, More. Front desk: Check-in, Members, ⊕, Money, More. Trainer: My members, Check-in, Workouts, More. Accountant: Money, Expenses, Reports, More. Inventory: Sell, Stock, Purchases, More. Member: Today, Pass, Progress, Pay, More.
2. "More" = icon grid grouped in 4 plain groups (Gym, Money, Shop, Grow) with search. Simple Mode (default ON for new users; toggle in More, stored per user) hides: AI Advisor, Profitability, Purchases, Branch matrix, Reports detail, WhatsApp templates. They stay reachable by search and when the toggle is off.
3. ⊕ sheet: 4 big tiles only: New member, Take fee, Check-in, Expense. (Sell appears only if pos_inventory is on.)
4. Header: gym name + branch (tap to switch), search, avatar (language, theme, logout inside). Offline state = thin amber bar, never blocking.
5. Today page, top to bottom: HisaabStrip ("Today ₹X collected", cash/UPI split) → **Do now** worklist, max 5 cards, each = person + reason + amount + ONE button (Remind / Take fee / Call / Mark done) with swipe or tap to finish → "Inside now 23" → more numbers behind "See all". Old dashboard blocks (period filter, profit formula, branch matrix) move unchanged in meaning to `/business` under More.
6. `GET /today`: one request, ≤ 8 queries, role-aware (trainer sees only own members, front desk sees no profit). Cache 30 s per user+branch.
7. New gym (0 members): Today becomes 3 steps: add plan → add member → print QR.

## Done when
From Today: take a fee in ≤ 3 taps + amount; check-in ≤ 2 taps. Test every role at 375px and 1280px, hi/mr/en. Navigation tests (`NavigationAndModuleConfigurationTest`) and the build pass.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
