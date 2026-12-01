# PHASE 03: Indian time, expiry, nightly jobs, safe public check-in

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-03` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
Dates are right in India, memberships expire on their own, the nightly automation really runs, and the public QR page leaks nothing.

## Already checked (do not redo)
- [PROVEN] The scheduler does nothing: routes/console.php queries tenant models with no gym context; the fail-closed `BelongsToGym` scope adds `1=0`. After running all callbacks an expired membership stayed "active" and 0 action items were created.
- [PROVEN] A member is refused on the LAST valid day: code uses `$end_date->isPast()` (midnight today is past). Same check in `SelfCheckInController` (verifyMember, confirm, scanMemberPass) and `AttendanceController::checkIn`.
- [PROVEN] POST /self-check-in/verify-member with phone "abc" or "7" matches a real member and returns a name (empty digits become LIKE '%'). When not already checked in, the code also returns `raw_phone`. Numeric ids work in /resolve/{gymId}/{branchId}, so anyone can enumerate gyms.
- [READ] `config/app.php` line 68 hardcodes 'UTC' and ignores APP_TIMEZONE; before 5:30 am IST "today" is yesterday, so early check-ins and cash fall on the wrong date.
- [READ] Freeze never ends by itself even though days are stored; `unfreeze` can exceed the plan's max days. `$startDate->addDays(duration)` makes a 30-day plan 31 days inclusive. `members.status` is never moved off "active". `attendance_logs` open check-ins never close.
- [READ] `deploy/docker-compose.yml` has a queue worker but no scheduler process.

## Files you may change
`config/app.php` (timezone line), `routes/console.php`, `app/Console/Commands/*` (new), `app/Models/MemberMembership.php`, `app/Models/Member.php` (activeMembership only), `SelfCheckInController.php` (not the visitor methods), `AttendanceController.php`, `MemberMembershipController.php` (freeze/unfreeze only), one migration, `tests/Feature/LifecycleAutomationTest.php` (new).

## Steps
1. `'timezone' => env('APP_TIMEZONE','Asia/Kolkata')`. Document in the phase report that existing rows were stored in UTC; provide an optional, dry-run-by-default artisan command `app:shift-utc-to-ist` for production data. Do not run it.
2. Add `MemberMembership::isValidOn(?Carbon $date=null)`: status active AND start_date <= date <= end_date (date compare). Replace every isPast() membership check. A future-dated renewal must not hide the current membership: `activeMembership` picks the one covering today, else the nearest future one for display only.
3. End date rule: end = start + duration_days − 1. Put it in ONE helper `MemberMembership::endDateFor()`. Use it for new sales only; never touch old rows. (Phase 4 will call it from the sale service; here only add it and its test.)
4. Commands, each looping gyms with `CurrentGym::run($gym, …)`: `gym:expire-memberships` (also sets member.status expired/active), `gym:end-freezes` (auto unfreeze at freeze_start+days, cap at plan max), `gym:close-open-attendance` (23:59, mark auto), `gym:build-worklist` (expiring 7 days, expired 1-30 days, absent 7+ days with a valid membership, dues overdue, birthdays today, enquiries needing follow-up). firstOrCreate so reruns never duplicate; auto-resolve items whose reason is gone.
5. Schedule all in Asia/Kolkata with `withoutOverlapping()`. Add a `scheduler` service note to the phase report (file is changed in Phase 17).
6. Public check-in: require 10 digits (after stripping) or an exact member_code; exact `phone` match on last 10 digits; trainer/front desk data never returned. Response shows first name + masked phone only; delete raw_phone; remove numeric-id lookup in resolve; same generic message for unknown/blocked; throttle 10/min per IP+token. Store phones as last-10 digits going forward.
7. `scanMemberPass` and `qrCheckIn`: use isValidOn; for expired/frozen return a clear 422 unless staff sends `override=true` (permission attendance.record), which is audit-logged.

## Done when
Tests cover: last day allowed, day after refused, early-morning IST date, scheduler creates items for two gyms separately, short/alpha phone returns 404. Full suite passes.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
