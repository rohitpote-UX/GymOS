# PHASE 13: Money pages: Udhar, Payments, Expenses, Cash closing, Reports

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
10. Look and feel: follow `docs/antigravity/THEME.md` ("Iron & Signal": tokens only, one red main action per screen, green only for paid/received, `.ak-card` cards, hero card only for the key number, sentence case, `npm run theme:lint` clean for the files you touch).

## Start
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-13` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [SEEN] Udhar page: title "Pending Payments / बाकी रक्कम (Udhar)" mixes languages; 4 tall tiles before the list. [PROVEN] PendingPayments and Reports have 0 t() calls; CashClosing, Expenses have 2 each.
- [PROVEN] /api/pending-payments made 45 queries for a handful of rows before Phase 4 (backfill + N+1). Re-measure after Phase 4; fix only if > 15.
- Phase 4 provides dues and cash summary; Phase 9 provides the take-fee flow. Do not rebuild them.
- `Reports.tsx` 1,029 lines, `PendingPayments.tsx` 1,224.

## Files you may change
`PendingPayments.tsx`, `Payments.tsx`, `Expenses.tsx`, `CashClosing.tsx`, `Reports.tsx`, `Profitability.tsx` (each → its own folder if > 350 lines), `ReportController.php`, `ExpenseController.php` (recurring only), migration for recurring expenses, tests.

## Steps
1. **Money** hub tab: HisaabStrip (today in / out / in drawer) + 4 tiles: Take fee, Udhar, Expense, Close day. Below: today's entries.
2. Udhar: total to collect, tabs Overdue/Soon/All, row = name, amount, "8 days late", Remind + Take fee. Aging and discount views kept under "More".
3. Expense: amount first, category icons (Rent, Salary, Light bill, Repair, Other), photo of bill optional, "Repeat every month" creates next month's draft in the worklist.
4. Close day in 3 steps: count notes (₹500×__, 200, 100, 50, 20, 10 + coins) → compare with expected → reason if different → done; share summary on WhatsApp to owner. Per-staff cash.
5. Reports: start with 5 questions as cards: How much did I earn? Who has not paid? Who is leaving? Which plan sells? Which staff collected? Each opens one simple chart + list + CSV. Every old report stays under "All reports". Lightweight inline SVG charts, no chart library. GST summary only if enabled.
6. Profitability: same data, plain words ("Profit", "Cost"), explanation line.

## Done when
Numbers equal the API; every string translated; works at 360px; CSV exports unchanged (tests).

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
