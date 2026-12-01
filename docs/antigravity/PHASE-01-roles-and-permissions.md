# PHASE 01: Enforce roles on the server (security, must go first)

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-01` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
Today the server checks login, gym and branch but almost never the ROLE. Menus hide pages; the API does not. Add real permission checks without changing what each role legitimately does.

## Already checked (do not redo)
- [PROVEN with a temporary test, since deleted]
  - A `member` login gets 200 on GET /api/members, /payments, /staff, /settings, /reports/monthly, /owner-dashboard, /audit-logs, and can PUT /api/members/{any}.
  - A `trainer` can read /api/reports/monthly and POST /api/expenses.
  - A `front_desk` user can PUT /api/staff/{self} with role=gym_owner and becomes owner; can reset the owner's password; can PUT /api/settings.
  - A member login with no matching member record receives the FIRST member's private profile (ICF-0001).
- [READ] `User::hasPermission()` and `User::defaultPermissions()` exist in `app/Models/User.php` (~120-210) but `hasPermission` is never called anywhere.
- [READ] The role string `receptionist` is used in tests, FinanceService and the frontend, but has NO constant and returns [] from defaultPermissions. Treat `receptionist` as an alias of `front_desk` or receptionists will be locked out.
- Tenant isolation between gyms is well covered (`TenancyIsolationTest`) and passes. Do not re-audit it.

## Files you may change
`backend/app/Models/User.php`, `backend/app/Http/Middleware/EnsurePermission.php` (new), `backend/app/Http/Middleware/EnsureStaff.php` (new), `backend/bootstrap/app.php` (aliases only), `backend/routes/api.php`, `backend/app/Http/Controllers/Api/StaffController.php`, `.../MemberPortalController.php` (only `resolveMember`, lines ~37-66), `.../BillingController.php` (no logic edits; routes only), `backend/tests/Feature/RolePermissionTest.php` (new), and an existing test only if it relied on the hole (explain each such edit).

## Steps
1. `permission:a|b` middleware: passes if the user has ANY listed permission; else 403 JSON `{code:'forbidden', message:…}`. `staff` middleware: blocks role `member` with 403.
2. Split section 4 of `routes/api.php` (line ~140 onward; the big `['auth:sanctum','gym','branch']` group) into: (a) `/member-portal/*` and `/support-tickets*`: any logged-in role; (b) everything else: `staff`.
3. Add permissions to routes. Reads use `.view`, writes use `.manage`/`.record`:
   members, payments (record/view), refunds and invoice cancel (owner, branch_manager), expenses, reports.* (reports.financial; attendance report uses reports.attendance), cash, leads, attendance, trainers, workouts/diet, inventory/products/suppliers/pos, profitability.view, branches (manage = owner only), staff (manage = owner only, view = branch_manager), settings PUT and modules/logo (settings.edit/branding.edit), billing order/verify (billing.manage), audit-logs (owner only), whatsapp and ai-advisor (owner, branch_manager; whatsapp send also front_desk), owner-dashboard (owner, branch_manager), dashboard (staff). GET /settings, /branches, /membership-plans, /trainers stay open to all staff because many screens load them.
   POS: the app lets front_desk sell. Add `pos.view`,`pos.sell`, `products.view` to front_desk and owner; `inventory.*`,`products.*`,`suppliers.*`,`pos.*`,`profitability.view` to owner and branch_manager. Owner already passes everything.
4. StaffController: only owner may create/update/delete staff; nobody may change their own role; `gym_owner` is not assignable; the owner account's password/role/is_active cannot be changed through this endpoint by anyone else; every branch id must belong to `CurrentGym::id()` (the current `exists:branches,id` rule accepts other gyms' branches); allow roles accountant and inventory_manager to be created; exclude `member` users from index; revoke all tokens when a password changes or is_active becomes false.
5. `resolveMember`: role member → must match its own record by `user_id` if the column exists, else by exact phone within the gym (never by NULL email/phone); no match → 404 with a clear message. Staff preview requires `members.view` AND an explicit member_id. Remove the "first member" fallback. Trainer may preview only assigned members.
   Update the owner "portal preview" caller only if it breaks: the API should answer 422 "Choose a member"; the UI is handled in Phase 11.
6. Tests: one data-driven matrix (role × route × expected status) plus each PROVEN exploit above as a failing-then-passing test.

## Done when
Full `php artisan test` passes (128 existing + new). No controller business logic changed beyond the two listed.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
