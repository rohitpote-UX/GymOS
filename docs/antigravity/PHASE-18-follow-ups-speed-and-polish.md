# PHASE 18: Phase 17 follow-ups — speed, small bugs, polish

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 8 Dec 2026 against commit d28be8a (branch `improve/phase-17`): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every new query on gym data goes through the gym scope. Outside a request use `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite. Speed work uses a scratch database only.
7. Every new visible text goes through t() with en, hi and mr, added with `node frontend/scripts/i18n.mjs add`.
8. No new dependency. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.
10. Look and feel: follow `docs/antigravity/THEME.md` (tokens only, `npm run theme:lint` clean for the files you touch).

## Start
- `git status` must be clean. Phase 17 is pushed but not merged: `git switch -c improve/phase-18` from `improve/phase-17`.
- Read the Phase 17 entry in `docs/antigravity/PROGRESS.md`. Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [READ] `whereDate()` is left in 22 files (~74 calls): WorklistService 10, BusinessSnapshotService 8, PendingPaymentController 7, MemberPortalController 7, ProfitabilityController 5, NumberSequence 4, TrainerPortalController 4, ExpenseController 4, ReminderService 3, InventoryController 3, VisitorPass/Supplier/PurchaseInvoice/Pos/Payment/Lead/InvoiceController 2 each, MembershipSaleService, Invoice model, TrainerController, ExpireMembershipsCommand, EndFreezesCommand 1 each. `whereOnDate()` (`App\Support\DayRange`, tested by `DayRangeTest`) returns the same rows for every operator and lets the index be used.
- [READ] Carbon 3 `diffInDays` floats: the remaining calls (InventoryController expiry, MemberImportController, OwnerDashboardController custom range, PendingPayment, TrainerPortal, MemberMembership, FinanceService, WorklistService) all compare midnight to midnight and cast to int, so they give whole numbers. No fix needed; do not touch them.
- [READ] Language: `TopBar.tsx` ~85 and `Sidebar.tsx` ~183 call `setAppLanguage()` only, which saves to localStorage, not the account. `AuthContext.setLanguage()` also does `PUT /me/language` and updates the stored user. On reload the account language wins, so the choice reverts.
- [READ] Import: `MembersPage.tsx` ~214 shows Import when the user has `members.manage`; front desk has it. `MemberImportController::authorizeImport()` allows only owner, super admin or branch manager, so front desk gets 403. `/members/import` route in `App.tsx` ~256 has no guard either.
- [READ] Sheet: `components/ui/Sheet.tsx` effect pushes a history entry on open and calls `history.back()` in cleanup. Under React StrictMode (dev) the effect runs, cleans up, runs again; the first cleanup's `back()` fires `popstate` after the second run, which closes the sheet at once. Production is not affected.
- [SEEN] At 375px the page title truncates: Members ("सदस्य" header with two buttons) and Reminders in Marathi ("रिमाइंडर्स आणि ..."). `PageHeader.tsx` uses `truncate` on the h1 and keeps the action on the same row.
- [PROVEN] Speed on 5,006 members / 100k visits (scratch MariaDB), p95 still over 300 ms: attendance report ~400 ms, owner dashboard ~480, dashboard / action-center / member detail 340–480 (medians 125–230, noisy laptop).
- [READ] `deploy/nginx.conf` has gzip only. The official `nginx:1.27-alpine` image has no brotli module. Docker is not installed here; CI builds the images.

## Files you may change
The 22 backend files listed above (date filters only), `ReportController.php`, `OwnerDashboardController.php`, `DashboardController.php`, `ActionCenterController.php`, `MemberController.php` (show only), services they call (speed only), new migrations (indexes only), `frontend/src/components/shell/TopBar.tsx`, `Sidebar.tsx`, `frontend/src/pages/members/MembersPage.tsx`, `frontend/src/App.tsx` (import route guard only), `frontend/src/components/ui/Sheet.tsx`, `PageHeader.tsx`, `deploy/nginx.conf`, `deploy/Dockerfile.web`, new `deploy/precompress.mjs`, tests.

## Steps
1. Date filters: replace every remaining `whereDate(` with `whereOnDate(` (and `orWhereDate` with `orWhereOnDate`) except inside `DayRange.php`. Run the full test suite after each group of files.
2. Speed: profile attendance report, owner dashboard, dashboard, action center and member detail on a scratch DB with 5,000 members / 100k visits. Fix the biggest cost in each (N+1, PHP loops that SQL can do, missing index). Same output before and after (compare JSON). Target p95 < 300 ms; report real numbers either way.
3. Language: top bar and sidebar use `useAuth().setLanguage` when signed in (falls back to `setAppLanguage` otherwise), like `LanguageSwitcher.tsx`. Test: change in the top bar, reload, language stays.
4. Import: show the Import button only to owner, super admin and branch manager (same rule as the controller); guard `/members/import` the same way (send others to `/members`). Front desk keeps Add member.
5. Sheet: make the history entry survive StrictMode (for example, ignore a `popstate` that arrives before the sheet's own entry is on top, or defer the `back()` so a re-run can cancel it). Back button and Escape still close the sheet; closing with X still removes the history entry.
6. PageHeader: at narrow widths the title may wrap to two lines instead of cutting off, and the action may move below the title when there is no room. No change at 1280px.
7. Brotli: `deploy/precompress.mjs` writes `.br` and `.gz` next to each built asset with Node's own zlib (no dependency); run it in `Dockerfile.web` after the build; nginx `gzip_static on`. Add `brotli_static on` only with a brotli module that the image really loads; if that needs a different base image, say so under "Needs follow-up" instead.

## Done when
No `whereDate(` outside `DayRange.php`; the five slow screens measured again with numbers; language choice survives a reload; front desk sees no Import; sheets open in dev; Members and Reminders titles readable at 375px in Marathi; precompressed assets in the web image.

## Before you finish
1. `cd backend && php artisan test` and `cd frontend && npm run build`, and `npx playwright test -c e2e`. Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check the changed screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.

## Only a human can do
Review the backend files Phase 17 changed outside its list (`git diff main...improve/phase-17 -- backend/app`): date filters in 12 controllers/services, `ReminderService` paging and day counting, `GlobalSearchController` stock sum, `ReminderController`, `Member`/`MemberMembership` scopes, `useCounter.ts`. Merge Phase 17, then Phase 18.
