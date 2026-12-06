# PHASE 13: Money pages: Money home, Udhar, Expenses, Close day, Reports in plain questions

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Keep it simple
An owner should understand the money in 10 seconds: "Today ₹8,500 came in, ₹1,200 went out, ₹7,300 should be in the drawer. ₹42,000 is still to collect from 31 people." Every money screen = one key number, one main action, one simple list. Charts only where they answer a question, drawn as small inline SVG (no chart library). Old detailed reports stay, one tap away under "All reports". The calm look of Today and Members is the reference. Do NOT add new accounting features.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. **`PendingPayments.tsx` (1,227 lines), `Reports.tsx` (1,029), `ReportController.php` (700), `Payments.tsx` (686), `CashClosing.tsx` (623), `Expenses.tsx` (602) and `Profitability.tsx` (451) must never be opened whole**: use the maps below. Never open package-lock.json, composer.lock, vendor, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Refund, invoice view, aging, discounts, sales-vs-collections, branch revenue, every CSV export, cash closing history/reopen and profitability tabs keep working (moved, not deleted).
4. "Already checked" facts were verified on 6 Dec 2026 on branch `improve/phase-12` (commit a67077c, Phase 12 done): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every query through the gym scope; branch from `CurrentBranch`; never take gym_id from the client; permissions as already wired (`payments.view|record|refund`, `cash.view|manage`, `expenses.view|manage`, `reports.view`, `profitability.view`).
6. Money rules: amounts are decimals from the API; never recompute totals in the browser that the API already returns; show ₹ with Indian grouping via `money()` from `lib/formatters`. Refunds and voids are shown as minus, never hidden.
7. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
8. Every new visible text goes through t() with en, hi and mr (`node scripts/i18n.mjs add …` or `add-batch`). Plain words: "Came in", "Went out", "In drawer", "To collect", "Late by 8 days".
9. Look and feel: follow `docs/antigravity/THEME.md`: kit components from `src/components/ui` (`HisaabStrip`, `StatTile`, `ListRow`, `Tabs`, `Sheet`, `MoneyField`, `ChoiceChips`, `EmptyState`), tokens only, one red main action per screen, green only for money received, `npm run theme:lint -- --strict` clean for the files you touch. `alert()`/`confirm()` → `toast` / `confirmSheet`.
10. No new dependency. No console errors. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `frontend/src/features/reminders/ReminderRun.tsx` must exist (Phase 12 merged). If not, stop and say "Phase 12 is not merged".
- `git switch main` and `git switch -c improve/phase-13`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step). Step 1 of each page is a mechanical split with no behaviour change.

## Goal
Owner and desk see today's cash, who owes money, and what was spent, in plain words on a phone. Closing the day takes under a minute. Reports answer 5 everyday questions before showing any table.

