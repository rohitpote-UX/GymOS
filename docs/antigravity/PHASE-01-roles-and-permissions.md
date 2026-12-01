# PHASE 01: Enforce roles on the server (security, must go first)

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 1 Dec 2026 up to commit 63c8d81 (Phase 00, merged into main): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds because an earlier phase fixed it, skip that step and say so.
5. Tenant safety: every new query on gym data goes through the gym scope. Outside a request use `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr. From Phase 5 on, add keys with `node frontend/scripts/i18n.mjs add`. Before that, use the default-value form of t().
8. No new dependency unless this prompt names it. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean . Then `git switch main` and `git switch -c improve/phase-01`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
The server checks login, gym and branch, but almost never the ROLE. Menus hide pages; the API does not. Enforce permissions on the API without breaking any screen a role can use today.

## Already checked (do not redo)
Security holes:
- [PROVEN] Role `member` gets 200 on GET /api/members, /payments, /staff, /settings, /reports/monthly, /owner-dashboard, /audit-logs, and can PUT /api/members/{any id}.
- [PROVEN] Role `trainer` can GET /api/reports/monthly and POST /api/expenses.
- [PROVEN] Role `front_desk` can PUT /api/staff/{self} with role=gym_owner and becomes owner, can reset the owner's password, can PUT /api/settings.
- [PROVEN] A `member` login with no matching member record receives the first member's private profile.
- [READ] SupportTicketController index/show/addMessage/updateStatus have no role check: a member can read every ticket in the gym, internal notes included, and close them.
- [READ] GlobalSearchController returns payments, leads and products to any role. TrainerController::assignMember accepts any user of the gym as trainer.
- [READ] `test_25_unauthorized_refund_attempt_by_receptionist_blocked` in SmartFinanceAndUdharTest accepts 200, 201 or 403, so it proves nothing.

Existing pieces:
- `User::hasPermission()` (adds custom `permissions` to role defaults; owner and super_admin always pass) and `User::defaultPermissions()` are in `app/Models/User.php` ~120-210. hasPermission is never called.
- `receptionist` is used as a role string but has no constant and gets [] from defaultPermissions. Treat it exactly as front_desk.
- The big tenant group starts at `routes/api.php` ~142. Middleware aliases are in `bootstrap/app.php`. Errors are already returned as JSON.
- Gym-to-gym isolation is tested and passes. Do not audit it. Online payment verification is Phase 02. Do not touch it.

Traps (screens that would break; all from reading the frontend):
- MemberPortal calls GET /membership-plans, so members need that one read.
- Leads.tsx loads /leads, /membership-plans and /staff in ONE Promise.all: if /staff is 403 for front desk, the whole Leads page is empty.
- Payments.tsx loads /members and /membership-plans in one Promise.all; the accountant uses this page but has no `members.view`.
- Members.tsx loads /membership-plans and /trainers together, for trainers too. Pos.tsx and SupportTickets.tsx also load /members; SupportTickets already ignores a failure.
- App.tsx sends every staff role to `/` = Dashboard, which calls /owner-dashboard. Front desk, accountant and inventory manager would land on an error page.
- The owner's preview page `/portal` sends NO member_id, and test_15 and test_16 in SmartFinanceAndUdharTest do the same as owner. Keep the "first member" fallback for gym_owner and branch_manager only.
- Super admin impersonation uses an owner token, so it should keep working. Do not change it.

## Files you may change
Backend: `app/Models/User.php` (permission lists + receptionist alias), `app/Http/Middleware/EnsurePermission.php` (new), `app/Http/Middleware/EnsureStaff.php` (new), `bootstrap/app.php` (two aliases), `routes/api.php`; in `app/Http/Controllers/Api/`: `StaffController`, `SupportTicketController`, `GlobalSearchController`, `TrainerController` (assignMember validation only), `MemberPortalController` (only `resolveMember`, ~37-66); `tests/Feature/RolePermissionTest.php` (new), `tests/Feature/SmartFinanceAndUdharTest.php` (test_25 only).
Frontend: `src/App.tsx` (index route only). Plus `docs/antigravity/PROGRESS.md`. Nothing else.

## Step 1. Permission lists (User.php)
Owner passes everything. ADD these, remove nothing:
- branch_manager: members.freeze, payments.refund, attendance.manage, trainers.manage, inventory.view, inventory.manage, products.view, products.manage, suppliers.view, suppliers.manage, pos.view, pos.sell, pos.refund, profitability.view, dashboard.owner, actions.manage, support.manage, whatsapp.view, whatsapp.send, whatsapp.manage, ai.view
- front_desk (and receptionist): members.freeze, products.view, pos.view, pos.sell, actions.manage, support.manage, whatsapp.view, whatsapp.send
- accountant: members.view, plans.view, products.view, inventory.view, pos.view, pos.sell, actions.manage, support.manage
- inventory_manager: members.view, pos.sell, inventory.manage, actions.manage, support.manage
- trainer: plans.view, actions.manage, support.manage

`members.freeze` covers freeze, unfreeze, extend and cancel.

## Step 2. Middleware
- `permission:a|b`: pass if the user has ANY listed permission (Laravel splits middleware parameters on commas, so split on `|` yourself). Otherwise 403 `{"code":"forbidden","message":"..."}` in plain words.
- `staff`: role member gets the same 403.
- Order: auth:sanctum, gym, branch, staff, permission. Module checks stay where they are.

## Step 3. Routes
Open to every logged-in role of the gym, members included: `/member-portal/*`, `/support-tickets*`, GET /membership-plans.
Everything else in the tenant group gets `staff`, plus:

| Routes | Permission |
|---|---|
| GET /dashboard, /branches, /settings, /settings/modules, /search, /action-center | staff only |
| GET /owner-dashboard | dashboard.owner |
| POST /action-center, its assign and resolve | actions.manage |
| GET /staff | staff.view or leads.manage (see step 4) |
| GET /staff/{id}, staff create, update, delete | staff.manage (owner only by default) |
| GET /members, /members/{id}, qr-code | members.view |
| members create, update, delete, photo | members.manage |
| membership-plans create, show, update, delete | plans.manage (show: plans.view) |
| member-memberships/renew, memberships/renew | payments.record |
| member-memberships freeze, unfreeze, extend, cancel | members.freeze |
| GET exercises, foods, templates, workout-plans, diet-plans, exercise-library | staff only (keep the role checks already in those controllers) |
| writes: exercises, workout-plans, exercise-library | workouts.manage |
| writes: foods, diet-plans | diet.manage |
| GET /attendance*, qr-codes, visitor-passes | attendance.view |
| check-in, qr-check-in, check-out, scan-member-pass, visitor manual-register | attendance.record |
| attendance/qr-codes writes | attendance.manage |
| GET payments, invoices, pending-payments* | payments.view |
| POST payments, pending-payments collect and reminder | payments.record |
| payments refund, invoices cancel | payments.refund |
| cash-closings reads | cash.view or cash.manage |
| cash-closings close | cash.manage |
| expenses reads / writes | expenses.view / expenses.manage |
| reports/attendance | reports.attendance or reports.financial |
| all other reports and export | reports.financial |
| branches writes and show | branches.manage (show: branches.view) |
| GET trainers, pt-sessions, staff-leaves | trainers.view |
| POST staff-leaves | staff only (own request) |
| trainers assign-member, pt-sessions create, leave review, performance-report | trainers.manage |
| pt-sessions complete | trainers.manage or workouts.manage |
| trainer-portal/* | workouts.manage or trainers.manage |
| leads reads / writes | leads.view / leads.manage |
| GET products*, low-stock, expiring, movements | products.view or inventory.view |
| products writes / inventory adjust and transfers | products.manage / inventory.manage |
| suppliers and purchase-invoices reads / writes | suppliers.view / suppliers.manage |
| pos/orders reads | pos.view |
| pos/checkout / pos refund | pos.sell / pos.refund |
| profitability/* | profitability.view |
| whatsapp templates and logs / send / template update | whatsapp.view / whatsapp.send / whatsapp.manage |
| ai-advisor/* | ai.view |
| billing index, order, verify | billing.manage; keep the route names `billing.*` so an expired owner can still renew |
| settings PUT, modules PUT, logo | settings.edit or branding.edit |
| audit-logs | settings.edit |

The public `/whatsapp/webhook`, `/billing/webhook`, `/self-check-in/*` routes and the `/admin` group are outside this phase.
apiResource routes need different permissions per method: split with only()/except(). Keep every URL and method. Save `php artisan route:list --path=api --json` before and after and compare: the same set of method + URL.

## Step 4. Controllers
- StaffController index: hide role member. Without `staff.view`, return only id, name, role, primary_branch_id (Leads needs just the names). Without `staff.manage`, never return salary, commission or permissions.
- StaffController store/update: allow branch_manager, trainer, front_desk, accountant, inventory_manager. `gym_owner` is never assignable. Nobody changes their own role, is_active or permissions. Nobody else may change the owner's role, is_active, password or phone here. Reject unknown permission keys, and always reject staff.manage, branches.manage, billing.manage, settings.edit, branding.edit. Every branch id must belong to the current gym: `Rule::exists('branches','id')->where('gym_id', CurrentGym::id())`.
- A password change or is_active=false deletes that user's tokens. destroy also deletes tokens.
- SupportTicketController: a member sees, opens and replies only to tickets they created or whose member_id is their own record, only scope gym_member, never internal notes; a member cannot set is_internal_note, status, priority changes, assignee or another member_id. saas_platform tickets: owner and branch_manager only. Other staff keep today's behaviour for gym_member tickets; updateStatus needs support.manage. Return 404 for another person's ticket.
- GlobalSearchController: query a section only if allowed (members.view, plans.view, payments.view, products.view, leads.view); otherwise an empty array under the same key.
- TrainerController::assignMember: trainer_id must be an active user with role trainer in this gym.
- resolveMember: role member gets only their own record, matched by a non-empty phone, else a non-empty email, inside the gym; ignore any member_id sent; zero or several matches return 404 "Your membership profile is not linked. Please ask the front desk." Trainer: member_id required and the member must be assigned to them, else 404. gym_owner and branch_manager: member_id, or the first member as today. Every other role: 403.

## Step 5. Frontend
App.tsx index route: gym_owner and branch_manager see Dashboard; front_desk and receptionist are redirected to /attendance; accountant to /payments; inventory_manager to /inventory. No redirect loops, also when that module is switched off (fall back to /members or /support).

## Step 6. Tests (RolePermissionTest)
1. One data-driven matrix: member, trainer, front_desk, receptionist, accountant, inventory_manager, branch_manager, gym_owner against about 25 key routes, asserting "403 with code forbidden" or "not 403". Enable all modules on the test gym so a module 403 is not mistaken for a role 403.
2. One test per PROVEN hole above, written first and seen failing.
3. Keep-working tests: front desk loads /leads, /membership-plans and /staff (names only), renews, collects dues and sells in POS; accountant loads /members and records a payment; trainer checks in a member and saves a workout plan; member reads own portal and /membership-plans; owner of an expired gym reaches /billing.
4. Member A cannot read or reply to member B's ticket.
5. Change test_25 to assert 403 only.

Existing tests should stay green apart from test_25. If another fails, first suspect your mapping. Edit it only if it truly relied on a hole, and explain that in the report.

## Done when
- All old and new tests pass; the method + URL list is unchanged.
- `grep -rn "permission:" backend/routes/api.php` shows the mapping and no PROVEN exploit works.
- Browser check at 375px on a COPY of the database (never the developer's `database/database.sqlite`): front desk lands on Attendance and Leads loads; trainer; owner, including the /portal preview. Accountant if you can create one there. If you cannot run a copy, say so and rely on tests.

## Out of scope: write under "Needs follow-up"
Payment signatures (02), expiry and public check-in (03), discounts and double sale (04), hiding buttons a role cannot use (07, 08), creating member logins (11).

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
