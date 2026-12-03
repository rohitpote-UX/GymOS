# PHASE 04B: One dues number, honest cash closing, correct cancel, GST-ready

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

This is the second half of Phase 04. Phase 04A (merged before this) built `MembershipSaleService::sell()` and `NumberSequence::next()`. Use them; do not rebuild them.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Keep response keys the frontend reads today; add new ones beside them.
4. "Already checked" facts were verified on 1-3 Dec 2026 up to commit 72c5b0f (Phase 04A merged, full suite 169 passed): grep for the named code, line numbers marked ~ may have moved. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. If a fact no longer holds, skip that step and say so.
5. Tenant safety: every query on gym data goes through the gym scope. Outside a logged-in request use `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Money: rupees with 2 decimals, `round($x, 2)` once; compare with a 0.005 tolerance.
8. No new dependency. Frontend: only the small changes listed in step 6.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `backend/app/Services/MembershipSaleService.php` must exist (04A merged). If not, stop and say "Phase 04A is not merged".
- `git switch main` and `git switch -c improve/phase-04b`.
- Read `docs/antigravity/PROGRESS.md` (short; the 04A entry tells you the service API). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
The owner sees ONE dues number everywhere, and it matches the Udhar list. Cash closing counts every rupee that entered or left the drawer. Cancelling a membership leaves no false dues. GST can be switched on per gym without guessing a rate.

## Already checked (do not redo)
- [SEEN] Same gym, same moment: Dashboard "pending fees" ₹20,366.56, Pending Payments page ₹13,000.
- [READ] Why: `OwnerDashboardController` ~104 sums `members.outstanding_balance`, which `Member::recalculateBalances()` computes as (memberships final_price − payments + refunds) + (POS total − POS paid). It ignores invoices, counts refunds the wrong way (refunding a member INCREASES their "due"), and memberships cancelled via invoice cancel are excluded only if `cancelled_at` is set. `PendingPaymentController::index` sums open `invoices.balance_due` only (no POS). `ReportController::dues` ~300 and its CSV export ~664, and `ActionCenterController` ~60 use `outstanding_balance`. `WorklistService::syncOverdueDues` (Phase 03) uses invoices.
- [READ] GET /api/pending-payments, GET /api/reports/aging and the member portal (`MemberPortalController` ~217) call `FinanceService::ensureInvoicesForMemberships()`, which WRITES invoices during a GET (backfill of old memberships).
- [PROVEN] Cash closing ignored a cash POS sale and a cash visitor pass (cash stayed ₹500 after both). [READ] `CashClosingController::current` and `close` sum `payments` by method with `status = completed` and NO `type` filter, so a refund (type `refund`, positive amount) is ADDED to cash. Expenses with `payment_mode = cash` are subtracted. Supplier payments are ignored. Closing a day again simply overwrites it (`updateOrCreate`).
- [READ] Cash sources and their tables: `payments` (amount, payment_method, payment_date, type payment|refund, collected_by_user_id), `pos_orders` (paid_amount, payment_method incl. `split`, order_date, status, created_by?), `pos_refunds` (amount, payment_mode, refund_date), `visitor_passes` (total_amount, payment_method cash|upi|pos_card|razorpay, payment_status, check_in_at, created_by_user_id), `expenses` (amount, payment_mode, expense_date), `supplier_payments` (amount, payment_mode, payment_date). Check each column name with grep before use.
- [READ] `InvoiceController::cancel` ~82 sets invoice and membership `cancelled` but keeps `balance_due`; `MemberMembershipController::cancel` ~368 cancels the membership, records a refund ledger row as a CREDIT (wrong side), and leaves the invoice open. Neither checks that the refund ≤ money actually paid (04A added the payment-level refund limit; reuse it).
- [READ] Invoices always store `tax_rate 0`, `tax_amount 0`. New gyms get `settings.tax_rate = 18` at registration (`AuthController` ~72), and branches default `one_day_pass_gst_rate = 18` (visitor passes). Several commercial tax sites say gym/fitness services moved to 5% GST without input credit from 22 Sep 2025; this was NOT checked against the official notification. So: hardcode no rate, keep GST off by default, and tell the owner to ask their CA.
- [READ] After 04A: `NumberSequence::next($gymId, 'invoice'|'receipt'|'refund'|'member')` exists and `ensureInvoicesForMemberships` already uses it. Refund caps already exist in `PaymentController::refund` (~320, "remaining refundable amount") and `MemberMembershipController::cancel` (~228, `$refundableCap`): reuse that logic, do not write a third one. `cancel` still writes the refund ledger row as a CREDIT (~265) and does not touch the invoice.
- [READ] `MemberPortalController` shows members `outstanding_balance` (~132 and ~244): after step 1 it must show the same `dueBreakdown()` total.
- `SmartFinanceAndUdharTest` (aging, discounts, sales vs collections, partial payments) and `SaleEngineTest` (04A) must stay green.

## Files you may change
`app/Services/FinanceService.php`, `app/Services/CashSummaryService.php` (new), `app/Services/GstCalculator.php` (new), `app/Models/Member.php` (recalculateBalances + new `dueBreakdown()`), `app/Models/Invoice.php`, `app/Console/Commands/BackfillInvoices.php` (new), `routes/console.php` (only if you schedule nothing; do not schedule the backfill), `app/Http/Controllers/Api/OwnerDashboardController.php` (dues number only), `DashboardController.php` (dues only, if it has one), `PendingPaymentController.php` (index KPI + remove backfill call), `ReportController.php` (dues, dues export, aging: data source only), `ActionCenterController.php` (dues count only), `MemberPortalController.php` (remove the backfill call and use `dueBreakdown()` for the dues it shows), `CashClosingController.php`, `InvoiceController.php` (cancel), `MemberMembershipController.php` (cancel only), `SettingsController.php` (accept the GST keys), `AuthController.php` (registration default only), `MembershipSaleService.php` (GST lines only), new migrations, `tests/Feature/DuesAndCashTest.php` (new), `tests/Feature/GstTest.php` (new).
Frontend, small only: `src/pages/CashClosing.tsx` (show the new breakdown lines), `src/pages/Settings.tsx` (one GST card). Use t() with default values.

## Step 1. One definition of dues
- `Member::dueBreakdown(): array` → `{ membership: Σ open invoice balance_due (status not cancelled), store: Σ pos_orders.balance_due (not cancelled/refunded), total, credit: unallocated payments if any }`.
- `recalculateBalances()` sets `outstanding_balance = total` from `dueBreakdown()` (keep `total_fees_billed`/`total_fees_paid` meaningful: billed = invoices total + POS total, paid = allocations + POS paid − refunds). Refunds must never increase dues.
- `FinanceService::gymDues(?branchId)`: SQL sums (no per-member loop) of the same two parts. Use it in OwnerDashboard, Dashboard, ReportController::dues and export, ActionCenter, PendingPayment KPI (show `total_outstanding` = membership part as today, and add `store_dues` and `total_with_store` beside it).
- Command `gym:recalculate-dues {--gym=}` recomputes every member's cached balance in chunks, inside `CurrentGym::run`. Run it on the test DB in tests; for production, write in the report that it must be run once.

## Step 2. No writes during GET
- Remove the `ensureInvoicesForMemberships` calls from GET endpoints. Move the backfill to command `gym:backfill-invoices {--gym=} {--apply}` (dry run by default), using `NumberSequence` for numbers and marking these invoices `notes = 'Opening balance'`.
- If a gym has old memberships without invoices, the Pending Payments response adds `needs_backfill: true` (cheap EXISTS query) so a later UI can tell the owner.

## Step 3. Cash summary (CashSummaryService)
`forDay(int $branchId, string $date): array` returns per payment method (`cash`, `upi`, `card`, `bank_transfer`, `online`, `other`) the money IN and OUT, by source:
- IN: membership/dues payments (`type=payment`), POS orders (paid_amount by method; `split` goes to `other` with a note), visitor passes paid that day (manual methods; `razorpay` → `online`).
- OUT: payment refunds (`type=refund`), POS refunds, expenses, supplier payments.
- Also per collector (user id + name) for cash only, so the owner sees who took how much.
`expected_cash = opening + cash IN − cash OUT`. Opening = last closed day's `actual_cash_in_hand` (as today).
`CashClosingController::current` and `close` use it. Keep today's response keys (`cash_collected`, `cash_expenses`, `expected_cash_in_hand`, `total_upi_collected`, …) with corrected values, and add `breakdown` and `by_collector`.
- Closing an already closed day: only the owner may, the old values are kept in the audit log, and a `reopen_reason` is required.
- Store the breakdown JSON on the closing row (new nullable column).

## Step 4. Cancel correctly
- InvoiceController::cancel and MemberMembershipController::cancel share ONE `FinanceService::cancelMembership(membership, reason, refundAmount, refundMethod, actor)`:
  - membership `cancelled` (+ cancelled_at, reason);
  - open invoice: write off the remaining balance (`balance_due = 0`, status `cancelled`, note "Cancelled: reason"), never delete;
  - optional refund ≤ net paid on that invoice, recorded as a payment of `type=refund` (refund number from NumberSequence) and a ledger DEBIT;
  - member balances and status recalculated; audit log.
- Permission stays as Phase 01 set it.

## Step 5. GST (off by default)
- Gym settings keys: `gst_enabled` (false), `gstin` (15 chars, validate the format), `gst_rate` (number, no default), `gst_inclusive` (true), `sac_code` (string, optional). Registration no longer writes `tax_rate: 18`; existing gyms keep their old `tax_rate` key untouched (ignored when `gst_enabled` is false).
- `GstCalculator::split(float $amount, float $rate, bool $inclusive)` → taxable, cgst, sgst, total (intra-state; IGST is out of scope, note it).
- When enabled, `MembershipSaleService` stores invoice `tax_rate`, `tax_amount` and taxable value; the member pays the same final price if inclusive. When disabled, nothing changes from today.
- Visitor passes: follow the same gym setting (if disabled, no GST is added). Do not change existing branch values; read them only when GST is enabled.
- Settings API: accept and return these keys (owner, `settings.edit`).

## Step 6. Frontend (small)
- CashClosing.tsx: under the existing totals, a simple list "Money in" / "Money out" by source and "Cash by person". Plain words. 44px controls.
- Settings.tsx: a "GST" card: switch, GSTIN, rate (empty by default, placeholder "Ask your CA"), "Prices include GST" switch. One line: "Leave off if you are not GST registered."

## Step 7. Tests
`DuesAndCashTest`:
1. Seed a gym with a membership due, a partial POS due and a refund: dashboard dues == pending payments `total_with_store` == Σ `dueBreakdown().total` of members; a refund never increases dues.
2. GET /pending-payments and /reports/aging do not create invoices (count before = after).
3. Cash day: ₹500 payment cash, ₹300 POS cash, ₹200 visitor cash, ₹100 refund cash, ₹50 expense cash, ₹70 supplier cash → expected cash = opening + 1000 − 220; UPI items only in UPI; per-collector totals right.
4. Closing twice: front desk → 403; owner without reason → 422; owner with reason → updated and audited.
5. Cancel with no refund: invoice balance 0, member dues drop, membership cancelled. Cancel with refund > paid → 422.
6. Backfill command: dry run writes nothing; `--apply` creates invoices once (second run creates none).
`GstTest`:
1. GST off: invoice tax 0, totals as before.
2. GST on, 5%, inclusive, fee ₹1,050: taxable 1000.00, CGST 25.00, SGST 25.00, total 1050.00.
3. GST on, exclusive: total = fee + tax.
4. Invalid GSTIN → 422.

## Done when
- `cd backend && php artisan test`: all pass (paste the summary line). `cd frontend && npm run build` passes.
- On a COPY of the developer's database (never `database/database.sqlite` itself): run `gym:backfill-invoices` (dry run, then `--apply`) and `gym:recalculate-dues`; then the dashboard dues and the Pending Payments total + store dues agree. Paste the numbers.
- `grep -rn "ensureInvoicesForMemberships" backend/app/Http` → nothing.

## Out of scope: write under "Needs follow-up"
New money screens (13), the counter flow and UPI QR (09), IGST/inter-state and GST returns, the AI Advisor's own revenue maths.

## Before you finish
1. Paste the real result lines of the tests and the build. If something fails, fix it or report it; never delete or weaken a test to make it pass.
2. Check only CashClosing and the Settings GST card at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 04B, commit, what changed, new commands and how to run them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