## Already checked (do not redo)
Navigation [READ] (`config/navigationConfig.ts` ~537-542, group `money`): Money → `/payments`, Udhar → `/pending-payments`, Cash register → `/cash-closing`, Expenses → `/expenses` (owner/manager/accountant), Reports → `/reports` (advanced). `/profitability` route exists (`App.tsx` ~248). Routes for all pages are in `App.tsx` ~248-257.
Payments page [READ] (`pages/Payments.tsx`, 686 lines, 65 `t(`, 1 alert/confirm): GET `/payments` (~110), GET `/members?per_page=100` and `/membership-plans?active=1` (~126-127, for an old "record payment" form), refund POST `/payments/{id}/refund` (~190). Phase 09 moved taking fees to `/counter`; Phase 09 added `POST /payments/{id}/void` (collector within 10 min or `payments.refund`) and `/receipts/{id}/link`.
Udhar page [READ] (`pages/PendingPayments.tsx`, 1,227 lines, 23 `t(`): GET `/pending-payments` returns `{ kpis, invoices: { data } }` (~150); reminder POST `/pending-payments/{id}/reminder` with `language` (~224) — since Phase 12 this returns an honest `wa_url` and creates a `reminder_sends` row (`opened`). Backend `PendingPaymentController` (239 lines): `index` (~26), `collect` (~155, also used by counter), `reminder` (~193), `aging` (~211), `discounts` (~224). [SEEN earlier] title mixes languages and 4 tall tiles come before the list. [PROVEN earlier] `/pending-payments` made 45 queries before Phase 04; re-measure with `DB::enableQueryLog()` in a test; fix only if > 15.
Cash closing [READ] (`pages/CashClosing.tsx`, 623 lines): GET `/cash-closings/current` + `/cash-closings/history` (~127-128), POST `/cash-closings/close` (~166). `CashClosingController::close` (~64) validates `branch_id, closing_date, opening_cash, actual_cash_in_hand, notes, reopen_reason`; `DailyCashClosing` fillable: `opening_cash, cash_collected, cash_expenses, expected_cash_in_hand, actual_cash_in_hand, cash_discrepancy, total_upi_collected, total_card_collected, total_bank_transfer_collected, breakdown (json), status, notes, closed_at`. `CashSummaryService::forDay(branchId, date)` (Phase 04B) returns `in`, `out`, `net`, `by_method`, `by_collector` (`user_id, name, amount`), `by_source` (payments, visitor_passes, pos_orders, refunds, expenses, supplier_payments). No note-count (denominations) input today.
Expenses [READ] (`pages/Expenses.tsx`, 602 lines, 12 `t(`, 2 alert/confirm): GET `/expenses` (~102), POST (~121), DELETE (~150). `ExpenseController` (119 lines) validates `category in:rent,salaries,electricity,maintenance,marketing,cleaning,equipment,other` (~61); `Expense` fillable: `category, title, amount, payment_mode, expense_date, vendor_name, bill_number, notes, receipt_url, recorded_by_user_id`. `GET /expenses/summary` exists. No recurring expenses.
Reports [READ] (`pages/Reports.tsx`, 1,029 lines, 15 `t(`, 1 alert): 10 tabs (`daily, monthly, memberships, attendance, dues, aging, discounts, reconciliation, branches, export`) and **9 requests fired at once on load** (~50-58: `/reports/daily, monthly, memberships, attendance, dues, branch-revenue, aging, discounts, sales-vs-collections`). CSV download `GET /reports/export/{type}` as blob (~90-101). `ReportController` (700 lines): `daily` ~29, `monthly` ~105, `memberships` ~179, `attendance` ~238, `dues` ~300, `expenses` ~335, `branchRevenue` ~373, `aging` ~438, `discounts` ~452, `salesVsCollections` ~488, `exportCsv` ~558 (types `members`, `payments`, `expenses`, `leads`, `dues` with en/hi/mr headers; tests in `GymEngineBusinessTest` ~414 and `MultilingualAndLocalizationTest` ~256-268 — must keep passing unchanged).
Profitability [READ] (`pages/Profitability.tsx`, 451 lines): GET `/profitability/overview`, `product-performance`, `slow-moving`, `stock-loss`, `branch-matrix` (~109-113), all at once.
Helpers [READ]: `components/ui/HisaabStrip` (in/out/net strip, `footer` prop), `money()`, `formatNumber()`, `shortDate()`, `relativeDay()` in `lib/formatters`; `openWhatsApp` in `lib/whatsapp.ts`; `/counter?member_id=&mode=due|renew|any` (Phase 09); reminder run `/reminders` (Phase 12) with `POST /reminders/open`.

## Files you may change
Frontend: `src/pages/Payments.tsx` → thin wrapper of new `src/pages/money/MoneyHome.tsx`; new folder `src/pages/money/` (`MoneyHome.tsx`, `TodayEntries.tsx`, `PaymentsList.tsx`, `RefundSheet.tsx`, `useMoneyToday.ts`); `src/pages/PendingPayments.tsx` → wrapper of `src/pages/udhar/` (`UdharPage.tsx`, `UdharRow.tsx`, `AgingView.tsx`, `DiscountsView.tsx`, `useUdhar.ts`); `src/pages/Expenses.tsx` → wrapper of `src/pages/expenses/` (`ExpensesPage.tsx`, `AddExpenseSheet.tsx`, `ExpenseRow.tsx`); `src/pages/CashClosing.tsx` → wrapper of `src/pages/cash/` (`CloseDay.tsx`, `NoteCounter.tsx`, `CloseHistory.tsx`); `src/pages/Reports.tsx` → wrapper of `src/pages/reports/` (`ReportsHome.tsx`, `QuestionCard.tsx`, one file per question, `AllReports.tsx` holding the old tabs, `charts/Bars.tsx`, `charts/Line.tsx`, `csv.ts`); `src/pages/Profitability.tsx` (wording + kit only; split if > 350 lines); `src/App.tsx` (routes only); locale keys via the script.
Backend: `ReportController.php` (new `questions` endpoint + query fixes only), `ExpenseController.php` (recurring + receipt photo only), `CashClosingController.php` (accept `denominations` + per-staff only), `PendingPaymentController.php` (index query fix + `bucket` filter only), new migration (`expenses.repeat_monthly` bool default false, `expenses.repeat_of_id` nullable, `expenses.is_draft` bool default false), `routes/console.php` (one schedule line), new `app/Console/Commands/DraftRecurringExpensesCommand.php`, `routes/api.php`, new `tests/Feature/MoneyPagesTest.php`.

