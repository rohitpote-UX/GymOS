# PHASE 04A: One sale engine (correct numbers, no double sale, no discount bypass)

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

Phase 04 is split in two chats: **04A (this one)** builds the single sale engine; **04B** (next chat, separate prompt) fixes the dues number, cash closing, cancel and GST. Do not start 04B work here.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move. Response shapes of the five sale endpoints stay compatible (same top-level keys the frontend reads today).
4. "Already checked" facts were verified on 1-3 Dec 2026 up to commit 07bb197 (end of Phase 03): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds, skip that step and say so.
5. Tenant safety: every query on gym data goes through the gym scope. Outside a logged-in request use `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Money: store and compare in rupees with 2 decimals; round once with `round($x, 2)`; never compare floats with `==` (use a 0.005 tolerance or integer paise).
8. No new dependency. No frontend changes in 04A.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `backend/app/Services/WorklistService.php` must exist (Phase 03 merged). If not, stop and say "Phase 03 is not merged".
- `git switch main` and `git switch -c improve/phase-04a`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
Exactly one piece of code sells a membership and records money. Every endpoint that sells or collects calls it. Numbers are sequential per gym and financial year, a double tap or a retry never creates a second sale, and discount limits cannot be bypassed.

## Already checked (do not redo)
Proven with a temporary test (deleted):
- [PROVEN] front_desk gave a ~100% discount through POST /api/payments with `membership_plan_id` + `discount_amount`: 201. That path never calls `FinanceService::validateDiscount`.
- [PROVEN] POST /api/payments with `amount` = 10 × plan price: 201 (overpayment accepted).
- [PROVEN] The same `client_uuid` sent twice to /api/member-memberships/renew → 201 then 500 (unique constraint on payments, the membership was already created inside the transaction). Without client_uuid a double tap created 2 memberships.
- [PROVEN] Two members with the same phone in one gym: both 201.
Read in code:
- [READ] Five places create membership + invoice + ledger + payment + allocation by copy-paste, each slightly different:
  1. `MemberController::store` ~100-300 (new member with a plan; validates discount)
  2. `MemberMembershipController::renew` ~28-250 (validates discount; duplicate check only for same plan + same start date)
  3. `PaymentController::store` ~72-296: (a) `invoice_id` → `collectInstallment` (fine), (b) `membership_plan_id` → sells WITHOUT discount validation and without capping the paid amount, (c) plain payment, optionally tied to `member_membership_id`: edits `membership.balance_due` by hand, sometimes allocates to an invoice, sometimes leaves the payment floating with no invoice.
  4. `LeadController::convert` ~208-310: creates member + membership + payment, NO invoice, NO ledger, NO discount validation, `Payment::max('id') + 1` receipt number, no client_uuid.
  5. `FinanceService::createMembershipInvoice` ~106-255: a clean version that is called from nowhere (dead code).
- [READ] Numbering: every invoice/receipt/refund number is `last id + 1` (`latest('id')->first()`) without a lock: races give duplicates; numbers jump because ids are global across gyms; refund paths use `Payment::latest('id')` WITHOUT gym filter. Sites: MemberController ~103/179/248, MemberMembershipController ~115/185/394, PaymentController ~160/229/313, LeadController ~227/~275, FinanceService ~150/207/319/580. Member codes use `Member::latest('id')` + 1 the same way.
- [READ] Phase 02 added an "excess online payment" path in `MemberPortalController` (~440) that creates a Payment with receipt `ONL-` + random and a field `received_by` that is not a payments column (should be `collected_by_user_id`).
- [READ] `payments.client_uuid` is unique (global). `member_memberships` and `members` have no client_uuid. `members` has unique (gym_id, member_code) only; phone is not unique.
- [READ] `validateDiscount` limits: owner unlimited, branch_manager ≤25% and ≤₹1,500, front_desk/receptionist ≤10% and ≤₹500, everyone else refused. Keep these numbers.
- [READ] Phase 03 added `MemberMembership::endDateFor($start, $days)` (inclusive end) and `Member::syncStatusFromMemberships()`. Use them.
- [READ] `SmartFinanceAndUdharTest` (28 tests) defines partial payments, idempotent collection, discount limits and numbering; `test_26` asserts numbers start with `INV-{year}-` / `REC-{year}-`. All other behaviour there must stay green.

## Files you may change
`app/Services/NumberSequence.php` (new), `app/Services/MembershipSaleService.php` (new), `app/Services/FinanceService.php`, `app/Http/Controllers/Api/MemberController.php` (store, and member-code generation), `MemberMembershipController.php` (renew only), `PaymentController.php` (store and refund numbering), `LeadController.php` (convert only), `MemberPortalController.php` (only the excess-payment block from Phase 02 and its receipt number), `app/Models/Payment.php`, `MemberMembership.php`, `Member.php` (fillable/casts only), new migrations, `tests/Feature/SaleEngineTest.php` (new), `tests/Feature/SmartFinanceAndUdharTest.php` (test_26 only).

## Step 1. NumberSequence
- Table `number_sequences`: id, gym_id, type (string 20), period (string 10), last_value (unsigned int), timestamps; unique (gym_id, type, period).
- `NumberSequence::next(int $gymId, string $type): string` inside the caller's transaction: `lockForUpdate` the row (create it if missing; handle the race with a retry on unique violation), increment, return the formatted number.
- Types and formats (max 16 characters, GST-safe: letters, digits, `-`, `/`):
  - `invoice` → `INV/26-27/00001` (Indian financial year April-March; resets each year)
  - `receipt` → `REC/26-27/00001`
  - `refund` → `RFD/26-27/00001`
  - `member` → `MEM-0001` (never resets; period `all`)
- Seed each sequence from existing data the first time it is used for a gym (highest existing number of that gym and period, if it matches the format; otherwise start from the count of that gym's rows) so new numbers never collide with old ones. Old numbers are never rewritten.
- Unique indexes: (gym_id, invoice_number) on invoices and (gym_id, receipt_number) on payments. Before adding them, the migration checks for existing duplicates; if any exist, it skips the index and logs a warning (write the count in the report). Do not delete data.
- Update `test_26` to the new format (`INV/` and `REC/` + financial year) and say so in the report.

## Step 2. MembershipSaleService
```php
public function sell(SaleRequest $r): SaleResult
```
`SaleRequest` (simple class or array with validation): member, plan, actor (User), branch_id, start_date (optional), paid_amount, payment_method, reference_id, discount_type/value/reason, due_date, notes, client_uuid, source (`new_member|renewal|payment_page|lead_convert|import`), force (bool).
It, in ONE transaction:
1. If client_uuid already used for a sale in this gym → return the ORIGINAL SaleResult (200-compatible), do nothing else.
2. Validates the discount with `validateDiscount` (always, for every source).
3. Start date: given date, else the day after the latest valid or future membership of the member, else today. End date: `MemberMembership::endDateFor()`.
4. Final price = plan price − discount (≥0). Paid = `min(paid_amount, final price)`; if paid_amount > final price → 422 "Amount is more than the fee (₹X)". Negative → 422.
5. Duplicate guard: same member + same plan created in the last 120 seconds → 409 `{code:'possible_duplicate', existing_membership_id}` unless `force`.
6. Creates membership, invoice (number from NumberSequence, due date default today + 7), discount audit, ledger debit, and if paid > 0: payment (receipt from NumberSequence) + allocation + ledger credit.
7. `member->recalculateBalances()` and `syncStatusFromMemberships()`, audit log `membership.sold` with source.
8. Returns membership, invoice, payment (nullable), member.
Store `client_uuid` on the membership (new nullable column, unique per gym) so step 1 works even when nothing was paid.

## Step 3. Point all five callers at it
- MemberController::store: create the member, then `sell()` if a plan is given. A double submit of the whole form with the same client_uuid must return the same member (add nullable unique (gym_id, client_uuid) on members).
- MemberMembershipController::renew: `sell()` with source renewal.
- PaymentController::store:
  - `invoice_id` → `collectInstallment` (unchanged).
  - `membership_plan_id` → `sell()` (so discounts are validated and overpayment refused).
  - plain payment (no plan, no invoice): allocate it to the member's open invoices, oldest due first (use `collectInstallment` per invoice, one receipt number for the whole payment is fine if you keep one Payment row and several allocations; otherwise one receipt per invoice, say which you chose). If money is left over and no invoice is open → 422 "No dues to collect. Choose a plan to renew." (no floating payments any more). `member_membership_id` without invoice: resolve that membership's invoice first.
- LeadController::convert: `sell()` with source lead_convert. Lead conversion now creates an invoice and ledger like every other sale.
- FinanceService::createMembershipInvoice: delete it, or make it a thin wrapper around `sell()`; nothing must call two different implementations.
- Response bodies: keep the keys each endpoint returns today (`membership`, `member`, `message`, the payment object for /payments); add `invoice` where missing.

## Step 4. Refund and excess numbering
- PaymentController::refund and MemberMembershipController::cancel (refund part only: the rest of cancel is 04B): number from NumberSequence `refund`, gym-filtered. Refund amount ≤ amount still refundable on that payment (sum of earlier refunds).
- MemberPortalController excess block: receipt from NumberSequence, `collected_by_user_id` instead of `received_by`.

## Step 5. Phone duplicates
- Normalise to the last 10 digits on create/update (members). Same normalised phone in the same gym → 422 `{code:'duplicate_phone', existing_member:{id, name, member_code}}` unless `allow_duplicate_phone=true` (families share phones). Lead conversion and import use the same check.
- No unique index on phone (families); the check is in code.

## Step 6. Tests (SaleEngineTest)
Write each PROVEN item first as a failing test, then fix:
1. front_desk 99% discount via /payments plan path → 422; manager 20% → OK; manager 30% → 422.
2. /payments plan path with paid > fee → 422.
3. Same client_uuid twice on renew → 200 with the same membership id, still one membership, one invoice, one payment.
4. Double renew without client_uuid within 120 s → 409; with `force` → 201.
5. Lead convert creates invoice + ledger; discount over the limit → 422.
6. Plain payment allocates to the oldest open invoice; with no open invoice → 422.
7. 50 sequential invoices in one gym are 00001…00050; another gym starts at 00001; a sale on 31 March and one on 1 April are in different financial years (use `travelTo`).
8. Refund number is gym-scoped; refunding more than paid → 422.
9. Duplicate phone → 422 with the existing member; `allow_duplicate_phone` → 201.
10. Every sale path produces: membership.end_date = start + days − 1, invoice.total = final price, sum(allocations) = invoice.paid_amount, member.outstanding_balance consistent.

## Done when
- `cd backend && php artisan test`: everything passes (paste the summary line); test_26 updated and explained.
- `grep -rn "latest('id')->first()" backend/app/Http backend/app/Services` → no number generation left (other uses, if any, explained).
- `grep -rn "MemberMembership::create" backend/app` → only inside MembershipSaleService (and seeders/tests).
- No frontend change; `npm run build` not needed.

## Before you finish
1. Paste the real result lines of the test run. If something fails, fix it or report it; never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 04A, commit, what changed, how to call `MembershipSaleService::sell()` and `NumberSequence::next()`, test result, Needs follow-up (for 04B and later), what you did NOT verify.
3. Stop. Do not start 04B.
