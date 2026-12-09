# PHASE 21: Review Phase 17's out-of-list backend changes; dashboards under 300 ms

You are working on **Gym Business OS** (Laravel 12 API in `backend/`, React 19 PWA in `frontend/`; en, hi, mr). Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Read only the files named here; grep before opening anything over 400 lines. Never open lock files, vendor, node_modules, dist, locale JSON or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". Anything else that must change goes under "Files outside the list" in the report.
3. Do not remove any feature, route or API field. Responses must stay identical (compare JSON before/after on the scratch DB; only tie order may differ, and say so).
4. "Already checked" facts were verified on 9 Dec 2026 against `improve/phase-20` (d090bb9). [PROVEN] = run. [READ] = read only.
5. Tenant safety: every query on gym data goes through the gym scope. Never take gym_id from the client.
6. Migrations are additive (new files only, never edit an old one from now on), work on SQLite and MySQL 8, have a down(). Never run `migrate:fresh` or seeders on the developer's DB; speed work uses the scratch MariaDB (5,006 members / 100k visits).
7. No new dependency. Never print or store real keys or passwords.

## Start
`git status` clean; `git switch -c improve/phase-21` from `improve/phase-20` (Phases 17–20 are pushed, not merged). Read the Phase 17–20 entries in PROGRESS.md.

## Already checked (do not redo)
- [READ] Phase 17 (`improve/phase-17`, spec allowed `deploy/*`, CI, seeders guard, README, `bootstrap/app.php`, e2e, config) changed 28 backend files outside its list: controllers and services for speed (`whereDate` → `whereOnDate`), `ReminderService` (paging, Carbon 3 day fix), `ReportController`, `CashSummaryService`/`CashClosingController`, `Member`/`MemberMembership` scopes, and edits to 5 existing migrations (MySQL index name length, down() order). Phase 18 then moved every remaining `whereDate` to `whereOnDate`.
- [PROVEN] Phase 18 timings (median/p95 ms, scratch MariaDB): owner dashboard and dashboard ~115–175 / 340–480, action center 148/266. Target p95 < 300.
- [PROVEN] Phase 20: full suite passes on SQLite and MariaDB (265).

## Files you may change
`backend/app/**`, `backend/database/migrations/*` (new files only), `backend/tests/**`, `docs/antigravity/PROGRESS.md`.

## Steps
1. Review: diff Phase 17's out-of-list backend changes against its base. For each file say "ok" or what is wrong. Look for: changed results (counts, dates, IST day edges), gym scope lost, Carbon 3 float days, reminder paging skipping or repeating members, cash closing totals, edited migrations that would break a database already migrated with the old version. Fix real problems, each with a test that fails before the fix.
2. Speed: profile `GET /api/owner-dashboard`, `/api/dashboard`, `/api/action-center` (25 runs, median/p95, top SQL) as owner on the scratch DB. Fix the biggest costs (query shape, missing index via a new migration, repeated queries). Compare JSON before/after.
3. Report numbers before → after.

## Done when
Every out-of-list file has a verdict; real problems fixed with tests; the three endpoints p95 < 300 ms on the scratch DB (or the remaining cost explained); suite green on SQLite and MariaDB.

## Before you finish
1. `php artisan test` (SQLite and MariaDB), `npm run build`, `npx playwright test -c e2e`; paste result lines.
2. PROGRESS.md entry, at most 12 lines: verdicts, fixes, numbers, Not executed, Needs follow-up.
3. Stop. Do not start the next phase.

## Only a human can do
Push; watch CI; merge Phases 17 → 21 in order.