## Step 1. Money home (`/payments`)
- Top: `HisaabStrip` for today from ONE call (`GET /api/money/today` → wraps `CashSummaryService::forDay` for the current branch: `in`, `out`, `in_drawer` (cash in − cash out), `by_method` (cash, UPI, card, bank)). Owner sees branch switcher already in the shell; do not add another.
- Four big tiles (2×2 on phones): **Take fee** (red, → `/counter?mode=any`), **Udhar** (shows "₹42,000 · 31 people"), **Expense** (opens Add expense sheet), **Close day** (→ `/cash-closing`; shows "Done ✓" when today is closed).
- Below: "Today" list of entries (fees, day passes, shop sales, refunds as minus, expenses as minus) as `ListRow`s: time, name/title, method chip, amount. Tap a fee → receipt link / refund / void (permissions as today). The old full payments table with filters moves under a "All payments" link (`PaymentsList.tsx`, same API and refund flow). The old record-payment form is removed from this page only if `/counter` covers it (it does since Phase 09); keep its API.
- First load ≤ 3 requests.

## Step 2. Udhar (`/pending-payments`)
- One hero number "To collect ₹42,000 · 31 people" (from `kpis`), then tabs **Late** · **Due this week** · **All** (server filter `bucket=late|soon|all`, paginated 30).
- Row (`UdharRow`): name, amount (big), "Late by 8 days" / "Due in 2 days", phone icon; two actions: **Take fee** (→ `/counter?member_id=&mode=due&invoice_id=`) and **Remind** (→ Phase 12 `POST /reminders/open` with `rule_key=manual`, opens WhatsApp, then the same "Did you send it?" sheet; reuse the Phase 12 component, do not copy it).
- Aging and discounts views stay, moved under a "More" menu (`AgingView`, `DiscountsView`), same APIs.
- Title is one language only (t key), no mixed "Pending Payments / बाकी रक्कम".
- Backend: `/pending-payments` ≤ 15 queries for 50 rows (assert in test); add `bucket` param without changing the default response.

## Step 3. Expenses
- `AddExpenseSheet`: **amount first** (`MoneyField`, numeric keypad), then category as big icon chips (Rent, Salary, Light bill, Repair, Cleaning, Marketing, Equipment, Other → map to the existing category values `rent, salaries, electricity, maintenance, cleaning, marketing, equipment, other`), paid by (Cash/UPI/Bank), optional note, optional **photo of bill** (camera/file input, resize client side to ≤ 1280 px JPEG/WebP like Phase 08 photos, upload via `POST /expenses` multipart into `receipt_url` on the public disk under `expenses/{gym_id}/…`, max 2 MB), and a switch **"Repeat every month"**.
- Recurring: `repeat_monthly=true` → `gym:draft-recurring-expenses` (daily 06:00 IST) creates next month's copy on the same day-of-month as `is_draft=true` (once per month per source, idempotent) and the Money home shows "2 bills to confirm" → tap → confirm (sets `is_draft=false`, date today) or skip. Drafts never count in totals or cash summary until confirmed (check `CashSummaryService` and reports exclude `is_draft`; if `CashSummaryService` must change, that one `where` is allowed).
- List: this month total on top, then rows grouped by day; delete via `confirmSheet` (permission `expenses.manage`), shows minus in red-free ink (expenses are not errors).

