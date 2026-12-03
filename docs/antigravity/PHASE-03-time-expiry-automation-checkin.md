# PHASE 03: Indian time, correct expiry, working nightly jobs, safe public check-in

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 1-3 Dec 2026 up to commit 0e3338a (end of Phase 02): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds, skip that step and say so.
5. Tenant safety: every query on gym data goes through the gym scope. In commands, jobs and public endpoints there is no logged-in user, so the scope matches NOTHING (fail-closed): wrap per-gym work in `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr, using the default-value form of t(). Server messages that members see must stay short and plain.
8. No new dependency. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `backend/app/Services/RazorpayService.php` must exist (Phase 02 merged). If not, stop and say "Phase 02 is not merged".
- `git switch main` and `git switch -c improve/phase-03`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits (one per step is good).

## Goal
Dates follow Indian time. A membership works up to and including its last day, then expires by itself. Freezes end by themselves. The nightly automation really runs for every gym and builds the "who to call today" list. The public QR page reveals nothing about members.

## Already checked (do not redo)
Proven with a temporary test (deleted):
- [PROVEN] The nightly jobs do nothing. `routes/console.php` queries `MemberMembership`, `Member`, `AttendanceLog` without gym context; the fail-closed `BelongsToGym` scope adds `1 = 0`. After running all scheduled callbacks, a membership that ended 3 days ago stayed `active` and 0 action items were created.
- [PROVEN] A member is refused on the LAST valid day: `end_date` is a `date` cast (midnight), so `$end_date->isPast()` is already true during that day. Message seen: "Your membership expired on 2026-12-01" on 2026-12-01.
- [PROVEN] POST /api/self-check-in/verify-member with phone `abc` or `7` matched real members and returned their names. Cause: non-digits are stripped to "" or "7", then `LIKE '%'` / `LIKE '%7'`. When the member is not checked in yet, the response also contains `raw_phone`.
- [PROVEN] GET /api/self-check-in/resolve/{gymId}/{branchId} with NUMERIC ids works, so anyone can walk through every gym and branch and get a valid QR token.
Read in code:
- [READ] `config/app.php` line ~68 is `'timezone' => 'UTC'` (ignores `APP_TIMEZONE`, which `.env.production.example` sets to Asia/Kolkata). Before 5:30 am IST, "today" is still yesterday: early check-ins, payments and "already checked in today" use the wrong date.
- [READ] Same last-day bug in: `AttendanceController` ~87 (`checkIn`) and ~160 (`qrCheckIn`, uses diffInDays, so it is correct there), `SelfCheckInController` ~307, ~325, ~454 (`confirm`), ~710 (`scanMemberPass`), `MemberPortalController` ~117 (days remaining; check it).
- [READ] `Member::activeMembership()` keeps only `status = active`. Freezing sets `status = frozen`, so a frozen member looks like "no membership" and every later `status === 'frozen'` check on `activeMembership` is dead code. A renewal that starts in the future is also picked as "active" today (it only checks `end_date >= today`, not `start_date <= today`).
- [READ] End date is `start + duration_days`, so a 30-day plan gives 31 days. Places: `MemberController` ~136, `MemberMembershipController` ~59, `PaymentController` ~132, `LeadController` ~263. Phase 04 will move all sales into one service; in this phase only ADD the helper and use it in these four lines.
- [READ] Freeze never ends by itself, even though the requested days are stored in `member_membership_freezes.days`. `unfreeze` (`MemberMembershipController` ~310-345) can add more days than the plan allows.
- [READ] `members.status` (enum active, inactive, expired, frozen) is set to `active` and never changed afterwards. Dashboards count "active members" from it (`OwnerDashboardController` ~73, `DashboardController` ~34, `ReportController` ~280, `ActionCenterController`), so the numbers are inflated.
- [READ] Open check-ins are never closed, so "inside now" grows forever and the next day's duplicate check is fooled only by date.
- [READ] `attendance_logs.method` is an enum (`front_desk, qr_scan, biometric, manual`), but code writes `qr_self_check_in` (SelfCheckIn confirm) and `turnstile_qr` (scanMemberPass). SQLite accepts it; MySQL would reject it.
- [READ] `action_items` has: gym_id, branch_id, type, severity, title, description, reference_type, reference_id, metadata (json), assigned_to_user_id, status (string), due_date, resolved_at, resolved_by_user_id, resolution_notes. Index (gym_id, type, status).
- [READ] Existing check-in tests (`SmartGymQrCheckInTest`, `GymQrSelfCheckInTest`) use 10-digit phones and the slugs `ironcore`/`MAIN`, so the stricter lookup should keep them green. Phase 02's visitor-pass code is in the same controller: do not touch the visitor methods.

## Files you may change
`config/app.php` (timezone line only), `routes/console.php`, `app/Console/Commands/*` (new), `app/Services/WorklistService.php` (new), `app/Models/MemberMembership.php`, `app/Models/Member.php` (only `activeMembership` and a new `currentMembership` relation/helpers), `app/Http/Controllers/Api/SelfCheckInController.php` (only resolveBySlug, info, verifyMember, confirm, scanMemberPass), `AttendanceController.php`, `MemberMembershipController.php` (freeze, unfreeze, and the end-date line), `MemberController.php`, `PaymentController.php`, `LeadController.php` (only the end-date line in each), `MemberPortalController.php` (days-remaining only), `routes/api.php` (throttle values only), new migrations, `tests/Feature/LifecycleAutomationTest.php` (new), `tests/Feature/PublicCheckInPrivacyTest.php` (new), and existing tests only where a date expectation changes (explain each).
Frontend: none in this phase, except if a check-in screen breaks because a response field was renamed; then add the field back instead.

## Step 1. Timezone
- `config/app.php`: `'timezone' => env('APP_TIMEZONE', 'Asia/Kolkata')`. Add `APP_TIMEZONE=Asia/Kolkata` to `.env.example`.
- Existing datetime rows were written as UTC. Add command `app:shift-utc-to-ist {--apply}`: dry run by default, prints per table how many rows it would shift by +5:30 (attendance_logs.check_in_at/check_out_at, payments.created_at, …). Do NOT run it with `--apply`. Date-only columns (start_date, end_date, payment_date, due_date) are not shifted.
- Write in the report: "Production DB rows before this change are UTC; run the command once, after a backup."

## Step 2. One definition of "valid today"
In `MemberMembership`:
- `scopeCoveringDate($q, $date)`: `status in (active, frozen)` and `start_date <= date <= end_date` (compare DATES, use `whereDate` or date strings).
- `isValidOn(?CarbonInterface $date = null): bool`: status `active` and `start_date <= date <= end_date`, by date only (`toDateString()` comparison). `frozen` is not valid.
- `daysLeft(?date)`: whole days from today to end_date inclusive of today (end today = 0 days left but still valid), never negative.
- `static endDateFor(CarbonInterface $start, int $durationDays): Carbon` = start + durationDays − 1 day. Use it in the four lines listed above. Old rows are never changed.
In `Member`:
- `activeMembership()`: the membership covering today with status active; if several, the one ending last. Keep the relation name and return type (many callers eager-load it).
- `currentMembership()`: the one covering today including frozen; `nextMembership()`: the nearest future one. Use these for display and for the "frozen" messages.
Replace EVERY membership `end_date->isPast()` validity check listed above with `isValidOn()`. Leave invoice/due-date logic alone (Phase 04).

## Step 3. Freeze rules
- Freeze: store the planned end date on the membership (`freeze_end_date` = start + days − 1; the column exists). Refuse if the membership is not valid today.
- Unfreeze (manual or automatic): frozen days = days from freeze start to today (minimum 1), capped so total `freeze_days_used` never exceeds the plan's max (default 60). End date moves forward by exactly those days. Close the open freeze row with the real days.
- Put the logic in ONE method `MemberMembership::endFreeze(CarbonInterface $on, ?User $by)` used by the controller and the nightly command.

## Step 4. Nightly commands (in `app/Console/Commands`)
Each command loops `Gym::whereIn('status', ['active','trial'])` (skip suspended and soft-deleted), runs the gym's work inside `CurrentGym::run($gym, …)` and a try/catch per gym (one broken gym must not stop the others; log the error and continue), and prints a one-line summary per gym. All are safe to run many times a day.
1. `gym:expire-memberships`: memberships with status active and `end_date < today` → `expired`. Then recompute each touched member's `status`: `frozen` if the current membership is frozen, `active` if one is valid today or starts in the future (pre-paid), else `expired`. Never change a member whose status is `inactive` (manually set).
2. `gym:end-freezes`: frozen memberships whose `freeze_end_date < today` → `endFreeze()`.
3. `gym:close-open-attendance`: check-ins from before today with no check-out → `check_out_at` = 23:59:59 of that day, notes "Auto check-out". (Optional setting `auto_checkout_hours`, default off; do not build UI.)
4. `gym:build-worklist`: calls `WorklistService::build($gym)`.
Schedule in `routes/console.php` (replace the two closures, keep the sanctum prune): expire 00:05, freezes 00:10, close attendance 00:15, worklist 06:00, all `->timezone('Asia/Kolkata')->withoutOverlapping()->onOneServer()`. Write in the report that production needs `php artisan schedule:run` every minute (cron) or `schedule:work`, and that `deploy/docker-compose.yml` has no scheduler yet (Phase 17).

## Step 5. WorklistService (the "who to call today" list)
One method per type, each `firstOrCreate`-style on (gym_id, type, reference_type, reference_id, status=pending) so reruns never duplicate:
| type | rule | severity | due_date |
|---|---|---|---|
| `expiring_membership` | valid membership ending in 0-7 days, no future renewal | warning | end_date |
| `expired_membership` | expired 1-30 days ago, no newer membership | critical (≤7 days), warning after | today |
| `absent_member` | valid today, last check-in 7+ days ago (or never, and joined 7+ days ago) | warning | today |
| `dues_overdue` | invoice with balance > 0 and due_date < today, not cancelled | critical | due_date |
| `birthday_today` | member with dob month-day = today, status active | info | today |
| `lead_followup` | lead not converted/lost whose `leads.followup_date` ≤ today, or `new` and older than 24 h ([READ] the column exists in migration `0001_01_01_000007` ~187; confirm the status names with grep in LeadController) | warning | today |
- `title` short and plain, in English for now, with the member name and amount/date (UI translates later). `metadata` holds member_id, phone, amount/end_date so the list needs no extra queries.
- Auto-resolve: any pending item of these types whose reason is gone (renewed, paid, checked in, converted) → `status=resolved`, `resolved_at=now`, `resolution_notes='Auto-closed: <reason>'`. Never touch items created by a person (types not in this table).
- Branch: use the member's primary_branch_id.
- Leave the old item types created by the old closures (`inactive_member`) as they are; the new type replaces it going forward.

## Step 6. Safe public check-in
- `resolveBySlug`: look up the gym by exact `slug` only, branch by exact `code` (case-insensitive) only. Remove the numeric id paths and the "normalised name" fallback. If the branch code is unknown, 404 (do NOT fall back to the primary branch).
- `verifyMember` input: accept either exactly 10 digits after removing spaces, `+91` or a leading 0, or an exact `member_code` (case-insensitive). Anything else → 422 "Enter your 10-digit mobile number or Member ID." Match phone by its last 10 digits with `=` on a normalised value (no LIKE). If several members share the phone, ask for the Member ID (422 with a plain message), never pick one.
- Response for a found member: `first_name` only, masked phone (`98•••••210`), plan name, end date, days left, dues warning, confirmation token. Remove `raw_phone`, full name and member id from public responses. Not found, inactive, expired or blocked: same response shape with a plain message; do not say whether the number exists ("We could not check you in. Please see the front desk.") except for expired/frozen/dues, which the member needs to know and which only happen after an exact match.
- Use `isValidOn()` everywhere here. On the last day add `"last_day": true` and a message "Today is the last day of your membership." Frozen → "Your membership is on hold until <date>."
- Throttle: verify-member 10/min and confirm 10/min per IP (route middleware); `info` and `resolve` stay 60/min.
- `scanMemberPass` and `AttendanceController::checkIn`/`qrCheckIn`: if the membership is not valid today, return 422 with `reason` (`expired|frozen|none|not_started`) and the member's first name, unless the request sends `override: true` with a `reason_note`; overrides are allowed for `attendance.record` and are audit-logged (`attendance.override`). Keep today's response fields for the success path.
- Migration: change `attendance_logs.method` to `string(30)` (keep existing values).

## Step 7. Tests
`LifecycleAutomationTest` (use `$this->travelTo()` for dates; two gyms in every automation test):
1. Valid on start day, on the last day, refused the day after (self check-in, staff check-in, scan).
2. Future-dated renewal does not make today valid; current one still shown.
3. `endDateFor(2026-01-01, 30)` = 2026-01-30.
4. Check-in at 04:30 IST counts as today, and "already checked in today" works across 23:59 → 00:01.
5. `gym:expire-memberships` expires only past ones, sets member status, ignores `inactive` members, and does it for both gyms separately.
6. Freeze 10 days → nightly job ends it on day 11 and moves end date by 10; manual unfreeze after 3 days moves it by 3; cap at plan max.
7. `gym:build-worklist` creates each type once, running twice makes no duplicates, renewing auto-resolves `expiring_membership`, paying auto-resolves `dues_overdue`; gym A items never mention gym B members.
8. One failing gym (force an exception) does not stop the next gym.
9. Open attendance from yesterday is closed at 23:59:59.
`PublicCheckInPrivacyTest`:
1. `abc`, `7`, `98765` (short), `%` → 422, no name in the response.
2. Numeric gym/branch ids in resolve → 404.
3. Unknown branch code → 404 (no primary-branch fallback).
4. A found member's response has no `raw_phone`, no last name, phone masked.
5. Two members with one phone → asks for Member ID.
6. 11th verify request in a minute → 429.

## Done when
- `cd backend && php artisan test`: all old and new tests pass (paste the summary line). Any changed old expectation is listed with the reason.
- `php artisan schedule:list` shows the 5 jobs in Asia/Kolkata.
- On a COPY of the database (never `database/database.sqlite` itself): run the four commands once and paste their summaries; run `app:shift-utc-to-ist` without `--apply` and paste the counts.
- `grep -rn "end_date->isPast()\|end_date && \$.*->end_date->isPast" backend/app` → nothing.
- The member-facing messages are short plain sentences.

## Out of scope: write under "Needs follow-up"
Money and invoice dates (04), sending reminders from the worklist (12), showing the worklist on a Today screen (07), camera scanner and rotating passes (10).

## Before you finish
1. Paste the real result lines of the test run (and the build, if you touched the frontend). If something fails, fix it or report it; never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new commands/services and how to run them, test result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
