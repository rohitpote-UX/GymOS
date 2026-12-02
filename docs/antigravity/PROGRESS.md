# Progress log (each phase appends at most 12 lines)

- Start: commit 741ab3a + 36 uncommitted frontend files. Backend 128 tests pass. Build passes: JS 1,707 KB (361 KB gzip), CSS 155 KB.

## Phase 00 (done 1 Dec 2026, branch improve/phase-00, baseline commit 879456e)
- Collect Fee on Dashboard opens `/payments?action=new`; bottom-bar Fees opens `/payments` (as before the baseline; `?action=new` would open the form on every tab tap). Due links still go to `/pending-payments`.
- Trainer bar: Workspace, Attendance, Members, Workouts. Reminder language: member's `language` if the API sends it, else the staff member's language.
- Dashboard: `DashboardSkeleton` until data arrives; date range, revenue growth and store sales now read the real API fields; setup guide first and open when the gym has 0 members.
- `index.css`: inputs/buttons 44px and bordered again, in `@layer base`; inputs with class `bg-transparent` opt out.
- Result: `npm run build` passes (JS 1,708 KB / 361 KB gzip). Backend untouched, tests not re-run. Checked live: 375px mr (owner), trainer bar, new gym dark, 1280px dashboard.
- Needs follow-up: (13) API sends `branches` but the page reads `branch_performance`, so the branch table never shows; do not just rename, its profit ignores cost of goods. (12) The WhatsApp reminder preview shows a raw ISO date. (7) Bottom bar still ignores role/module.
- Not verified: hover/print styles, 360px, real phones, every form page for the new input height, the skeleton on throttled 3G (seen on the slow local server only).

## Phase 01 (done 2 Dec 2026, branch improve/phase-01, code commit d15099f)
- Roles & middleware: expanded `User::defaultPermissions()` (`receptionist` aliased to `front_desk`), created `EnsureStaff` (`staff`) and `EnsurePermission` (`permission:a|b`, OR-split on `|`, 403 `code: forbidden`) aliased in `bootstrap/app.php`.
- Routes & controllers: protected tenant routes in `routes/api.php` preserving all 272 method+URL pairs; hardened `StaffController`, `SupportTicketController`, `GlobalSearchController`, `TrainerController::assignMember`, and `MemberPortalController::resolveMember`; redirected `front_desk`/`receptionist`, `accountant`, and `inventory_manager` in `App.tsx`.
- Verification: `SmartFinanceAndUdharTest::test_25` tightened to 403; added `RolePermissionTest.php` (`php artisan test` -> 137 passed, 1150 assertions; `npm run build` -> JS 1,709 KB / 361 KB gzip, CSS 155 KB). Live DB copy (Marathi, 375px & 1280px, light/dark): Front Desk lands on `/attendance`, Owner loads `/` & `/portal`, APIs `/leads`, `/staff`, `/trainer-portal/*` return 200.
- Needs follow-up: `Leads.tsx:137` (`o.filter is not a function`) & `TrainerPortal.tsx:394` (`f.filter is not a function`) crash on nested paginator (`leads.data` / `sessions.data`) despite 200 API responses; online payment verification (02), expiry & public check-in (03), discounts & double sale (04), hiding unauthorized buttons (07, 08), creating member logins (11).
- Not verified: live Accountant UI redirect on DB copy (`database.sqlite` copy hit older SQLite `role` CHECK constraint; covered in `RolePermissionTest` on freshly migrated SQLite), real mobile hardware.