## Step 4. Close day (`/cash-closing`) in 3 steps
1. **Count notes**: `NoteCounter` rows ₹500 · ₹200 · ₹100 · ₹50 · ₹20 · ₹10 · Coins, each with big − / + and a number field; running total at the bottom. (Skip link: "Type total instead".)
2. **Check**: "Should be ₹7,300 · You counted ₹7,100 · Short by ₹200" (green when equal, amber when different). If different: reason chips (Change given, Expense not entered, Counting mistake, Other) + note.
3. **Done**: save (`POST /cash-closings/close` with `actual_cash_in_hand` = counted total, `denominations` saved into `breakdown.denominations`, `breakdown.by_collector` from `CashSummaryService`), then a summary card with **Send to owner on WhatsApp** (`openWhatsApp(owner phone, text)`; text: date, came in, went out, in drawer, counted, difference, by staff) for non-owners.
- Per-staff cash: show "Collected by: Priya ₹4,200 · Amit ₹3,100" on step 2 from `by_collector`.
- History list below (date, counted, difference chip), reopen kept for owner/manager as today.

## Step 5. Reports = 5 questions
- `ReportsHome`: five big `QuestionCard`s with the answer already on the card:
  1. **How much did I earn?** (this month vs last month, daily bars for this month; money in − refunds; expenses shown separately, profit only if the owner has `profitability.view`).
  2. **Who has not paid?** (top 10 by amount + total; link to Udhar).
  3. **Who is leaving?** (plans ending in 7 days not renewed + ended in last 30 days not renewed; link to reminder run).
  4. **Which plan sells?** (count + amount per plan, this month; simple bars).
  5. **Which staff collected?** (per collector this month; owner/manager only).
- Backend: ONE call `GET /api/reports/questions?month=YYYY-MM` returning exactly what the 5 cards need (≤ 12 queries, each number equal to the existing report endpoint it comes from; reuse their query code, do not invent new formulas). Each card opens a detail screen with the chart, the list and **Download CSV** (existing `/reports/export/{type}` where a type exists; otherwise a client CSV from the list in `csv.ts` with UTF-8 BOM so Excel shows Marathi).
- **All reports**: the old 10 tabs move unchanged into `AllReports.tsx` behind one link, but each tab loads its own endpoint only when opened (no more 9 requests at once). GST summary card only when the gym has `gst_enabled`.
- Charts: `charts/Bars.tsx` and `charts/Line.tsx`, plain SVG, tokens for colours, value labels with `money()`, readable at 360 px, `role="img"` + `aria-label` with the numbers.

## Step 6. Profitability (wording only)
- Same data, plain words: "Money in", "Cost", "Profit", "Loss"; one explanation line per section ("Profit = shop sales − cost of items sold"). Tabs load lazily (no 5 requests at once). Kit components; no new numbers.

## Tests (`tests/Feature/MoneyPagesTest.php`)
- `/money/today` equals `CashSummaryService::forDay` for the branch; refund shows as minus; other gym's payments never included.
- `/pending-payments?bucket=late` only returns invoices past due; default response unchanged (existing tests still pass); ≤ 15 queries for 50 rows.
- Recurring: running the command twice creates one draft; draft excluded from cash summary and reports until confirmed.
- Close day with denominations stores `breakdown.denominations` and the right `cash_discrepancy`.
- `/reports/questions`: each number equals the matching existing endpoint for the same month (earned vs `/reports/monthly`, unpaid vs `/reports/dues`, plan sales vs `/reports/memberships`); staff card hidden for front desk; two gyms isolated.
- Existing CSV export tests pass unchanged.

## Done when
Every number on the new screens equals its API; every string is translated; all money screens work at 360px; CSV exports unchanged (tests); Money home ≤ 3 requests and Reports home ≤ 2 requests on first load; no file in the new folders over 350 lines.

## Before you finish
1. `cd backend && php artisan test` and `cd frontend && npm run build`. Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. `npm run theme:lint -- --strict` and `node src/theme/contrast.mjs`.
3. Check only this phase's screens (Money home, Udhar, Add expense, Close day 3 steps, Reports home + one detail, All reports, Profitability) at 375px and 1280px, light and dark, in Marathi, on a scratch copy of the database (never the developer's real DB).
4. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commits, what changed, new endpoints/components and how to use them, test result, Needs follow-up, what you did NOT verify.
5. Stop. Do not start the next phase.
