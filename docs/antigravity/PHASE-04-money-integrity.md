# PHASE 04: One money engine: correct, idempotent, GST-ready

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-04` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
Every rupee is recorded once, by one service, with one definition of "due" and one cash total.

## Already checked (do not redo)
- [PROVEN] front_desk gives a ~100% discount via POST /payments with membership_plan_id + discount_amount (that path skips `FinanceService::validateDiscount`). 10× overpayment is accepted there too.
- [PROVEN] Same client_uuid sent twice to /member-memberships/renew → 500 on the second call; without uuid a double tap creates two memberships.
- [PROVEN] Two members with the same phone in one gym: both 201.
- [PROVEN] Cash closing ignores POS cash sales and cash visitor passes (cash stayed 500 after both). [READ] It also ADDS refunds because it sums all payments without checking type.
- [SEEN] The same gym at the same moment: Dashboard "pending" ₹20,366.56, Pending Payments ₹13,000. Cause [READ]: dashboard uses members.outstanding_balance (membership+POS, ignores cancelled invoices), the other uses invoices only.
- [READ] Sale logic (membership + invoice + ledger + payment + allocation) is copy-pasted in MemberController::store, MemberMembershipController::renew, PaymentController::store, LeadController::convert and FinanceService. Numbers use last id + 1 without a lock: races, gaps, not per gym or financial year. GET /pending-payments WRITES invoices. MemberMembershipController::cancel writes a refund ledger with the wrong side and leaves the invoice open. invoice tax is always 0 although settings have tax_rate 18. The `payments.payment_method` enum may not contain 'online' on MySQL: check the later migrations.
- The 28 tests in `SmartFinanceAndUdharTest` define correct partial-payment behaviour and pass. Keep them green.

## Files you may change
`app/Services/FinanceService.php`, `app/Services/MembershipSaleService.php` (new), `app/Services/NumberSequence.php` (new), `app/Models/Member.php` (recalculateBalances), `MemberController.php` (store only), `MemberMembershipController.php` (renew, cancel), `PaymentController.php`, `LeadController.php` (convert only), `PendingPaymentController.php`, `InvoiceController.php` (cancel), `CashClosingController.php`, `OwnerDashboardController.php` (dues + collections numbers only), `VisitorPassService.php` (record payment only), `PosController.php` (only so that its cash can be counted), migrations, `tests/Feature/MoneyIntegrityTest.php` (new).

## Steps
1. `NumberSequence::next($gymId,$type)`: table `number_sequences(gym_id,type,fy,last)` with row lock; format INV/26-27/00001 using the Indian financial year (Apr-Mar). Old numbers are untouched. Unique index (gym_id, invoice_number) and (gym_id, receipt_number); check for duplicates first and report instead of failing.
2. `MembershipSaleService::sell()` is the only place that creates membership+invoice+ledger+payment+allocation. All five callers use it. It: checks client_uuid first and returns the original result; validates discount; caps paid ≤ final price; blocks a second identical sale for the same member and plan within 60 s unless `force=true`; uses `MemberMembership::endDateFor()`.
3. Add `client_uuid` (nullable, unique per gym) to member_memberships and members.
4. Phone: normalise to 10 digits; duplicate phone in the same gym → 422 with the existing member's id and name so the UI can offer "Open this member"; `allow_duplicate=true` permits family phones.
5. Dues = sum of open invoice balances + open POS balances, excluding cancelled. One method `Member::dueBreakdown()` + one `FinanceService::gymDues()`; used by dashboard, pending payments, reports/dues and member balance. Move the legacy invoice backfill out of GET into command `gym:backfill-invoices`.
6. Cash summary in one service method: payments(+), refunds(−), POS paid by method(+) and POS refunds(−), visitor passes(+), cash expenses(−), supplier cash payments(−). Return per-source and per-staff totals. Used by current() and close(). Closing a closed day needs owner.
7. GST: gym settings `gst_enabled` (default false), `gstin`, `gst_rate`, `gst_inclusive` (default true). If enabled, invoice stores taxable + CGST/SGST split. Commercial tax sites report gym services moved to 5% without ITC on 22 Sep 2025 (official notification not checked), yet AuthController::registerGym stores tax_rate 18 and branches default one_day_pass_gst_rate 18. So: hardcode no rate, new gyms start with GST disabled, visitor-pass GST follows the same setting, existing saved values are not changed, and the label says "Ask your CA for the rate".
8. Cancel membership: cancels open invoice balance, refund cannot exceed net paid, ledger side correct.

## Done when
New tests cover each PROVEN item; dashboard dues == pending payments dues for seeded data; full suite green. If context gets heavy, stop after step 4, report, and continue steps 5-8 in a second chat with this same prompt.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
